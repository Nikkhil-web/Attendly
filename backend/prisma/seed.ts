import { PrismaClient } from "@prisma/client";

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
  console.info(`Seeded demo academic structure for ${institution.name}.`);
} finally {
  await prisma.$disconnect();
}
