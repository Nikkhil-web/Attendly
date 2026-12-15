import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  throw new Error(
    "Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (at least 12 characters, uppercase, lowercase, and a number) to bootstrap the first admin.",
  );
}
if (
  !/[a-z]/.test(password) ||
  !/[A-Z]/.test(password) ||
  !/[0-9]/.test(password) ||
  password.length > 128
) {
  throw new Error(
    "Bootstrap password must be 12–128 characters and include uppercase, lowercase, and a number.",
  );
}
const emailNormalized = email.toLowerCase();
const permissions: Record<string, string[]> = {
  ADMIN: [
    "institution.manage",
    "attendance.manage",
    "biometrics.manage",
    "biometrics.enrollment.manage",
    "security.manage",
    "reports.read",
  ],
  TEACHER: [
    "attendance.sessions.manage",
    "attendance.corrections.manage",
    "notes.manage",
    "reports.read.assigned",
  ],
  STUDENT: [
    "profile.read.own",
    "attendance.read.own",
    "disputes.manage.own",
    "content.read.enrolled",
  ],
  PARENT: [
    "attendance.read.linked_children",
    "notifications.read.linked_children",
  ],
};

try {
  const alreadyExists = await prisma.user.count({ where: { role: "ADMIN" } });
  if (alreadyExists)
    throw new Error(
      "An admin account already exists; bootstrap is only for the first admin.",
    );
  for (const [role, keys] of Object.entries(permissions)) {
    for (const key of keys) {
      await prisma.permission.upsert({
        where: { key },
        create: { key, description: key.replaceAll(".", " ") },
        update: {},
      });
      await prisma.rolePermission.upsert({
        where: {
          role_permissionKey: {
            role: role as "ADMIN" | "TEACHER" | "STUDENT" | "PARENT",
            permissionKey: key,
          },
        },
        create: {
          role: role as "ADMIN" | "TEACHER" | "STUDENT" | "PARENT",
          permissionKey: key,
        },
        update: {},
      });
    }
  }
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.user.create({
    data: {
      email,
      emailNormalized,
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      emailVerifiedAt: new Date(),
    },
  });
  console.info(`Initial admin account created for ${emailNormalized}.`);
} finally {
  await prisma.$disconnect();
}
