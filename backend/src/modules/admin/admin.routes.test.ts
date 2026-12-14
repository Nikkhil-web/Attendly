import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { UserRole } from "@prisma/client";
import { app } from "../../app.js";
import { prisma } from "../../lib/prisma.js";
import { createAccessToken } from "../auth/access-token.js";

const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
const emailFor = (label: string) => `${label}-${suffix}@example.test`;
let adminId = "";
let adminToken = "";
let teacherToken = "";
let teacherUserId = "";
let parentUserId = "";
let parentId = "";
let institutionId = "";
let departmentId = "";
let academicYearId = "";
let classId = "";
let sectionId = "";
let subjectId = "";
let offeringId = "";
const registeredStudentIds: string[] = [];

const adminRequest = {
  get(path: string) {
    return request(app)
      .get(path)
      .set("Authorization", `Bearer ${adminToken}`);
  },
  post(path: string) {
    return request(app)
      .post(path)
      .set("Authorization", `Bearer ${adminToken}`);
  },
  patch(path: string) {
    return request(app)
      .patch(path)
      .set("Authorization", `Bearer ${adminToken}`);
  },
  delete(path: string) {
    return request(app)
      .delete(path)
      .set("Authorization", `Bearer ${adminToken}`);
  },
};

describe("Phase 3 admin API", () => {
  beforeAll(async () => {
    await prisma.$connect();
    const admin = await prisma.user.create({
      data: {
        email: emailFor("admin"),
        emailNormalized: emailFor("admin"),
        passwordHash: "test-only-hash",
        role: UserRole.ADMIN,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    });
    adminId = admin.id;
    const adminSessionId = `admin-session-${suffix}`;
    await prisma.refreshSession.create({
      data: {
        id: adminSessionId,
        familyId: adminSessionId,
        userId: admin.id,
        tokenHash: randomUUID(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    adminToken = createAccessToken({
      sub: admin.id,
      role: UserRole.ADMIN,
      sid: adminSessionId,
    });

    const teacher = await prisma.user.create({
      data: {
        email: emailFor("teacher"),
        emailNormalized: emailFor("teacher"),
        passwordHash: "test-only-hash",
        role: UserRole.TEACHER,
        status: "ACTIVE",
        emailVerifiedAt: new Date(),
      },
    });
    teacherUserId = teacher.id;
    const teacherSessionId = `teacher-session-${suffix}`;
    await prisma.refreshSession.create({
      data: {
        id: teacherSessionId,
        familyId: teacherSessionId,
        userId: teacher.id,
        tokenHash: randomUUID(),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    teacherToken = createAccessToken({
      sub: teacher.id,
      role: UserRole.TEACHER,
      sid: teacherSessionId,
    });

    const parent = await prisma.user.create({
      data: {
        email: emailFor("parent"),
        emailNormalized: emailFor("parent"),
        passwordHash: "test-only-hash",
        role: UserRole.PARENT,
        status: "INVITED",
      },
    });
    parentUserId = parent.id;

    const institution = await prisma.institution.create({
      data: { name: `Phase 3 Test Institution ${suffix}` },
    });
    institutionId = institution.id;
    const department = await prisma.department.create({
      data: {
        institutionId,
        name: `Test Department ${suffix}`,
        code: `T${suffix}`,
      },
    });
    departmentId = department.id;
    const year = await prisma.academicYear.create({
      data: {
        institutionId,
        name: `Test Year ${suffix}`,
        startsOn: new Date("2026-04-01T00:00:00.000Z"),
        endsOn: new Date("2027-03-31T00:00:00.000Z"),
      },
    });
    academicYearId = year.id;
    const classroom = await prisma.class.create({
      data: { departmentId, name: `Test Class ${suffix}`, level: 7 },
    });
    classId = classroom.id;
    const section = await prisma.section.create({
      data: { classId, academicYearId, name: "A", capacity: 30 },
    });
    sectionId = section.id;
    const subject = await prisma.subject.create({
      data: { code: `T${suffix}`, name: `Test Subject ${suffix}` },
    });
    subjectId = subject.id;
    const offering = await prisma.classSubject.create({
      data: { classId, sectionId, subjectId },
    });
    offeringId = offering.id;
    await prisma.teacherProfile.create({
      data: {
        userId: teacherUserId,
        departmentId,
        staffId: `T-${suffix}`,
        firstName: "Test",
        lastName: "Teacher",
      },
    });
    const parentProfile = await prisma.parentProfile.create({
      data: {
        userId: parentUserId,
        firstName: "Test",
        lastName: "Parent",
      },
    });
    parentId = parentProfile.id;
  });

  afterAll(async () => {
    await prisma.authAuditEvent.deleteMany({ where: { userId: adminId } });
    await prisma.refreshSession.deleteMany({
      where: { userId: { in: [adminId, teacherUserId] } },
    });
    const teacherProfile = await prisma.teacherProfile.findUnique({
      where: { userId: teacherUserId },
      select: { id: true },
    });
    if (teacherProfile)
      await prisma.teacherAssignment.deleteMany({
        where: { teacherId: teacherProfile.id },
      });
    await prisma.parentStudentLink.deleteMany({ where: { parentId } });
    if (registeredStudentIds.length) {
      await prisma.parentStudentLink.deleteMany({
        where: { studentId: { in: registeredStudentIds } },
      });
      await prisma.enrollment.deleteMany({
        where: { studentId: { in: registeredStudentIds } },
      });
      await prisma.studentProfile.deleteMany({
        where: { id: { in: registeredStudentIds } },
      });
    }
    await prisma.teacherProfile.deleteMany({ where: { userId: teacherUserId } });
    await prisma.parentProfile.deleteMany({ where: { id: parentId } });
    await prisma.classSubject.deleteMany({ where: { classId } });
    await prisma.section.deleteMany({ where: { id: sectionId } });
    await prisma.class.deleteMany({ where: { id: classId } });
    await prisma.subject.deleteMany({ where: { id: subjectId } });
    await prisma.academicYear.deleteMany({ where: { id: academicYearId } });
    await prisma.department.deleteMany({ where: { institutionId } });
    await prisma.institution.deleteMany({ where: { id: institutionId } });
    await prisma.user.deleteMany({
      where: {
        OR: [
          { id: { in: [adminId, teacherUserId, parentUserId] } },
          { emailNormalized: { endsWith: `-${suffix}@example.test` } },
        ],
      },
    });
    await prisma.$disconnect();
  });

  it("restricts admin endpoints by role and paginates department lists", async () => {
    const denied = await request(app)
      .get("/api/v1/admin/classes")
      .set("Authorization", `Bearer ${teacherToken}`);
    expect(denied.status).toBe(403);

    await prisma.department.createMany({
      data: [
        { institutionId, name: `Second ${suffix}`, code: `S${suffix}` },
        { institutionId, name: `Third ${suffix}`, code: `R${suffix}` },
      ],
    });
    const response = await adminRequest.get(
      `/api/v1/admin/departments?page=1&pageSize=1&search=${suffix}`,
    );
    expect(response.status).toBe(200);
    expect(response.body.data.data).toHaveLength(1);
    expect(response.body.data.pagination).toMatchObject({
      page: 1,
      pageSize: 1,
      total: 3,
      pageCount: 3,
    });
  });

  it("creates, reads, updates, and deactivates academic records", async () => {
    const created = await adminRequest
      .post("/api/v1/admin/departments")
      .send({
        institutionId,
        name: `CRUD Department ${suffix}`,
        code: `C${suffix}`,
      });
    expect(created.status).toBe(201);
    const id = created.body.data.id as string;

    const listed = await adminRequest.get(
      `/api/v1/admin/departments?search=C${suffix}`,
    );
    expect(listed.status).toBe(200);
    expect(listed.body.data.data.map((row: { id: string }) => row.id)).toContain(id);

    const updated = await adminRequest
      .patch(`/api/v1/admin/departments/${id}`)
      .send({ name: `Updated ${suffix}` });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe(`Updated ${suffix}`);

    const deactivated = await adminRequest.delete(
      `/api/v1/admin/departments/${id}`,
    );
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.isActive).toBe(false);
  });

  it("validates contacts and atomically registers student, enrollment, and parent link", async () => {
    const invalidPhone = await adminRequest.post("/api/v1/admin/students").send({
      firstName: "Invalid",
      lastName: "Phone",
      email: emailFor("bad-phone"),
      phone: "123",
      classId,
      sectionId,
      academicYearId,
      startsOn: "2026-12-01T00:00:00.000Z",
    });
    expect(invalidPhone.status).toBe(400);

    const registration = await adminRequest.post("/api/v1/admin/students").send({
      firstName: "Registered",
      lastName: "Student",
      studentId: `STU-TEST-${suffix}`,
      email: emailFor("student"),
      classId,
      sectionId,
      academicYearId,
      startsOn: "2026-12-01T00:00:00.000Z",
      parentLink: {
        parentId,
        relationship: "Guardian",
        isPrimaryContact: true,
      },
    });
    expect(registration.status).toBe(201);
    const created = registration.body.data;
    registeredStudentIds.push(created.id as string);
    expect(created.parentLink).toMatchObject({
      parentId,
      relationship: "Guardian",
      isPrimaryContact: true,
    });
    expect(
      await prisma.enrollment.count({ where: { studentId: created.id, status: "ACTIVE" } }),
    ).toBe(1);
    expect(
      await prisma.parentStudentLink.count({
        where: { parentId, studentId: created.id },
      }),
    ).toBe(1);

    const duplicateId = await adminRequest.post("/api/v1/admin/students").send({
      firstName: "Duplicate",
      lastName: "ID",
      studentId: `STU-TEST-${suffix}`,
      email: emailFor("student-other"),
      classId,
      sectionId,
      academicYearId,
      startsOn: "2026-12-01T00:00:00.000Z",
    });
    expect(duplicateId.status).toBe(409);
    expect(duplicateId.body.error.code).toBe("DUPLICATE_STUDENT_ID");

    const duplicateEmail = await adminRequest.post("/api/v1/admin/students").send({
      firstName: "Duplicate",
      lastName: "Email",
      studentId: `STU-OTHER-${suffix}`,
      email: emailFor("student"),
      classId,
      sectionId,
      academicYearId,
      startsOn: "2026-12-01T00:00:00.000Z",
    });
    expect(duplicateEmail.status).toBe(409);
    expect(duplicateEmail.body.error.code).toBe("DUPLICATE_EMAIL");
  });

  it("rejects duplicate teacher assignments with a clear conflict", async () => {
    const payload = { teacherId: (await prisma.teacherProfile.findUniqueOrThrow({ where: { userId: teacherUserId } })).id, classSubjectId: offeringId, academicYearId };
    const first = await adminRequest.post("/api/v1/admin/teacher-assignments").send(payload);
    expect(first.status).toBe(201);
    const duplicate = await adminRequest.post("/api/v1/admin/teacher-assignments").send(payload);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("DUPLICATE_ASSIGNMENT");
    expect(duplicate.body.error.message).toMatch(/already assigned/i);
  });
});
