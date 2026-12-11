# Phase 6 — Student Attendance & Face Verification

**Goal:** Student scans the classroom QR, unlocks the front camera, completes a randomized facial challenge, passes face verification, and gets instant attendance confirmation.

**Depends on:** Phase 5
**Unlocks:** Phase 7 (live monitoring) and later student features
**Milestone:** M2

---

## Deliverables

- One-time verification challenge service with randomized prompts.
- Mobile-first scan → challenge → verify → confirm flow.
- Server-side face matching against the enrolled template.
- Idempotent attendance marking with confidence and failure reasons.
- Retry, fallback, and failure-handling paths.

---

## Tasks

### A. Verification challenge service

- [ ] Define `VerificationChallenge` (ticket, student, session, prompt, nonce, expiry, status, attempts).
- [ ] Generate randomized prompts from an approved set: blink, turn head left/right, smile, nod.
- [ ] Ensure prompts are unpredictable and not reused within a short window.
- [ ] Bind the challenge to the scan ticket, student, session, and device metadata.
- [ ] Enforce expiry, single use, and attempt limits.
- [ ] Return structured instructions and accessible alternatives for camera limitations.
- [ ] Audit challenge issuance and outcomes without storing raw biometrics.

### B. Student scan and capture UI

- [ ] Build a mobile-first student home with a prominent "Scan QR" action.
- [ ] Implement in-app QR scanning with camera permission handling.
- [ ] Show a manual entry fallback if the camera is unavailable (policy-controlled).
- [ ] Validate the QR with the backend before opening the front camera.
- [ ] Display the randomized challenge prompt with a countdown.
- [ ] Capture frames and run on-device landmark/liveness checks.
- [ ] Show progress states: scanning, validating, challenge, verifying, success, failure.
- [ ] Handle camera denial, low light, no face, multiple faces, and timeout with clear recovery steps.
- [ ] Prevent screenshots/recording where the platform allows it (defense in depth only).
- [ ] Provide an instant confirmation screen with subject, time, and status (present/late).

### C. Matching and attendance marking

- [ ] Build the matching service: compare live embedding to the active enrolled template.
- [ ] Apply the agreed threshold, quality gates, and liveness result.
- [ ] Store only the decision, score band, algorithm version, and timestamps — not raw images.
- [ ] `POST /attendance/verify` validates the challenge, performs matching, and marks attendance atomically.
- [ ] Enforce idempotency: repeated submissions return the existing result, never duplicate records.
- [ ] Apply present vs late using server time and the 10-minute late cutoff.
- [ ] Reject if the student already has a record or the session closed.
- [ ] Return safe, actionable failure codes (mismatch, liveness failed, expired, already marked, camera quality).
- [ ] Emit an event for live monitoring (Phase 7) and write an audit entry.
- [ ] Send attendance confirmation notifications to the student (in-app first).

### D. Retry and fallback

- [ ] Allow a limited number of retries within the challenge window.
- [ ] Escalate repeated failures to "pending manual verification" instead of blocking the student silently.
- [ ] Show the student what happens next when verification fails.
- [ ] Give teachers a queue of failed/pending verifications (full UI in Phase 7).
- [ ] Define policy for manual teacher override and later audit (Phase 8).

### E. Security and privacy

- [ ] Rate-limit scan/verify per student, session, and IP.
- [ ] Prevent challenge/ticket replay and session fixation.
- [ ] Encrypt biometric payloads in transit (HTTPS) and at rest.
- [ ] Ensure no raw frames are persisted by default; if stored for review, encrypt and auto-delete.
- [ ] Add anomaly signals: repeated mismatches, impossibly fast scans, shared devices.
- [ ] Ensure error messages do not reveal another student's data.
- [ ] Review device permissions and browser storage for biometric leakage.

### F. QA and docs

- [ ] Tests: prompt generation, expiry, replay, attempt limits, idempotent marking, late boundary.
- [ ] Tests: match success/failure with a mocked matcher; threshold boundary cases.
- [ ] Manual device matrix: iOS Safari, Android Chrome, low-end devices, poor lighting.
- [ ] Measure end-to-end latency from scan to confirmation.
- [ ] Document the verification state machine and failure codes.
- [ ] Run an accessibility pass on the student flow.

---

## Acceptance criteria

- [ ] A student can scan the live QR, complete a randomized challenge, and see confirmed attendance.
- [ ] A student not enrolled in the class cannot verify.
- [ ] An expired or reused ticket is rejected.
- [ ] Duplicate submissions never create duplicate attendance records.
- [ ] A failed liveness/mismatch does not mark attendance and offers a retry or manual-review path.
- [ ] Raw facial images are not stored by default, and logs contain no biometric data.
- [ ] Present/late is determined by server time and the 10-minute late cutoff.

## Out of scope

- Teacher live dashboard (Phase 7).
- Manual corrections with audit (Phase 8).
- Attendance analytics and history screens (Phases 9 and 12).

## Risks / decisions

- Browser liveness is weaker than native; document the limitations and set anti-spoofing expectations. A native app is out of scope.
- Threshold tuning trades false rejects against false accepts; needs a supervised pilot.
- Shared phones and poor connectivity need explicit fallback policies.
- If raw-frame review is required for disputes, define encrypted, short-retention storage before building it.
