import { createHash } from 'node:crypto';
import { Router, type Request, type Response, type RequestHandler } from 'express';
import { EnrollmentAttemptOutcome, EnrollmentFailureCode, Prisma } from '@prisma/client';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError, ServiceUnavailableError } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { authenticate, requirePermission, requireTrustedOrigin } from '../../middleware/auth.js';
import { encryptTemplate } from './template-encryption.js';

export const biometricsRouter = Router();
const consentVersion = 'phase4-consent-v1';
const algorithmId = 'intel-face-reidentification-retail-0095';
const modelVersion = '2023.0';
const qualityPolicyVersion = 'phase4-prototype-guidance-v1';
const BODY_MAX_BYTES = 16 * 1024;
const postLimiter = rateLimit({ windowMs: 60 * 60_000, limit: env.NODE_ENV === 'test' ? 100 : 10, standardHeaders: 'draft-8', legacyHeaders: false });

const enrollmentSchema = z.object({
  consent: z.object({
    version: z.string().min(1).max(80),
    consentingName: z.string().trim().min(2).max(160),
    relationship: z.enum(['SELF', 'GUARDIAN']),
    guardianParentId: z.string().min(1).max(100).optional(),
  }).strict(),
  template: z.object({
    formatVersion: z.literal(1),
    payloadBase64: z.string().min(1).max(1400),
  }).strict(),
}).strict();

const enrollmentListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
});

const safeFailureMessages: Record<EnrollmentFailureCode, string> = {
  CAMERA_DENIED: 'Camera access was denied. Allow access or use the manual attendance process.',
  NO_FACE: 'No face was detected. Adjust the camera position and retry.',
  MULTIPLE_FACES: 'More than one face was detected. Retry with only the student in view.',
  LOW_LIGHT: 'Lighting was too low. Improve the lighting and retry.',
  FACE_QUALITY: 'The capture did not meet the demo quality checks. Retry with the face centered and in focus.',
  LIVENESS_FAILED: 'The movement prompt was not completed. Retry the prompt.',
  MODEL_ERROR: 'The local face guidance model could not complete. Retry or use manual review.',
  DUPLICATE_FACE: 'A possible duplicate was found and needs operator review.',
  CONSENT_MISSING: 'Required consent was not recorded. Confirm consent before retrying.',
  STUDENT_INELIGIBLE: 'The student is not eligible for enrollment. Review the student account status.',
  OPERATOR_ABORTED: 'The operator stopped the attempt. Start again when ready.',
  UNKNOWN: 'The attempt could not be completed. Retry or use manual review.',
};

biometricsRouter.get('/admin/biometric-enrollments', authenticate, requirePermission('biometrics.enrollment.manage'), handle(async (req, res) => {
  const query = enrollmentListQuery.parse(req.query);
  const search = query.search;
  const where: Prisma.StudentProfileWhereInput = search ? {
    OR: [
      { firstName: { contains: search, mode: 'insensitive' } },
      { lastName: { contains: search, mode: 'insensitive' } },
      { studentId: { contains: search, mode: 'insensitive' } },
      { user: { email: { contains: search, mode: 'insensitive' } } },
    ],
  } : {};
  const [students, total] = await Promise.all([
    prisma.studentProfile.findMany({
      where,
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        studentId: true,
        firstName: true,
        lastName: true,
        faceProfile: {
          select: {
            status: true,
            templateVersion: true,
            enrolledAt: true,
            attempts: {
              orderBy: { startedAt: 'desc' },
              take: 10,
              select: { id: true, outcome: true, failureCode: true, startedAt: true, completedAt: true },
            },
          },
        },
        enrollmentAttempts: {
          where: { faceProfileId: null },
          orderBy: { startedAt: 'desc' },
          take: 10,
          select: { id: true, outcome: true, failureCode: true, startedAt: true, completedAt: true },
        },
      },
    }),
    prisma.studentProfile.count({ where }),
  ]);
  const data = students.map((student) => {
    const attempts = [...(student.faceProfile?.attempts ?? []), ...student.enrollmentAttempts]
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
      .slice(0, 10)
      .map((attempt) => ({
        id: attempt.id,
        outcome: attempt.outcome,
        attemptedAt: attempt.startedAt,
        completedAt: attempt.completedAt,
        failureMessage: attempt.failureCode ? safeFailureMessages[attempt.failureCode] : null,
      }));
    const profileStatus = student.faceProfile?.status;
    const status = profileStatus === 'ACTIVE'
      ? 'ACTIVE'
      : profileStatus === 'REVOKED'
        ? 'REVOKED'
        : profileStatus === 'FAILED' || attempts[0]?.outcome === 'FAILED'
          ? 'FAILED'
          : 'NOT_ENROLLED';
    return {
      id: student.id,
      studentId: student.studentId,
      firstName: student.firstName,
      lastName: student.lastName,
      status,
      templateVersion: profileStatus === 'ACTIVE' ? student.faceProfile?.templateVersion ?? null : null,
      enrolledAt: profileStatus === 'ACTIVE' ? student.faceProfile?.enrolledAt ?? null : null,
      attempts,
    };
  });
  return res.json({ success: true, data: { data, pagination: { page: query.page, pageSize: query.pageSize, total, pageCount: Math.ceil(total / query.pageSize) } } });
}));

function handle(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => { void handler(req, res).catch(next); };
}
function fail(message: string, status: number, code: string): never {
  throw new AppError(message, status, code);
}
function getStudentId(req: Request) {
  const id = req.params.id;
  if (typeof id !== 'string' || id.length < 1 || id.length > 100) fail('Invalid student ID', 400, 'VALIDATION_ERROR');
  return id;
}
function getIdempotencyKey(req: Request) {
  const value = req.get('Idempotency-Key');
  if (!value || value.length > 128 || !/^[A-Za-z0-9._:-]+$/.test(value)) fail('A valid Idempotency-Key header is required', 400, 'IDEMPOTENCY_KEY_REQUIRED');
  return createHash('sha256').update(`${req.auth!.id}:${value}`).digest('hex');
}
function decodeTemplate(payloadBase64: string) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(payloadBase64)) fail('Template payload is invalid', 400, 'TEMPLATE_INVALID');
  const payload = Buffer.from(payloadBase64, 'base64');
  if (payload.length !== 256 * 4) fail('Template payload is invalid', 400, 'TEMPLATE_INVALID');
  let normSquared = 0;
  for (let i = 0; i < 256; i++) {
    const value = payload.readFloatLE(i * 4);
    if (!Number.isFinite(value)) fail('Template payload is invalid', 400, 'TEMPLATE_INVALID');
    normSquared += value * value;
  }
  if (normSquared < 0.98 || normSquared > 1.02) fail('Template payload is invalid', 400, 'TEMPLATE_INVALID');
  return payload;
}
function ageOn(dateOfBirth: Date, today = new Date()) {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday = today.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (today.getUTCMonth() === dateOfBirth.getUTCMonth() && today.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

biometricsRouter.post('/students/:id/face-enrollment', authenticate, requirePermission('biometrics.enrollment.manage'), requireTrustedOrigin, postLimiter, handle(async (req, res) => {
  const attemptStartedAt = new Date();
  if (env.BIOMETRIC_ENROLLMENT_ENABLED !== 'true' || env.NODE_ENV === 'production') {
    throw new ServiceUnavailableError('Biometric enrollment is not enabled', 'BIOMETRIC_ENROLLMENT_DISABLED');
  }
  const contentLength = Number(req.get('content-length') ?? 0);
  if (contentLength > BODY_MAX_BYTES) fail('Enrollment payload is too large', 413, 'PAYLOAD_TOO_LARGE');
  const input = enrollmentSchema.parse(req.body);
  const idempotencyKey = getIdempotencyKey(req);
  const studentId = getStudentId(req);
  const student = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: {
      id: true, dateOfBirth: true, enrollmentStatus: true,
      user: { select: { id: true, status: true } },
      faceProfile: { select: { id: true, templateVersion: true, status: true } },
      biometricConsents: { where: { consentVersion, withdrawnAt: null }, orderBy: { consentedAt: 'desc' }, take: 1, select: { id: true } },
      parentLinks: { select: { parentId: true, parent: { select: { id: true, user: { select: { status: true, emailVerifiedAt: true } } } } } },
    },
  });
  if (!student) fail('Student is not eligible for enrollment', 409, 'STUDENT_INELIGIBLE');
  const existingReplay = await prisma.enrollmentAttempt.findFirst({ where: { requestId: idempotencyKey }, select: { id: true, studentProfileId: true, operatorUserId: true, outcome: true } });
  if (existingReplay) {
    if (existingReplay.studentProfileId !== student.id || existingReplay.operatorUserId !== req.auth!.id) fail('Idempotency key has already been used', 409, 'IDEMPOTENCY_CONFLICT');
    if (student.enrollmentStatus !== 'ACTIVE' || student.user.status !== 'ACTIVE') {
      fail('Student is not eligible for enrollment', 409, 'STUDENT_INELIGIBLE');
    }
    if (existingReplay.outcome === EnrollmentAttemptOutcome.SUCCEEDED && student.faceProfile?.status === 'ACTIVE' && student.biometricConsents.length > 0) {
      return res.status(200).json({ success: true, data: { status: 'ACTIVE', replayed: true } });
    }
    fail('Enrollment attempt has already completed', 409, 'IDEMPOTENCY_CONFLICT');
  }
  const recordFailure = async (failureCode: EnrollmentFailureCode) => {
    await prisma.$transaction(async (tx) => {
      const attempt = await tx.enrollmentAttempt.create({ data: {
        studentProfileId: student.id, faceProfileId: student.faceProfile?.id ?? null,
        operatorUserId: req.auth!.id, outcome: EnrollmentAttemptOutcome.FAILED,
        failureCode, requestId: idempotencyKey, startedAt: attemptStartedAt, completedAt: new Date(),
        ipAddress: req.ip ?? null, userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
      } });
      await tx.biometricAuditEvent.create({ data: {
        action: 'ENROLLMENT_FAILED', actorUserId: req.auth!.id, studentProfileId: student.id,
        faceProfileId: student.faceProfile?.id ?? null, enrollmentAttemptId: attempt.id,
        reasonCode: failureCode, requestId: idempotencyKey,
        ipAddress: req.ip ?? null, userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
      } });
    });
  };
  if (student.enrollmentStatus !== 'ACTIVE' || student.user.status !== 'ACTIVE') {
    await recordFailure(EnrollmentFailureCode.STUDENT_INELIGIBLE);
    fail('Student is not eligible for enrollment', 409, 'STUDENT_INELIGIBLE');
  }
  if (input.consent.version !== consentVersion) {
    await recordFailure(EnrollmentFailureCode.CONSENT_MISSING);
    fail('Consent version is not accepted', 400, 'CONSENT_VERSION_UNSUPPORTED');
  }
  let payload: Buffer;
  try { payload = decodeTemplate(input.template.payloadBase64); }
  catch (error) { await recordFailure(EnrollmentFailureCode.FACE_QUALITY); throw error; }
  const encrypted = encryptTemplate(payload);
  payload.fill(0);
  if (!student.dateOfBirth) {
    await recordFailure(EnrollmentFailureCode.STUDENT_INELIGIBLE);
    fail('Student age must be verified before enrollment', 409, 'AGE_UNVERIFIED');
  }
  const isMinor = ageOn(student.dateOfBirth) < 18;
  let consentingUserId: string | null = null;
  let guardianParentId: string | null = null;
  if (isMinor) {
    const guardianId = input.consent.guardianParentId;
    const linkedGuardian = student.parentLinks.find((link) => link.parentId === guardianId);
    if (input.consent.relationship !== 'GUARDIAN' || !guardianId || !linkedGuardian || linkedGuardian.parent.user.status !== 'ACTIVE' || !linkedGuardian.parent.user.emailVerifiedAt) {
      await recordFailure(EnrollmentFailureCode.CONSENT_MISSING);
      fail('Verified linked guardian consent is required', 403, 'GUARDIAN_CONSENT_REQUIRED');
    }
    guardianParentId = guardianId;
    consentingUserId = linkedGuardian.parent.user.status === 'ACTIVE' ? (await prisma.parentProfile.findUnique({ where: { id: guardianId }, select: { userId: true } }))?.userId ?? null : null;
  } else {
    if (input.consent.relationship !== 'SELF') {
      await recordFailure(EnrollmentFailureCode.CONSENT_MISSING);
      fail('Student consent is required', 400, 'STUDENT_CONSENT_REQUIRED');
    }
    consentingUserId = student.user.id;
  }

  const profileId = student.faceProfile?.id;
  const nextVersion = (student.faceProfile?.templateVersion ?? 0) + 1;
  const auditIp = req.ip ?? null;
  const auditAgent = req.get('user-agent')?.slice(0, 500) ?? null;
  try {
    await prisma.$transaction(async (tx) => {
      const profile = profileId
        ? await tx.faceProfile.update({ where: { id: profileId }, data: { status: 'PENDING' } })
        : await tx.faceProfile.create({ data: { studentProfileId: student.id, status: 'PENDING' } });
      await tx.consentRecord.create({ data: {
        studentProfileId: student.id,
        consentingName: input.consent.consentingName,
        consentingRelationship: isMinor ? 'GUARDIAN' : 'SELF',
        consentingUserId,
        guardianParentId,
        consentVersion,
        capturedByUserId: req.auth!.id,
        ipAddress: auditIp,
        userAgent: auditAgent,
      } });
      await tx.faceTemplate.updateMany({ where: { faceProfileId: profile.id, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: new Date(), rotatedAt: new Date() } });
      const attempt = await tx.enrollmentAttempt.create({ data: {
        studentProfileId: student.id,
        faceProfileId: profile.id,
        operatorUserId: req.auth!.id,
        outcome: EnrollmentAttemptOutcome.SUCCEEDED,
        qualityPolicyVersion,
        requestId: idempotencyKey,
        startedAt: attemptStartedAt,
        ipAddress: auditIp,
        userAgent: auditAgent,
        completedAt: new Date(),
      } });
      const template = await tx.faceTemplate.create({ data: {
        faceProfileId: profile.id,
        version: nextVersion,
        status: 'ACTIVE',
        formatVersion: 1,
        algorithmId,
        modelVersion,
        dimension: 256,
        encoding: 'float32-le',
        normalization: 'l2',
        qualityPolicyVersion,
        encryptedPayload: Uint8Array.from(encrypted.encryptedPayload),
        nonce: Uint8Array.from(encrypted.nonce),
        authenticationTag: Uint8Array.from(encrypted.authenticationTag),
        wrappedDataKey: Uint8Array.from(encrypted.wrappedDataKey),
        keyReference: encrypted.keyReference,
        encryptionAlgorithm: encrypted.encryptionAlgorithm,
      } });
      if (nextVersion > 1) {
        await tx.biometricAuditEvent.create({ data: {
          action: 'REENROLLMENT_STARTED', actorUserId: req.auth!.id, studentProfileId: student.id,
          faceProfileId: profile.id, faceTemplateId: template.id, requestId: idempotencyKey,
          reasonCode: 'REPLACEMENT_TEMPLATE', ipAddress: auditIp, userAgent: auditAgent,
        } });
      }
      await tx.faceProfile.update({ where: { id: profile.id }, data: {
        status: 'ACTIVE', templateVersion: nextVersion, enrolledAt: new Date(), enrolledByUserId: req.auth!.id, qualityPolicyVersion,
      } });
      await tx.biometricAuditEvent.create({ data: {
        action: 'ENROLLMENT_SUCCEEDED', actorUserId: req.auth!.id, studentProfileId: student.id,
        faceProfileId: profile.id, faceTemplateId: template.id, enrollmentAttemptId: attempt.id,
        requestId: idempotencyKey, ipAddress: auditIp, userAgent: auditAgent,
      } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') fail('Enrollment request conflicts with the current profile state', 409, 'ENROLLMENT_CONFLICT');
    throw error;
  }
  return res.status(201).json({ success: true, data: { status: 'ACTIVE', templateVersion: nextVersion } });
}));

biometricsRouter.delete('/students/:id/face-enrollment/consent', authenticate, requirePermission('biometrics.enrollment.manage'), requireTrustedOrigin, postLimiter, handle(async (req, res) => {
  const studentId = getStudentId(req);
  const reasonCode = z.object({ reasonCode: z.string().regex(/^[A-Z_]{2,48}$/) }).parse(req.body).reasonCode;
  const profile = await prisma.faceProfile.findUnique({ where: { studentProfileId: studentId }, select: { id: true, templates: { select: { id: true } } } });
  await prisma.$transaction(async (tx) => {
    if (profile) {
      await tx.faceProfile.update({ where: { id: profile.id }, data: { status: 'REVOKED', revokedAt: new Date() } });
      await tx.faceTemplate.updateMany({ where: { faceProfileId: profile.id, status: { in: ['ACTIVE', 'PENDING'] } }, data: { status: 'REVOKED', revokedAt: new Date() } });
    }
    await tx.consentRecord.updateMany({ where: { studentProfileId: studentId, withdrawnAt: null }, data: { withdrawnAt: new Date(), withdrawalReasonCode: reasonCode } });
    await tx.biometricAuditEvent.create({ data: { action: 'CONSENT_WITHDRAWN', actorUserId: req.auth!.id, studentProfileId: studentId, faceProfileId: profile?.id ?? null, reasonCode, ipAddress: req.ip ?? null, userAgent: req.get('user-agent')?.slice(0, 500) ?? null } });
    for (const template of profile?.templates ?? []) {
      await tx.biometricAuditEvent.create({ data: { action: 'TEMPLATE_DELETED', actorUserId: req.auth!.id, studentProfileId: studentId, faceProfileId: profile?.id ?? null, faceTemplateId: template.id, reasonCode: 'CONSENT_WITHDRAWN', ipAddress: req.ip ?? null, userAgent: req.get('user-agent')?.slice(0, 500) ?? null } });
    }
    if (profile) await tx.faceTemplate.deleteMany({ where: { faceProfileId: profile.id } });
  });
  return res.status(204).end();
}));

/** Scheduled worker entry point: revoke and delete templates for students no longer eligible. */
export async function purgeExitedStudentTemplates() {
  const exited = await prisma.faceProfile.findMany({ where: { status: { in: ['ACTIVE', 'PENDING', 'FAILED'] }, student: { OR: [{ enrollmentStatus: { in: ['WITHDRAWN', 'TRANSFERRED', 'COMPLETED'] } }, { user: { status: 'DEACTIVATED' } }] } }, select: { id: true, studentProfileId: true, templates: { select: { id: true } } } });
  for (const profile of exited) {
    await prisma.$transaction(async (tx) => {
      await tx.faceProfile.update({ where: { id: profile.id }, data: { status: 'REVOKED', revokedAt: new Date() } });
      for (const template of profile.templates) await tx.biometricAuditEvent.create({ data: { action: 'TEMPLATE_DELETED', studentProfileId: profile.studentProfileId, faceProfileId: profile.id, faceTemplateId: template.id, reasonCode: 'STUDENT_EXITED' } });
      await tx.faceTemplate.deleteMany({ where: { faceProfileId: profile.id } });
    });
  }
  return exited.length;
}

export const biometricRouteConstants = { BODY_MAX_BYTES, consentVersion, algorithmId, modelVersion, qualityPolicyVersion };
