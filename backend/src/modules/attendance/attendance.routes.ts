import { createHash, randomBytes } from 'node:crypto';
import { Router, type Request, type Response, type RequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { authenticate, authorize, requireTrustedOrigin } from '../../middleware/auth.js';
import { decryptTemplate } from '../biometrics/template-encryption.js';

export const attendanceRouter = Router();
const handle = (fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler => (req, res, next) => { void fn(req, res).catch(next); };
function fail(message: string, status = 400, code = 'VALIDATION_ERROR'): never { throw new AppError(message, status, code); }
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(24).toString('base64url');
const FACE_MATCH_THRESHOLD = 0.45;
const settingsDefaults = { id: 'default', qrExpirySeconds: 30, scanWindowSeconds: 900, lateCutoffMinutes: 10, faceCheckRequired: true };
async function settings() { return prisma.attendanceSettings.upsert({ where: { id: 'default' }, create: settingsDefaults, update: {} }); }
async function teacherId(userId: string) { return (await prisma.teacherProfile.findUnique({ where: { userId }, select: { id: true } }))?.id; }
async function ownedSession(id: string, userId: string) {
  const row = await prisma.attendanceSession.findUnique({
    where: { id },
    include: {
      classroom: true,
      section: true,
      classSubject: { include: { subject: true } },
      checks: { include: { student: true }, orderBy: { student: { lastName: 'asc' } } },
      audits: { include: { actor: { select: { email: true, role: true } } }, orderBy: { occurredAt: 'desc' }, take: 30 },
      scanFailures: { include: { actor: { select: { email: true } } }, orderBy: { occurredAt: 'desc' }, take: 50 },
    },
  });
  if (!row) fail('Session not found', 404, 'NOT_FOUND');
  if (row.teacherUserId !== userId) fail('You do not have access to this session', 403, 'FORBIDDEN');
  return row;
}
async function logAction(tx: Prisma.TransactionClient, sessionId: string, actorUserId: string, action: string, details?: object) {
  await tx.sessionAuditEvent.create({ data: { sessionId, actorUserId, action, ...(details ? { details } : {}) } });
}
function responseSession(row: Awaited<ReturnType<typeof ownedSession>>) {
  const counts = { present: 0, late: 0, pending: 0, absent: 0 };
  for (const check of row.checks) counts[check.status.toLowerCase() as keyof typeof counts]++;
  return { ...row, counts };
}
function publicAttendance(row: {
  sessionId: string; studentId: string; status: string; scannedAt: Date | null; checkedAt: Date | null; verificationMethod: string | null;
  session: { classroom: { name: string }; section: { name: string }; classSubject: { subject: { name: string } } };
}) {
  return {
    sessionId: row.sessionId, studentId: row.studentId, status: row.status, method: row.verificationMethod,
    scannedAt: row.scannedAt, checkedAt: row.checkedAt,
    className: row.session.classroom.name, sectionName: row.session.section.name, subjectName: row.session.classSubject.subject.name,
  };
}

attendanceRouter.get('/teacher/assignments', authenticate, authorize('TEACHER'), handle(async (req, res) => {
  const id = await teacherId(req.auth!.id);
  const assignments = id ? await prisma.teacherAssignment.findMany({ where: { teacherId: id, isActive: true, academicYear: { isCurrent: true } }, include: { class: true, section: true, subject: true, classSubject: true, academicYear: true }, orderBy: [{ class: { level: 'asc' } }, { section: { name: 'asc' } }] }) : [];
  return res.json({ success: true, data: { assignments, settings: await settings() } });
}));

attendanceRouter.get('/teacher/sessions', authenticate, authorize('TEACHER'), handle(async (req, res) => {
  const rows = await prisma.attendanceSession.findMany({ where: { teacherUserId: req.auth!.id }, include: { classroom: true, section: true, classSubject: { include: { subject: true } }, checks: { select: { status: true } } }, orderBy: { startsAt: 'desc' } });
  return res.json({ success: true, data: rows.map((row) => ({ ...row, counts: row.checks.reduce((a, c) => { a[c.status.toLowerCase() as keyof typeof a]++; return a; }, { present: 0, late: 0, pending: 0, absent: 0 }) })) });
}));

attendanceRouter.post('/teacher/sessions', authenticate, authorize('TEACHER'), requireTrustedOrigin, handle(async (req, res) => {
  const input = z.object({ assignmentId: z.string().min(1), startsAt: z.coerce.date(), endsAt: z.coerce.date() }).parse(req.body);
  if (input.endsAt <= input.startsAt) fail('End time must be after start time');
  const tid = await teacherId(req.auth!.id);
  const assignment = tid ? await prisma.teacherAssignment.findFirst({ where: { id: input.assignmentId, teacherId: tid, isActive: true, academicYear: { isCurrent: true }, class: { isActive: true }, section: { isActive: true }, subject: { isActive: true } } }) : null;
  if (!assignment) fail('Choose a class and subject assigned to you', 403, 'ASSIGNMENT_REQUIRED');
  const conflict = await prisma.attendanceSession.findFirst({ where: { classId: assignment.classId, sectionId: assignment.sectionId, startsAt: { lt: input.endsAt }, endsAt: { gt: input.startsAt }, status: { not: 'ENDED' } }, include: { classSubject: { include: { subject: true } } } });
  if (conflict) fail(`This class already has an overlapping ${conflict.classSubject.subject.name} session`, 409, 'SESSION_CONFLICT');
  const roster = await prisma.enrollment.findMany({ where: { classId: assignment.classId, sectionId: assignment.sectionId, academicYearId: assignment.academicYearId, status: 'ACTIVE', student: { enrollmentStatus: 'ACTIVE', user: { status: 'ACTIVE' } } }, select: { studentId: true } });
  const demoCode = randomBytes(3).toString('hex').toUpperCase();
  const row = await prisma.$transaction(async (tx) => {
    const session = await tx.attendanceSession.create({ data: { classId: assignment.classId, sectionId: assignment.sectionId, classSubjectId: assignment.classSubjectId, teacherUserId: req.auth!.id, startsAt: input.startsAt, endsAt: input.endsAt, status: input.startsAt <= new Date() ? 'ACTIVE' : 'SCHEDULED', demoCode } });
    await tx.attendanceCheck.createMany({ data: roster.map(({ studentId }) => ({ sessionId: session.id, studentId })) });
    await logAction(tx, session.id, req.auth!.id, 'SESSION_CREATED', { rosterSize: roster.length });
    if (session.status === 'ACTIVE') await logAction(tx, session.id, req.auth!.id, 'SESSION_STARTED');
    return session;
  });
  const qrToken = row.status === 'ACTIVE' ? await rotateQr(row.id, req.auth!.id) : null;
  return res.status(201).json({ success: true, data: { session: row, qrToken, settings: await settings() } });
}));

async function rotateQr(sessionId: string, actorUserId: string) {
  const value = token(); const config = await settings(); const expiresAt = new Date(Date.now() + config.qrExpirySeconds * 1000);
  await prisma.$transaction(async (tx) => { await tx.attendanceSession.update({ where: { id: sessionId }, data: { qrTokenHash: hash(value), qrExpiresAt: expiresAt } }); await logAction(tx, sessionId, actorUserId, 'QR_ROTATED', { expiresAt: expiresAt.toISOString() }); });
  return value;
}

attendanceRouter.get('/teacher/sessions/:id', authenticate, authorize('TEACHER'), handle(async (req, res) => res.json({ success: true, data: responseSession(await ownedSession(String(req.params.id), req.auth!.id)) })));
attendanceRouter.get('/teacher/sessions/:id/qr', authenticate, authorize('TEACHER'), handle(async (req, res) => {
  const row = await ownedSession(String(req.params.id), req.auth!.id);
  if (row.status !== 'ACTIVE') fail('QR codes are available while a session is active', 409, 'SESSION_NOT_ACTIVE');
  const qrToken = await rotateQr(row.id, req.auth!.id);
  res.json({ success: true, data: { qrToken, expiresAt: (await prisma.attendanceSession.findUniqueOrThrow({ where: { id: row.id }, select: { qrExpiresAt: true } })).qrExpiresAt } });
}));
attendanceRouter.post('/teacher/sessions/:id/actions', authenticate, authorize('TEACHER'), requireTrustedOrigin, handle(async (req, res) => {
  const row = await ownedSession(String(req.params.id), req.auth!.id);
  const input = z.discriminatedUnion('action', [z.object({ action: z.literal('start') }), z.object({ action: z.literal('pause') }), z.object({ action: z.literal('resume') }), z.object({ action: z.literal('extend'), minutes: z.number().int().min(1).max(180) }), z.object({ action: z.literal('end') })]).parse(req.body);
  if (row.status === 'ENDED') fail('This session has ended', 409, 'SESSION_ENDED');
  if (input.action === 'end') await closeStaleSessions(row.id);
  await prisma.$transaction(async (tx) => {
    const updated = input.action === 'extend' ? await tx.attendanceSession.update({ where: { id: row.id }, data: { endsAt: new Date(row.endsAt.getTime() + input.minutes * 60_000) } }) : await tx.attendanceSession.update({ where: { id: row.id }, data: { status: input.action === 'start' || input.action === 'resume' ? 'ACTIVE' : input.action === 'pause' ? 'PAUSED' : input.action === 'end' ? 'ENDED' : row.status, ...(input.action === 'end' ? { qrTokenHash: null, qrExpiresAt: null } : {}) } });
    await logAction(tx, row.id, req.auth!.id, input.action === 'extend' ? 'SESSION_EXTENDED' : `SESSION_${input.action.toUpperCase()}`, input.action === 'extend' ? { minutes: input.minutes, endsAt: updated.endsAt.toISOString() } : undefined);
    if (input.action === 'end') await tx.attendanceCheck.updateMany({ where: { sessionId: row.id, status: 'PENDING' }, data: { status: 'ABSENT' } });
  });
  const session = responseSession(await ownedSession(row.id, req.auth!.id));
  res.json({ success: true, data: { session, qrToken: input.action === 'start' || input.action === 'resume' ? await rotateQr(row.id, req.auth!.id) : null } });
}));

export async function closeStaleSessions(onlyId?: string) {
  const now = new Date(); const stale = await prisma.attendanceSession.findMany({ where: { ...(onlyId ? { id: onlyId } : {}), status: { in: ['ACTIVE', 'PAUSED', 'SCHEDULED'] }, endsAt: { lt: now } }, select: { id: true, teacherUserId: true } });
  for (const row of stale) await prisma.$transaction(async (tx) => { await tx.attendanceCheck.updateMany({ where: { sessionId: row.id, status: 'PENDING' }, data: { status: 'ABSENT' } }); await tx.attendanceSession.update({ where: { id: row.id }, data: { status: 'ENDED', qrTokenHash: null, qrExpiresAt: null } }); await logAction(tx, row.id, row.teacherUserId, 'SESSION_AUTO_CLOSED'); });
}
attendanceRouter.post('/sessions/scan', authenticate, authorize('STUDENT'), requireTrustedOrigin, handle(async (req, res) => {
  const input = z.object({ code: z.string().trim().min(4).max(128) }).safeParse(req.body);
  if (!input.success) {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, reasonCode: 'INVALID_CODE' } });
    fail('Enter a valid session QR value or demo code', 400, 'INVALID_CODE');
  }
  const { code } = input.data;
  const student = await prisma.studentProfile.findUnique({ where: { userId: req.auth!.id }, select: { id: true, enrollmentStatus: true } });
  if (!student || student.enrollmentStatus !== 'ACTIVE') {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, reasonCode: 'STUDENT_INACTIVE' } });
    fail('Your active student enrollment could not be found', 403, 'NOT_ENROLLED');
  }
  const isDemo = /^[A-F0-9]{6}$/i.test(code);
  const session = await prisma.attendanceSession.findFirst({ where: isDemo ? { demoCode: code.toUpperCase() } : { qrTokenHash: hash(code) }, include: { checks: { where: { studentId: student.id }, take: 1 } } });
  if (!session) {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, reasonCode: 'INVALID_OR_EXPIRED_CODE' } });
    fail('This code is invalid or has expired', 400, 'INVALID_OR_EXPIRED_CODE');
  }
  const now = new Date();
  if (session.status !== 'ACTIVE' || now < session.startsAt || now > session.endsAt || (!isDemo && (!session.qrExpiresAt || session.qrExpiresAt < now))) {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, sessionId: session.id, reasonCode: 'CODE_EXPIRED' } });
    fail('This session code has expired', 410, 'CODE_EXPIRED');
  }
  if (session.checks.length === 0) {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, sessionId: session.id, reasonCode: 'NOT_ENROLLED' } });
    fail('You are not enrolled in this class', 403, 'NOT_ENROLLED');
  }
  const check = session.checks[0]!;
  if (check.scannedAt && check.status !== 'PENDING') {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, sessionId: session.id, reasonCode: 'DUPLICATE_SCAN' } });
    fail('You have already checked in for this session', 409, 'ALREADY_SCANNED');
  }
  if (check.scannedAt) {
    const activeTicket = await prisma.verificationTicket.findFirst({ where: { sessionId: session.id, studentId: student.id, usedAt: null, expiresAt: { gt: now } }, select: { id: true } });
    if (activeTicket) {
      await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, sessionId: session.id, reasonCode: 'DUPLICATE_SCAN' } });
      fail('Your scan is already in progress. Continue the current face check.', 409, 'SCAN_IN_PROGRESS');
    }
  }
  const ticket = token(); const config = await settings(); const expiresAt = new Date(now.getTime() + config.scanWindowSeconds * 1000);
  const marked = check.scannedAt ? { count: 1 } : await prisma.attendanceCheck.updateMany({ where: { id: check.id, scannedAt: null, status: 'PENDING' }, data: { scannedAt: now } });
  if (!marked.count) {
    await prisma.attendanceScanFailure.create({ data: { actorUserId: req.auth!.id, sessionId: session.id, reasonCode: 'DUPLICATE_SCAN' } });
    fail('You have already scanned for this session', 409, 'ALREADY_SCANNED');
  }
  await prisma.verificationTicket.create({ data: { sessionId: session.id, studentId: student.id, tokenHash: hash(ticket), expiresAt } });
  res.status(check.scannedAt ? 200 : 201).json({ success: true, data: { ticket, expiresAt, sessionId: session.id, faceCheckRequired: config.faceCheckRequired, challenge: 'Center your face in the camera and hold still for the countdown.', message: 'Scan received. Complete the face challenge before the timer expires.' } });
}));

// The ticket binds this 1:1 match to the student and session resolved during QR scan.
attendanceRouter.post('/sessions/verify-face', authenticate, authorize('STUDENT'), requireTrustedOrigin, handle(async (req, res) => {
  const input = z.object({ ticket: z.string().min(20).max(128), embeddingBase64: z.string().min(1).max(4096) }).strict().parse(req.body);
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(input.embeddingBase64)) fail('Face check could not be completed. Capture again.', 400, 'EMBEDDING_INVALID');
  const probe = Buffer.from(input.embeddingBase64, 'base64');
  if (probe.length !== 256 * 4) fail('Face check could not be completed. Capture again.', 400, 'EMBEDDING_INVALID');
  let normSquared = 0;
  for (let i = 0; i < 256; i++) { const value = probe.readFloatLE(i * 4); if (!Number.isFinite(value)) fail('Face check could not be completed. Capture again.', 400, 'EMBEDDING_INVALID'); normSquared += value * value; }
  if (normSquared < 0.98 || normSquared > 1.02) fail('Face check could not be completed. Capture again.', 400, 'EMBEDDING_INVALID');
  const now = new Date();
  const student = await prisma.studentProfile.findUnique({ where: { userId: req.auth!.id }, select: {
    id: true, enrollmentStatus: true, user: { select: { status: true } },
    faceProfile: { select: { id: true, status: true, templates: { where: { status: 'ACTIVE' }, orderBy: { version: 'desc' }, take: 1 } } },
    biometricConsents: { where: { withdrawnAt: null, consentVersion: 'phase4-consent-v1' }, take: 1, select: { id: true } },
  } });
  if (!student || student.enrollmentStatus !== 'ACTIVE' || student.user.status !== 'ACTIVE') fail('Your active student account could not be verified.', 403, 'STUDENT_INACTIVE');
  const submittedTicket = await prisma.verificationTicket.findFirst({ where: { tokenHash: hash(input.ticket), studentId: student.id }, select: { sessionId: true, studentId: true } });
  if (submittedTicket) {
    const recorded = await prisma.attendanceCheck.findUnique({ where: { sessionId_studentId: { sessionId: submittedTicket.sessionId, studentId: submittedTicket.studentId } }, include: { session: { select: { classroom: { select: { name: true } }, section: { select: { name: true } }, classSubject: { select: { subject: { select: { name: true } } } } } } } });
    if (recorded && (recorded.status === 'PRESENT' || recorded.status === 'LATE')) {
      return res.json({ success: true, data: { matched: true, replayed: true, attendance: publicAttendance(recorded) } });
    }
  }
  const pending = await prisma.verificationTicket.findFirst({ where: { tokenHash: hash(input.ticket), studentId: student.id, usedAt: null, expiresAt: { gt: now }, session: { status: 'ACTIVE', startsAt: { lte: now }, endsAt: { gte: now } } }, include: { session: { select: { id: true } } } });
  if (!pending) fail('This verification has expired. Scan the active session QR and retry.', 410, 'TICKET_INVALID');
  const profile = student.faceProfile;
  const template = profile?.templates[0];
  if (!profile || profile.status !== 'ACTIVE' || !template || student.biometricConsents.length === 0 || template.algorithmId !== 'intel-face-reidentification-retail-0095' || template.modelVersion !== '2023.0' || template.dimension !== 256 || template.encoding !== 'float32-le' || template.normalization !== 'l2') {
    fail('No active face enrollment is available for verification. Use teacher review or the approved manual process.', 409, 'ENROLLMENT_INACTIVE');
  }
  const stored = decryptTemplate(template);
  let dot = 0;
  for (let i = 0; i < 256; i++) dot += probe.readFloatLE(i * 4) * stored.readFloatLE(i * 4);
  probe.fill(0); stored.fill(0);
  await prisma.biometricAuditEvent.create({ data: { action: 'TEMPLATE_ACCESSED', actorUserId: req.auth!.id, studentProfileId: student.id, faceProfileId: profile.id, faceTemplateId: template.id, reasonCode: 'ATTENDANCE_1_TO_1_MATCH' } });
  const similarity = Math.max(-1, Math.min(1, dot));
  if (similarity < FACE_MATCH_THRESHOLD) return res.status(200).json({ success: true, data: { matched: false, similarity: Number(similarity.toFixed(4)), threshold: FACE_MATCH_THRESHOLD, message: 'Face did not match the enrolled profile. Retry with a fresh capture or request teacher review.' } });
  const attendance = await completeVerifiedAttendance(input.ticket);
  return res.json({ success: true, data: { matched: true, replayed: false, similarity: Number(similarity.toFixed(4)), threshold: FACE_MATCH_THRESHOLD, attendance } });
}));

/** Called by the face verification service only after it has accepted the student's live face check. */
export async function completeVerifiedAttendance(ticket: string) {
  if (typeof ticket !== 'string' || ticket.length < 20 || ticket.length > 128) fail('Verification ticket is invalid or expired', 400, 'TICKET_INVALID');
  const now = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      const ticketRow = await tx.verificationTicket.findUnique({ where: { tokenHash: hash(ticket) }, include: { session: { select: { startsAt: true, status: true } } } });
      if (!ticketRow) fail('Verification ticket is invalid or expired', 410, 'TICKET_INVALID');
      const check = await tx.attendanceCheck.findUnique({ where: { sessionId_studentId: { sessionId: ticketRow.sessionId, studentId: ticketRow.studentId } }, include: { session: { select: { classroom: { select: { name: true } }, section: { select: { name: true } }, classSubject: { select: { subject: { select: { name: true } } } } } } } });
      if (check && (check.status === 'PRESENT' || check.status === 'LATE')) return publicAttendance(check);
      if (ticketRow.usedAt || ticketRow.expiresAt <= now || !['ACTIVE', 'PAUSED'].includes(ticketRow.session.status)) fail('Verification ticket is invalid or expired', 410, 'TICKET_INVALID');
      if (!check || !check.scannedAt || check.status !== 'PENDING') fail('Attendance check is no longer pending', 409, 'CHECK_NOT_PENDING');
      const config = await tx.attendanceSettings.findUnique({ where: { id: 'default' }, select: { lateCutoffMinutes: true } });
      const cutoffAt = new Date(ticketRow.session.startsAt.getTime() + (config?.lateCutoffMinutes ?? 10) * 60_000);
      const status = check.scannedAt <= cutoffAt ? 'PRESENT' : 'LATE';
      await tx.verificationTicket.update({ where: { id: ticketRow.id }, data: { usedAt: now } });
      const saved = await tx.attendanceCheck.update({ where: { id: check.id }, data: { status, verificationMethod: 'FACE_MATCH', checkedAt: now }, include: { session: { select: { classroom: { select: { name: true } }, section: { select: { name: true } }, classSubject: { select: { subject: { select: { name: true } } } } } } } });
      return publicAttendance(saved);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
      const ticketRow = await prisma.verificationTicket.findUnique({ where: { tokenHash: hash(ticket) }, select: { sessionId: true, studentId: true } });
      const check = ticketRow ? await prisma.attendanceCheck.findUnique({ where: { sessionId_studentId: { sessionId: ticketRow.sessionId, studentId: ticketRow.studentId } }, include: { session: { select: { classroom: { select: { name: true } }, section: { select: { name: true } }, classSubject: { select: { subject: { select: { name: true } } } } } } } }) : null;
      if (ticketRow && check && (check.status === 'PRESENT' || check.status === 'LATE')) return publicAttendance(check);
      fail('Attendance check was updated concurrently. Retry verification.', 409, 'CHECK_CONFLICT');
    }
    throw error;
  }
}

attendanceRouter.post('/sessions/manual-review', authenticate, authorize('STUDENT'), requireTrustedOrigin, handle(async (req, res) => {
  const input = z.object({ ticket: z.string().min(20).max(128), reasonCode: z.enum(['CAMERA_UNAVAILABLE', 'FACE_MATCH_FAILED', 'VERIFICATION_ERROR']) }).strict().parse(req.body);
  const student = await prisma.studentProfile.findUnique({ where: { userId: req.auth!.id }, select: { id: true, enrollmentStatus: true, user: { select: { status: true } } } });
  if (!student || student.enrollmentStatus !== 'ACTIVE' || student.user.status !== 'ACTIVE') fail('Your active student account could not be verified.', 403, 'STUDENT_INACTIVE');
  const ticketRow = await prisma.verificationTicket.findFirst({ where: { tokenHash: hash(input.ticket), studentId: student.id }, select: { sessionId: true } });
  if (!ticketRow) fail('Attendance scan could not be found. Scan the session code again.', 404, 'TICKET_NOT_FOUND');
  const check = await prisma.attendanceCheck.findUnique({ where: { sessionId_studentId: { sessionId: ticketRow.sessionId, studentId: student.id } }, select: { status: true } });
  if (!check || check.status !== 'PENDING') fail('This attendance check is no longer awaiting review.', 409, 'CHECK_NOT_PENDING');
  const existing = await prisma.manualAttendanceReview.findUnique({ where: { sessionId_studentId: { sessionId: ticketRow.sessionId, studentId: student.id } } });
  if (existing?.status === 'RESOLVED') fail('A teacher has already reviewed this attendance request.', 409, 'REVIEW_ALREADY_RESOLVED');
  const review = existing
    ? await prisma.manualAttendanceReview.update({ where: { id: existing.id }, data: { reasonCode: input.reasonCode } })
    : await prisma.manualAttendanceReview.create({ data: { sessionId: ticketRow.sessionId, studentId: student.id, reasonCode: input.reasonCode } });
  return res.status(existing ? 200 : 201).json({ success: true, data: { id: review.id, status: review.status, message: 'Your teacher has been asked to review this attendance check.' } });
}));

attendanceRouter.get('/teacher/manual-reviews', authenticate, authorize('TEACHER'), handle(async (req, res) => {
  const reviews = await prisma.manualAttendanceReview.findMany({
    where: { status: 'PENDING', session: { teacherUserId: req.auth!.id } },
    include: {
      student: { select: { firstName: true, lastName: true, studentId: true } },
      session: { select: { id: true, startsAt: true, classroom: { select: { name: true } }, section: { select: { name: true } }, classSubject: { select: { subject: { select: { name: true } } } } } },
    }, orderBy: { createdAt: 'asc' },
  });
  return res.json({ success: true, data: reviews });
}));

attendanceRouter.post('/teacher/manual-reviews/:id/decision', authenticate, authorize('TEACHER'), requireTrustedOrigin, handle(async (req, res) => {
  const id = String(req.params.id);
  const input = z.object({ status: z.enum(['PRESENT', 'LATE']), reason: z.string().trim().min(5).max(500) }).strict().parse(req.body);
  const review = await prisma.manualAttendanceReview.findUnique({ where: { id }, include: { session: { select: { id: true, teacherUserId: true } } } });
  if (!review) fail('Attendance review was not found', 404, 'NOT_FOUND');
  if (review.session.teacherUserId !== req.auth!.id) fail('You do not have access to this attendance review', 403, 'FORBIDDEN');
  if (review.status !== 'PENDING') fail('This attendance review has already been resolved', 409, 'REVIEW_RESOLVED');
  const now = new Date();
  const saved = await prisma.$transaction(async (tx) => {
    const check = await tx.attendanceCheck.findUnique({ where: { sessionId_studentId: { sessionId: review.sessionId, studentId: review.studentId } }, select: { id: true, status: true, scannedAt: true } });
    if (!check || check.status !== 'PENDING') fail('This attendance check is no longer awaiting review', 409, 'CHECK_NOT_PENDING');
    const updatedCheck = await tx.attendanceCheck.update({ where: { id: check.id }, data: { status: input.status, verificationMethod: 'MANUAL_REVIEW', scannedAt: check.scannedAt ?? review.createdAt, checkedAt: now } });
    const updatedReview = await tx.manualAttendanceReview.update({ where: { id: review.id }, data: { status: 'RESOLVED', resolvedAt: now, reviewedByUserId: req.auth!.id, teacherReason: input.reason } });
    await logAction(tx, review.sessionId, req.auth!.id, 'MANUAL_ATTENDANCE_REVIEWED', { studentProfileId: review.studentId, status: input.status, reason: input.reason });
    return { review: updatedReview, attendance: updatedCheck };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return res.json({ success: true, data: saved });
}));

attendanceRouter.get('/admin/settings', authenticate, authorize('ADMIN'), handle(async (_req, res) => res.json({ success: true, data: await settings() })));
attendanceRouter.get('/admin/scan-failures', authenticate, authorize('ADMIN'), handle(async (_req, res) => {
  const data = await prisma.attendanceScanFailure.findMany({ orderBy: { occurredAt: 'desc' }, take: 100, include: { actor: { select: { email: true } }, session: { select: { id: true, classId: true, sectionId: true, startsAt: true } } } });
  res.json({ success: true, data });
}));
attendanceRouter.put('/admin/settings', authenticate, authorize('ADMIN'), requireTrustedOrigin, handle(async (req, res) => {
  const input = z.object({ qrExpirySeconds: z.number().int().min(10).max(300), scanWindowSeconds: z.number().int().min(60).max(3600), lateCutoffMinutes: z.number().int().min(0).max(120), faceCheckRequired: z.boolean() }).parse(req.body);
  res.json({ success: true, data: await prisma.attendanceSettings.upsert({ where: { id: 'default' }, create: { id: 'default', ...input }, update: input }) });
}));

