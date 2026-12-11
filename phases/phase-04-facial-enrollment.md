# Phase 4 — Facial Enrollment & Biometric Privacy

**Goal:** Enroll a student's face with explicit consent, generate a protected facial template, and associate it with the student's unique ID.

**Depends on:** Phase 3
**Unlocks:** Phase 5 and Phase 6 verification
**Milestone:** M2

---

## Deliverables

- Consent capture and a versioned consent record.
- A guided face-enrollment flow with landmark detection, quality checks, and liveness.
- Encrypted facial template storage with versioning and status tracking.
- Admin enrollment console with progress and failure handling.
- Privacy, retention, and deletion controls.

---

## Tasks

### A. Decisions and prototype

- [x] Capture location confirmed: admin-assisted, on-campus enrollment only. No student self-service in v1.
- [x] Retention confirmed: delete templates on withdrawal or graduation; guardian consent required for minors.
- [ ] Finalize the face SDK/model (e.g. MediaPipe Face Landmarker) and embedding approach.
- [ ] Prototype capture on target browsers/devices: lighting, glasses, head coverings, skin tones, accessibility.
- [ ] Define template format, version, quality thresholds, and matching threshold (with Phase 6).
- [ ] Define encryption/key management and whether raw images are ever stored (recommend: no by default).
- [ ] Finalize consent wording, guardian consent flow, retention period, and deletion policy.
- [ ] Record the decision and privacy rationale in an ADR.

### B. Data model

- [ ] Define `ConsentRecord` (student, guardian identity for minors, consent version, timestamp, captured by, IP/user agent, withdrawnAt).
- [ ] Define `FaceProfile` (student, status, template version, quality score, enrolledAt, enrolledBy).
- [ ] Define `FaceTemplate` (encrypted payload, algorithm/version, key reference, created/rotated timestamps).
- [ ] Define `EnrollmentAttempt` for failures and diagnostics (no raw biometric payload).
- [ ] Add constraints: one active face profile per student; template access is permissioned.
- [ ] Define audit events for enrollment, template access, re-enrollment, and deletion.

### C. Enrollment capture UX

- [ ] Build the consent step with plain-language explanation, scope, and withdrawal information.
- [ ] Build camera permission handling with clear recovery instructions.
- [ ] Add live guidance: face centered, adequate lighting, remove obstructions, hold still.
- [ ] Implement on-device landmark detection and quality checks (face size, blur, pose, occlusion).
- [ ] Add multi-angle capture if required by the chosen algorithm.
- [ ] Add a randomized liveness check during enrollment to reduce spoofing.
- [ ] Add duplicate-face detection against existing templates (privacy-preserving comparison).
- [ ] Build a review/confirm step before submitting the template.
- [ ] Add retry with actionable failure messages and an accessible fallback path.

### D. Backend enrollment

- [ ] Build `POST /students/:id/face-enrollment` accepting consent + template only.
- [ ] Validate consent version and student eligibility before storing a template.
- [ ] Encrypt templates at rest and restrict decryption to the matching service.
- [ ] Store template metadata and status (`PENDING`, `ACTIVE`, `FAILED`, `REVOKED`).
- [ ] Build re-enrollment with template versioning and revocation of the prior template.
- [ ] Build template deletion on consent withdrawal, graduation, or account deletion.
- [ ] Add a scheduled retention job that removes templates for exited students.
- [ ] Add rate limiting, file/payload size limits, and replay protection.
- [ ] Audit enrollment success, failure, access, rotation, and deletion.
- [ ] Ensure biometric data never appears in logs, error reports, or API responses.

### E. Admin enrollment console

- [ ] List students with enrollment status and filters (not enrolled, pending, active, failed).
- [ ] Launch enrollment for a selected student from the admin console.
- [ ] Show attempt history and safe failure reasons.
- [ ] Allow revoking and re-enrolling with a reason.
- [ ] Gate the console behind an explicit biometric permission.
- [ ] Add privacy notice and operator guidance on screen.

### F. QA, privacy, and docs

- [ ] Unit-test quality gates, consent validation, and template lifecycle.
- [ ] Mock the face SDK in automated tests; document manual device QA matrix.
- [ ] Test withdrawal/deletion end-to-end and verify no orphaned templates.
- [ ] Review data retention jobs and access controls.
- [ ] Document the biometric data flow, threat model, and operator runbook.
- [ ] Obtain sign-off on consent copy and privacy policy.

---

## Acceptance criteria

- [ ] A student cannot be enrolled without a recorded consent.
- [ ] Successful enrollment creates exactly one active encrypted template tied to the student ID.
- [ ] Templates are unreadable in the database without the key and never returned by APIs.
- [ ] Re-enrollment versions/revokes the old template; withdrawal deletes biometric data.
- [ ] Admin can see who is enrolled and why an attempt failed without exposing biometrics.
- [ ] Enrollment is available only through the admin-assisted console; no public self-enrollment route exists.
- [ ] Enrollment works on the supported device/browser matrix.

## Out of scope

- Live verification during attendance (Phase 6).
- Student self-enrollment from home.
- Parent-facing biometric controls (revisit in Phase 13 if required).
- Native mobile SDK integration (responsive web only).

## Risks / decisions

- Browser camera/liveness is weaker than native; scope anti-spoofing expectations accordingly and document limitations.
- Regulatory obligations for minors' biometric data vary by jurisdiction — legal review is required.
- Matching threshold tuning must be shared with Phase 6 to avoid mismatched assumptions.
- Never log embeddings; treat them as sensitive personal data.
- Admin-assisted enrollment requires staffing, devices, and a private capture area.
