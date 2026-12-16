# Phase 3 — Face-Assisted Attendance

**Goal:** Connect enrollment, ML face recognition, and the camera challenge to the attendance walkthrough.

**Important:** Face landmarks show where facial features are. They do not identify a person. Recognition requires an embedding model and a comparison step.

## Checklist

- [x] **3.1** Admin-only local face guidance screen and biometric data model.
  - **3.1.1** The browser displays the camera and face landmarks locally.
  - **3.1.2** The database schema has consent, profile, encrypted template, attempt, and audit records.

- [x] **3.2** Development-only enrollment endpoint with consent record, template encryption, versioning, and lifecycle audit.
  - **3.2.1** The endpoint is available for local development only.
  - **3.2.2** The frontend does not submit templates yet.

- [x] **3.3** Add an enrollment list with not-enrolled/active/failed status, attempt history, safe failure reasons, revoke, and re-enroll actions.
  - [x] **3.3.1** List students and their enrollment status.
  - [x] **3.3.2** Show attempt date and a human-readable failure message.
  - [x] **3.3.3** Add revoke and re-enroll buttons for an admin.

- [x] **3.4** Connect a selected student to capture; show a simple student/guardian demo acknowledgement, camera recovery, lighting/centering tips, and retry.
  - [x] **3.4.1** Start enrollment from the selected student's admin page.
  - [x] **3.4.2** Show a brief explanation and record the demo acknowledgement.
  - [x] **3.4.3** Request camera access, display recovery steps, and let the operator retry.

- [x] **3.5** Generate and store an ML face embedding during enrollment.
  - [x] **3.5.1** Use the same recognition model and preprocessing for enrollment and attendance.
  - [x] **3.5.2** Detect one face, align/crop it, resize and normalize the model input, then run inference.
  - [x] **3.5.3** Convert the model output into a normalized numeric embedding and associate it with the selected student.
  - [x] **3.5.4** Store the embedding through the existing development enrollment endpoint; never use landmarks alone as an identity template.

- [x] **3.6** Match an attendance face against the enrolled student's embedding.
  - **3.6.1** Capture a fresh frame after the student scans the session QR and completes the prompt.
  - **3.6.2** Run the same alignment and model preprocessing used during enrollment.
  - **3.6.3** Compare the new embedding with that student's enrolled embedding using cosine similarity or the model's selected distance measure.
  - **3.6.4** Apply one demo threshold: match records attendance; non-match offers retry or teacher review.
  - **3.6.5** Keep matching 1:1 with the student on the signed-in account; do not search the whole student list. Re-check on the server that both the student account and enrollment status are `ACTIVE` at match time; otherwise reject verification.

- [x] **3.7** Keep local face checks, multi-angle prompts, and randomized movement prompt available as demonstrations, with a manual fallback.
  - [x] **3.7.1** Show face presence, centering, lighting, and landmark visibility guidance.
  - [x] **3.7.2** Ask for a short blink/smile or angle movement as a visible demo challenge.
  - [x] **3.7.3** If camera access or the challenge fails, offer retry and manual teacher review.

- [x] **3.8** After QR scan, show the student challenge, countdown, progress, retry/timeout states, and camera-denial recovery.
  - [x] **3.8.1** Show the challenge returned for the scanned session.
  - [x] **3.8.2** Display countdown and clear scanning, checking, matched, and failed states.
  - [x] **3.8.3** Explain how to retry or request manual attendance when the camera is unavailable.

- [x] **3.9** Connect a successful demo verification to an attendance record; prevent a duplicate record for the same student/session.
  - [x] **3.9.1** Store the student, session, result, method, and check-in time.
  - [x] **3.9.2** Set present/late from the session start and late cutoff.
  - [x] **3.9.3** Return the existing result if the same student submits twice.

- [ ] **3.10** Add a duplicate-face demo check when a usable local embedding is available; if it is only mocked, show that it is a simulated duplicate result.
  - **3.10.1** Compare a new enrollment embedding against existing demo embeddings.
  - **3.10.2** Show a possible-duplicate warning for operator review; do not silently merge student identities.

- [x] **3.11** Show confirmation with class, subject, time, and present/late status.
  - [x] **3.11.1** Show an attendance confirmation after a successful match.
  - [x] **3.11.2** Show the matching failure reason and next action without exposing another student's information.
  
- [x] **3.12** Provide a manual teacher-review path after repeated camera/match failures.
  - [x] **3.12.1** Add the failed attempt to the teacher's pending list.
  - [x] **3.12.2** Let the teacher mark the student present/late with a reason.

## Demo done when

The presenter can enroll a demo student, run a matching or clearly labeled simulated match after QR scan, and record attendance. A camera-free fallback keeps the walkthrough moving.

## Acceptance criteria

- Only an authorized admin can enroll, inspect, revoke, or re-enroll a student face profile; every attempt records operator, time, outcome, and a safe failure code.
- The enrollment flow presents the acknowledgement before capture, handles camera denial and retry, and makes clear how to continue with manual review.
- Face templates are encrypted at rest, versioned, and never returned by API responses or written to logs; revoke removes active matching eligibility and is audited.
- Enrollment and attendance use the same documented embedding model and preprocessing when real matching is enabled. Any mocked/local-only match is labeled as a simulation in the UI and confirmation.
- Attendance matching is bound to the student and active session from the verified QR challenge; low-confidence, duplicate, expired, and mismatched results do not create attendance.
- A successful verification creates no more than one attendance record per student/session and confirms class, subject, time, and present/late result.
- Repeated camera or match failures create a teacher-review item with a safe reason and no exposure of another student's biometric data.
- Camera-free demo mode can complete the same flow without representing landmarks as identity recognition.

## Keep it simple

Use one local model, one demo threshold, and the existing database. Institutional approval, managed KMS, production liveness, and production accuracy claims are outside this college demo. Clearly label simulations; do not claim landmark tracking is face recognition.
