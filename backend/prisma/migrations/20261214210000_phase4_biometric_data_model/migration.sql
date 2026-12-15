CREATE TYPE "FaceProfileStatus" AS ENUM ('PENDING', 'ACTIVE', 'FAILED', 'REVOKED');
CREATE TYPE "FaceTemplateStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED');
CREATE TYPE "EnrollmentAttemptOutcome" AS ENUM ('SUCCEEDED', 'FAILED');
CREATE TYPE "EnrollmentFailureCode" AS ENUM (
  'CAMERA_DENIED', 'NO_FACE', 'MULTIPLE_FACES', 'LOW_LIGHT', 'FACE_QUALITY',
  'LIVENESS_FAILED', 'MODEL_ERROR', 'DUPLICATE_FACE', 'CONSENT_MISSING',
  'STUDENT_INELIGIBLE', 'OPERATOR_ABORTED', 'UNKNOWN'
);
CREATE TYPE "BiometricAuditAction" AS ENUM (
  'ENROLLMENT_SUCCEEDED', 'ENROLLMENT_FAILED', 'TEMPLATE_ACCESSED',
  'REENROLLMENT_STARTED', 'TEMPLATE_DELETED', 'CONSENT_WITHDRAWN'
);

CREATE TABLE "ConsentRecord" (
  "id" TEXT NOT NULL,
  "studentProfileId" TEXT NOT NULL,
  "consentingUserId" TEXT,
  "consentingName" TEXT NOT NULL,
  "consentingRelationship" TEXT NOT NULL,
  "guardianParentId" TEXT,
  "consentVersion" TEXT NOT NULL,
  "consentedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "capturedByUserId" TEXT NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "withdrawnAt" TIMESTAMP(3),
  "withdrawalReasonCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ConsentRecord_withdrawnAt_check" CHECK ("withdrawnAt" IS NULL OR "withdrawnAt" >= "consentedAt")
);

CREATE TABLE "FaceProfile" (
  "id" TEXT NOT NULL,
  "studentProfileId" TEXT NOT NULL,
  "status" "FaceProfileStatus" NOT NULL DEFAULT 'PENDING',
  "templateVersion" INTEGER NOT NULL DEFAULT 0,
  "qualityScore" DECIMAL(5,4),
  "qualityPolicyVersion" TEXT,
  "enrolledAt" TIMESTAMP(3),
  "enrolledByUserId" TEXT,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FaceProfile_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FaceProfile_templateVersion_check" CHECK ("templateVersion" >= 0),
  CONSTRAINT "FaceProfile_qualityScore_check" CHECK ("qualityScore" IS NULL OR ("qualityScore" >= 0 AND "qualityScore" <= 1))
);

CREATE TABLE "FaceTemplate" (
  "id" TEXT NOT NULL,
  "faceProfileId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "status" "FaceTemplateStatus" NOT NULL DEFAULT 'PENDING',
  "formatVersion" INTEGER NOT NULL,
  "algorithmId" TEXT NOT NULL,
  "modelVersion" TEXT NOT NULL,
  "dimension" INTEGER NOT NULL,
  "encoding" TEXT NOT NULL,
  "normalization" TEXT NOT NULL,
  "qualityPolicyVersion" TEXT NOT NULL,
  "encryptedPayload" BYTEA NOT NULL,
  "encryptionAlgorithm" TEXT NOT NULL,
  "nonce" BYTEA NOT NULL,
  "authenticationTag" BYTEA NOT NULL,
  "wrappedDataKey" BYTEA NOT NULL,
  "keyReference" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rotatedAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "FaceTemplate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FaceTemplate_version_check" CHECK ("version" > 0),
  CONSTRAINT "FaceTemplate_formatVersion_check" CHECK ("formatVersion" > 0),
  CONSTRAINT "FaceTemplate_dimension_check" CHECK ("dimension" > 0)
);

CREATE TABLE "EnrollmentAttempt" (
  "id" TEXT NOT NULL,
  "studentProfileId" TEXT NOT NULL,
  "faceProfileId" TEXT,
  "operatorUserId" TEXT NOT NULL,
  "outcome" "EnrollmentAttemptOutcome" NOT NULL,
  "failureCode" "EnrollmentFailureCode",
  "qualityPolicyVersion" TEXT,
  "requestId" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "EnrollmentAttempt_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EnrollmentAttempt_result_check" CHECK (
    ("outcome" = 'SUCCEEDED' AND "failureCode" IS NULL) OR
    ("outcome" = 'FAILED' AND "failureCode" IS NOT NULL)
  ),
  CONSTRAINT "EnrollmentAttempt_completedAt_check" CHECK ("completedAt" IS NULL OR "completedAt" >= "startedAt")
);

CREATE TABLE "BiometricAuditEvent" (
  "id" TEXT NOT NULL,
  "action" "BiometricAuditAction" NOT NULL,
  "actorUserId" TEXT,
  "studentProfileId" TEXT,
  "faceProfileId" TEXT,
  "faceTemplateId" TEXT,
  "enrollmentAttemptId" TEXT,
  "reasonCode" TEXT,
  "requestId" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BiometricAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FaceProfile_studentProfileId_key" ON "FaceProfile"("studentProfileId");
CREATE INDEX "FaceProfile_status_updatedAt_idx" ON "FaceProfile"("status", "updatedAt");
CREATE UNIQUE INDEX "FaceTemplate_faceProfileId_version_key" ON "FaceTemplate"("faceProfileId", "version");
CREATE INDEX "FaceTemplate_faceProfileId_status_idx" ON "FaceTemplate"("faceProfileId", "status");
CREATE INDEX "FaceTemplate_algorithmId_modelVersion_idx" ON "FaceTemplate"("algorithmId", "modelVersion");
CREATE UNIQUE INDEX "FaceTemplate_one_active_per_profile_key" ON "FaceTemplate"("faceProfileId") WHERE "status" = 'ACTIVE';
CREATE INDEX "ConsentRecord_studentProfileId_consentedAt_idx" ON "ConsentRecord"("studentProfileId", "consentedAt");
CREATE INDEX "ConsentRecord_studentProfileId_consentVersion_withdrawnAt_idx" ON "ConsentRecord"("studentProfileId", "consentVersion", "withdrawnAt");
CREATE INDEX "ConsentRecord_capturedByUserId_consentedAt_idx" ON "ConsentRecord"("capturedByUserId", "consentedAt");
CREATE INDEX "EnrollmentAttempt_studentProfileId_startedAt_idx" ON "EnrollmentAttempt"("studentProfileId", "startedAt");
CREATE INDEX "EnrollmentAttempt_faceProfileId_startedAt_idx" ON "EnrollmentAttempt"("faceProfileId", "startedAt");
CREATE INDEX "EnrollmentAttempt_operatorUserId_startedAt_idx" ON "EnrollmentAttempt"("operatorUserId", "startedAt");
CREATE INDEX "EnrollmentAttempt_outcome_startedAt_idx" ON "EnrollmentAttempt"("outcome", "startedAt");
CREATE INDEX "BiometricAuditEvent_studentProfileId_occurredAt_idx" ON "BiometricAuditEvent"("studentProfileId", "occurredAt");
CREATE INDEX "BiometricAuditEvent_action_occurredAt_idx" ON "BiometricAuditEvent"("action", "occurredAt");
CREATE INDEX "BiometricAuditEvent_actorUserId_occurredAt_idx" ON "BiometricAuditEvent"("actorUserId", "occurredAt");

ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_consentingUserId_fkey" FOREIGN KEY ("consentingUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_guardianParentId_fkey" FOREIGN KEY ("guardianParentId") REFERENCES "ParentProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_capturedByUserId_fkey" FOREIGN KEY ("capturedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FaceProfile" ADD CONSTRAINT "FaceProfile_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FaceProfile" ADD CONSTRAINT "FaceProfile_enrolledByUserId_fkey" FOREIGN KEY ("enrolledByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "FaceTemplate" ADD CONSTRAINT "FaceTemplate_faceProfileId_fkey" FOREIGN KEY ("faceProfileId") REFERENCES "FaceProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnrollmentAttempt" ADD CONSTRAINT "EnrollmentAttempt_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EnrollmentAttempt" ADD CONSTRAINT "EnrollmentAttempt_faceProfileId_fkey" FOREIGN KEY ("faceProfileId") REFERENCES "FaceProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EnrollmentAttempt" ADD CONSTRAINT "EnrollmentAttempt_operatorUserId_fkey" FOREIGN KEY ("operatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO "Permission" ("key", "description") VALUES
  ('biometrics.enrollment.manage', 'Manage consent and enrollment, and read biometric status metadata; does not grant template decryption')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "RolePermission" ("role", "permissionKey") VALUES
  ('ADMIN', 'biometrics.enrollment.manage')
ON CONFLICT ("role", "permissionKey") DO NOTHING;

CREATE FUNCTION "reject_biometric_audit_mutation"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'BiometricAuditEvent rows are append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "BiometricAuditEvent_append_only"
  BEFORE UPDATE OR DELETE ON "BiometricAuditEvent"
  FOR EACH ROW EXECUTE FUNCTION "reject_biometric_audit_mutation"();
