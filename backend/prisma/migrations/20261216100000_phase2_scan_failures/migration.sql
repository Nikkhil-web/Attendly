CREATE TABLE "AttendanceScanFailure" (
  "id" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "sessionId" TEXT,
  "reasonCode" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceScanFailure_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendanceScanFailure_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AttendanceScanFailure_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AttendanceScanFailure_sessionId_occurredAt_idx" ON "AttendanceScanFailure"("sessionId", "occurredAt");
CREATE INDEX "AttendanceScanFailure_occurredAt_idx" ON "AttendanceScanFailure"("occurredAt");
