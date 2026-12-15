import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

try {
  await prisma.$connect();
  const institution = await prisma.institution.upsert({
    where: { id: "demo-attendly-institution" },
    update: {},
    create: {
      id: "demo-attendly-institution",
      name: "Attendly Demo Institution",
      timezone: "Asia/Kolkata",
      workingDays: [1, 2, 3, 4, 5],
    },
  });
  const department = await prisma.department.upsert({
    where: {
      institutionId_code: { institutionId: institution.id, code: "SCI" },
    },
    update: { name: "Science", isActive: true },
    create: { institutionId: institution.id, code: "SCI", name: "Science" },
  });
  const academicYear = await prisma.academicYear.upsert({
    where: {
      institutionId_name: { institutionId: institution.id, name: "2026-2027" },
    },
    update: {
      startsOn: new Date("2026-04-01T00:00:00.000Z"),
      endsOn: new Date("2027-03-31T00:00:00.000Z"),
      isCurrent: true,
    },
    create: {
      institutionId: institution.id,
      name: "2026-2027",
      startsOn: new Date("2026-04-01T00:00:00.000Z"),
      endsOn: new Date("2027-03-31T00:00:00.000Z"),
      isCurrent: true,
    },
  });
  await prisma.term.upsert({
    where: {
      academicYearId_name: { academicYearId: academicYear.id, name: "Term 1" },
    },
    update: {
      startsOn: new Date("2026-04-01T00:00:00.000Z"),
      endsOn: new Date("2026-09-30T00:00:00.000Z"),
    },
    create: {
      academicYearId: academicYear.id,
      name: "Term 1",
      startsOn: new Date("2026-04-01T00:00:00.000Z"),
      endsOn: new Date("2026-09-30T00:00:00.000Z"),
    },
  });
  const classroom = await prisma.class.upsert({
    where: {
      departmentId_name: { departmentId: department.id, name: "Grade 10" },
    },
    update: { level: 10, isActive: true },
    create: { departmentId: department.id, name: "Grade 10", level: 10 },
  });
  const section = await prisma.section.upsert({
    where: {
      classId_name_academicYearId: {
        classId: classroom.id,
        name: "A",
        academicYearId: academicYear.id,
      },
    },
    update: { isActive: true },
    create: {
      classId: classroom.id,
      academicYearId: academicYear.id,
      name: "A",
      capacity: 30,
    },
  });
  const subject = await prisma.subject.upsert({
    where: { code: "SCI-BIO" },
    update: { name: "Biology", isActive: true },
    create: { code: "SCI-BIO", name: "Biology" },
  });
  const offering = await prisma.classSubject.findFirst({
    where: {
      classId: classroom.id,
      sectionId: section.id,
      subjectId: subject.id,
    },
    select: { id: true },
  });
  if (!offering) {
    await prisma.classSubject.create({
      data: {
        classId: classroom.id,
        sectionId: section.id,
        subjectId: subject.id,
      },
    });
  }
  await prisma.holiday.upsert({
    where: {
      institutionId_date: {
        institutionId: institution.id,
        date: new Date("2026-08-15T00:00:00.000Z"),
      },
    },
    update: { name: "Independence Day" },
    create: {
      institutionId: institution.id,
      date: new Date("2026-08-15T00:00:00.000Z"),
      name: "Independence Day",
    },
  });
  const defaultPassword = process.env.DEMO_ACCOUNT_PASSWORD ?? "AttendlyDemo2026!";
  if (!/[a-z]/.test(defaultPassword) || !/[A-Z]/.test(defaultPassword) || !/[0-9]/.test(defaultPassword) || defaultPassword.length < 12 || defaultPassword.length > 128) throw new Error("DEMO_ACCOUNT_PASSWORD must be 12–128 characters and contain uppercase, lowercase, and a number.");
  const passwordHash = await argon2.hash(defaultPassword, { type: argon2.argon2id });
  const ensureUser = async (email: string, role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT") => prisma.user.upsert({
    where: { emailNormalized: email.toLowerCase() },
    update: { passwordHash, role, status: "ACTIVE", emailVerifiedAt: new Date() },
    create: { email, emailNormalized: email.toLowerCase(), passwordHash, role, status: "ACTIVE", emailVerifiedAt: new Date() },
  });
  const admin = await ensureUser("admin@attendly.local", "ADMIN");
  const teacherUser = await ensureUser("teacher@attendly.local", "TEACHER");
  const parentUser = await ensureUser("parent@attendly.local", "PARENT");
  const studentUser = await ensureUser("student@attendly.local", "STUDENT");
  const teacher = await prisma.teacherProfile.upsert({ where: { userId: teacherUser.id }, update: { departmentId: department.id, staffId: "DEMO-T001", firstName: "Taylor", lastName: "Teacher", isActive: true }, create: { userId: teacherUser.id, departmentId: department.id, staffId: "DEMO-T001", firstName: "Taylor", lastName: "Teacher" } });
  const parent = await prisma.parentProfile.upsert({ where: { userId: parentUser.id }, update: { firstName: "Pat", lastName: "Parent" }, create: { userId: parentUser.id, firstName: "Pat", lastName: "Parent" } });
  const student = await prisma.studentProfile.upsert({ where: { userId: studentUser.id }, update: { departmentId: department.id, studentId: "DEMO-STU-001", firstName: "Sam", lastName: "Student", enrollmentStatus: "ACTIVE" }, create: { userId: studentUser.id, departmentId: department.id, studentId: "DEMO-STU-001", firstName: "Sam", lastName: "Student" } });
  const enrollment = await prisma.enrollment.findFirst({ where: { studentId: student.id, academicYearId: academicYear.id, status: "ACTIVE" } });
  if (!enrollment) await prisma.enrollment.create({ data: { studentId: student.id, classId: classroom.id, sectionId: section.id, academicYearId: academicYear.id, startsOn: academicYear.startsOn } });
  await prisma.parentStudentLink.upsert({ where: { parentId_studentId: { parentId: parent.id, studentId: student.id } }, update: { relationship: "Parent", isPrimaryContact: true }, create: { parentId: parent.id, studentId: student.id, relationship: "Parent", isPrimaryContact: true } });
  const subjectOffering = await prisma.classSubject.findFirst({ where: { classId: classroom.id, sectionId: section.id, subjectId: subject.id } });
  if (subjectOffering) await prisma.teacherAssignment.upsert({ where: { teacherId_classSubjectId_academicYearId: { teacherId: teacher.id, classSubjectId: subjectOffering.id, academicYearId: academicYear.id } }, update: { isActive: true }, create: { teacherId: teacher.id, classId: classroom.id, sectionId: section.id, subjectId: subject.id, classSubjectId: subjectOffering.id, academicYearId: academicYear.id } });
  const perms: Record<"ADMIN" | "TEACHER" | "STUDENT" | "PARENT", string[]> = {
    ADMIN: ["institution.manage", "attendance.manage", "biometrics.manage", "biometrics.enrollment.manage", "security.manage", "reports.read"],
    TEACHER: ["attendance.sessions.manage", "attendance.corrections.manage", "notes.manage", "reports.read.assigned"],
    STUDENT: ["profile.read.own", "attendance.read.own", "disputes.manage.own", "content.read.enrolled"],
    PARENT: ["attendance.read.linked_children", "notifications.read.linked_children"],
  };
  for (const [role, keys] of Object.entries(perms) as Array<[keyof typeof perms, string[]]>) for (const key of keys) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key, description: key.replaceAll(".", " ") } });
    await prisma.rolePermission.upsert({ where: { role_permissionKey: { role, permissionKey: key } }, update: {}, create: { role, permissionKey: key } });
  }
  void admin;
  console.info(`Seeded ${institution.name} and demo role accounts. Password is controlled by DEMO_ACCOUNT_PASSWORD.`);
} finally {
  await prisma.$disconnect();
}
