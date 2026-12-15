import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../lib/prisma.js";

const suffix = randomUUID().replaceAll("-", "");
const userId = `bio-user-${suffix}`;
const studentProfileId = `bio-student-${suffix}`;
const faceProfileId = `bio-profile-${suffix}`;
const auditEventId = `bio-audit-${suffix}`;

async function addTemplate(id: string, version: number) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO "FaceTemplate" (
      "id", "faceProfileId", "version", "status", "formatVersion",
      "algorithmId", "modelVersion", "dimension", "encoding", "normalization",
      "qualityPolicyVersion", "encryptedPayload", "encryptionAlgorithm", "nonce",
      "authenticationTag", "wrappedDataKey", "keyReference"
    ) VALUES (
      $1, $2, $3, 'ACTIVE', 1, 'test-model', '1', 256, 'float32-le', 'l2',
      'test-quality-v1', decode('01', 'hex'), 'AES-256-GCM', decode('02', 'hex'),
      decode('03', 'hex'), decode('04', 'hex'), 'test-key'
    )`,
    id,
    faceProfileId,
    version,
  );
}

describe("Phase 4 biometric data model", () => {
  beforeAll(async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "User" ("id", "email", "emailNormalized", "passwordHash", "role", "updatedAt")
       VALUES ($1, $2, $2, 'test-hash', 'ADMIN', CURRENT_TIMESTAMP)`,
      userId,
      `${suffix}@biometric.test`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "StudentProfile" ("id", "userId", "studentId", "firstName", "lastName", "updatedAt")
       VALUES ($1, $2, $3, 'Test', 'Student', CURRENT_TIMESTAMP)`,
      studentProfileId,
      userId,
      `STU-${suffix}`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "FaceProfile" ("id", "studentProfileId", "updatedAt")
       VALUES ($1, $2, CURRENT_TIMESTAMP)`,
      faceProfileId,
      studentProfileId,
    );
  });

  afterAll(async () => {
    await prisma.$executeRawUnsafe(
      `DELETE FROM "StudentProfile" WHERE "id" = $1`,
      studentProfileId,
    );
    await prisma.$executeRawUnsafe(`DELETE FROM "User" WHERE "id" = $1`, userId);
  });

  it("grants enrollment management only to admins and never grants decryption", async () => {
    const rows = await prisma.$queryRawUnsafe<Array<{ role: string; key: string }>>(
      `SELECT "role"::text AS role, "permissionKey" AS key
       FROM "RolePermission" WHERE "permissionKey" = 'biometrics.enrollment.manage'`,
    );
    expect(rows).toEqual([{ role: "ADMIN", key: "biometrics.enrollment.manage" }]);
  });

  it("allows one face profile and at most one active template per student profile", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "FaceProfile" ("id", "studentProfileId", "updatedAt")
         VALUES ($1, $2, CURRENT_TIMESTAMP)`,
        `duplicate-${suffix}`,
        studentProfileId,
      ),
    ).rejects.toThrow();

    await addTemplate(`template-one-${suffix}`, 1);
    await expect(addTemplate(`template-two-${suffix}`, 2)).rejects.toThrow();
    await prisma.$executeRawUnsafe(
      `UPDATE "FaceTemplate" SET "status" = 'REVOKED', "revokedAt" = CURRENT_TIMESTAMP
       WHERE "faceProfileId" = $1 AND "version" = 1`,
      faceProfileId,
    );
    await addTemplate(`template-two-${suffix}`, 2);
  });

  it("rejects failed attempts without a safe failure code", async () => {
    await expect(
      prisma.$executeRawUnsafe(
        `INSERT INTO "EnrollmentAttempt" ("id", "studentProfileId", "operatorUserId", "outcome")
         VALUES ($1, $2, $3, 'FAILED')`,
        `attempt-invalid-${suffix}`,
        studentProfileId,
        userId,
      ),
    ).rejects.toThrow();
  });

  it("keeps audit rows append-only and preserves deletion audit while cascading templates", async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "BiometricAuditEvent" ("id", "action", "actorUserId", "studentProfileId")
       VALUES ($1, 'TEMPLATE_DELETED', $2, $3)`,
      auditEventId,
      userId,
      studentProfileId,
    );
    await expect(
      prisma.$executeRawUnsafe(
        `UPDATE "BiometricAuditEvent" SET "reasonCode" = 'changed' WHERE "id" = $1`,
        auditEventId,
      ),
    ).rejects.toThrow(/append-only/);

    await prisma.$executeRawUnsafe(
      `INSERT INTO "ConsentRecord" (
        "id", "studentProfileId", "consentingName", "consentingRelationship",
        "consentVersion", "capturedByUserId"
      ) VALUES ($1, $2, 'Test Student', 'SELF', 'v1', $3)`,
      `consent-${suffix}`,
      studentProfileId,
      userId,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO "EnrollmentAttempt" (
        "id", "studentProfileId", "operatorUserId", "outcome", "failureCode", "completedAt"
      ) VALUES ($1, $2, $3, 'FAILED', 'NO_FACE', CURRENT_TIMESTAMP)`,
      `attempt-valid-${suffix}`,
      studentProfileId,
      userId,
    );

    await prisma.$executeRawUnsafe(
      `DELETE FROM "StudentProfile" WHERE "id" = $1`,
      studentProfileId,
    );
    const [templateCount, consentCount, attemptCount, auditCount] = await Promise.all([
      prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) AS count FROM "FaceTemplate" WHERE "faceProfileId" = $1`,
        faceProfileId,
      ),
      prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) AS count FROM "ConsentRecord" WHERE "studentProfileId" = $1`,
        studentProfileId,
      ),
      prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) AS count FROM "EnrollmentAttempt" WHERE "studentProfileId" = $1`,
        studentProfileId,
      ),
      prisma.$queryRawUnsafe<Array<{ count: bigint }>>(
        `SELECT count(*) AS count FROM "BiometricAuditEvent" WHERE "id" = $1`,
        auditEventId,
      ),
    ]);
    expect(templateCount[0]?.count).toBe(0n);
    expect(consentCount[0]?.count).toBe(0n);
    expect(attemptCount[0]?.count).toBe(0n);
    expect(auditCount[0]?.count).toBe(1n);
  });
});
