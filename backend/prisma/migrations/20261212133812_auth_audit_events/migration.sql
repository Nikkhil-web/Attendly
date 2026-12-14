-- CreateEnum
CREATE TYPE "AuthAuditAction" AS ENUM ('LOGIN_SUCCESS', 'LOGIN_FAILURE', 'ACCOUNT_LOCKED', 'PASSWORD_RESET_REQUESTED', 'PASSWORD_RESET_COMPLETED', 'PASSWORD_CHANGED');

-- CreateTable
CREATE TABLE "AuthAuditEvent" (
    "id" TEXT NOT NULL,
    "action" "AuthAuditAction" NOT NULL,
    "userId" TEXT,
    "emailNormalized" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "details" JSONB,

    CONSTRAINT "AuthAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuthAuditEvent_userId_occurredAt_idx" ON "AuthAuditEvent"("userId", "occurredAt");

-- CreateIndex
CREATE INDEX "AuthAuditEvent_action_occurredAt_idx" ON "AuthAuditEvent"("action", "occurredAt");

-- CreateIndex
CREATE INDEX "AuthAuditEvent_emailNormalized_occurredAt_idx" ON "AuthAuditEvent"("emailNormalized", "occurredAt");

ALTER TYPE "AuthAuditAction" ADD VALUE 'ADMIN_MUTATION';
