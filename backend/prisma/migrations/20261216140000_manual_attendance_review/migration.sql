CREATE TYPE "ManualAttendanceReviewStatus" AS ENUM ('PENDING', 'RESOLVED');

CREATE TABLE "ManualAttendanceReview" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "reasonCode" TEXT NOT NULL,
    "status" "ManualAttendanceReviewStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "reviewedByUserId" TEXT,
    "teacherReason" TEXT,
    CONSTRAINT "ManualAttendanceReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ManualAttendanceReview_sessionId_studentId_key" ON "ManualAttendanceReview"("sessionId", "studentId");
CREATE INDEX "ManualAttendanceReview_status_createdAt_idx" ON "ManualAttendanceReview"("status", "createdAt");
CREATE INDEX "ManualAttendanceReview_sessionId_status_idx" ON "ManualAttendanceReview"("sessionId", "status");

ALTER TABLE "ManualAttendanceReview" ADD CONSTRAINT "ManualAttendanceReview_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ManualAttendanceReview" ADD CONSTRAINT "ManualAttendanceReview_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ManualAttendanceReview" ADD CONSTRAINT "ManualAttendanceReview_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
