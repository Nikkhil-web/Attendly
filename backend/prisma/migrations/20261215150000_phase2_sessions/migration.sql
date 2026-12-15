CREATE TYPE "AttendanceSessionStatus" AS ENUM ('SCHEDULED', 'ACTIVE', 'PAUSED', 'ENDED');
CREATE TYPE "AttendanceCheckStatus" AS ENUM ('PENDING', 'PRESENT', 'LATE', 'ABSENT');
CREATE TABLE "AttendanceSession" (
  "id" TEXT NOT NULL, "classId" TEXT NOT NULL, "sectionId" TEXT NOT NULL, "classSubjectId" TEXT NOT NULL,
  "teacherUserId" TEXT NOT NULL, "startsAt" TIMESTAMP(3) NOT NULL, "endsAt" TIMESTAMP(3) NOT NULL,
  "status" "AttendanceSessionStatus" NOT NULL DEFAULT 'SCHEDULED', "qrTokenHash" TEXT, "qrExpiresAt" TIMESTAMP(3),
  "demoCode" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttendanceSession_pkey" PRIMARY KEY ("id"), CONSTRAINT "AttendanceSession_demoCode_key" UNIQUE ("demoCode"),
  CONSTRAINT "AttendanceSession_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AttendanceSession_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "Section"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AttendanceSession_classSubjectId_fkey" FOREIGN KEY ("classSubjectId") REFERENCES "ClassSubject"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AttendanceSession_teacherUserId_fkey" FOREIGN KEY ("teacherUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "AttendanceSession_teacherUserId_startsAt_idx" ON "AttendanceSession"("teacherUserId", "startsAt");
CREATE INDEX "AttendanceSession_classId_sectionId_startsAt_endsAt_idx" ON "AttendanceSession"("classId", "sectionId", "startsAt", "endsAt");
CREATE INDEX "AttendanceSession_status_endsAt_idx" ON "AttendanceSession"("status", "endsAt");
CREATE TABLE "AttendanceCheck" (
  "id" TEXT NOT NULL, "sessionId" TEXT NOT NULL, "studentId" TEXT NOT NULL, "status" "AttendanceCheckStatus" NOT NULL DEFAULT 'PENDING',
  "scannedAt" TIMESTAMP(3), "checkedAt" TIMESTAMP(3), CONSTRAINT "AttendanceCheck_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendanceCheck_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AttendanceCheck_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AttendanceCheck_sessionId_studentId_key" UNIQUE ("sessionId", "studentId")
);
CREATE INDEX "AttendanceCheck_studentId_status_idx" ON "AttendanceCheck"("studentId", "status");
CREATE TABLE "VerificationTicket" (
  "id" TEXT NOT NULL, "sessionId" TEXT NOT NULL, "studentId" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "VerificationTicket_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "VerificationTicket_tokenHash_key" UNIQUE ("tokenHash"),
  CONSTRAINT "VerificationTicket_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "VerificationTicket_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "VerificationTicket_sessionId_studentId_expiresAt_idx" ON "VerificationTicket"("sessionId", "studentId", "expiresAt");
CREATE TABLE "SessionAuditEvent" (
  "id" TEXT NOT NULL, "sessionId" TEXT NOT NULL, "actorUserId" TEXT NOT NULL, "action" TEXT NOT NULL, "details" JSONB,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "SessionAuditEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SessionAuditEvent_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "SessionAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "SessionAuditEvent_sessionId_occurredAt_idx" ON "SessionAuditEvent"("sessionId", "occurredAt");
CREATE TABLE "AttendanceSettings" (
  "id" TEXT NOT NULL DEFAULT 'default', "qrExpirySeconds" INTEGER NOT NULL DEFAULT 30, "scanWindowSeconds" INTEGER NOT NULL DEFAULT 900,
  "lateCutoffMinutes" INTEGER NOT NULL DEFAULT 10, "faceCheckRequired" BOOLEAN NOT NULL DEFAULT true, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AttendanceSettings_pkey" PRIMARY KEY ("id")
);
