# Phase 2 — Sessions and QR

**Goal:** Let a teacher start a class attendance session and let students open it by scanning a QR code.

## Checklist

- [x] **2.1** Teacher selects an assigned class/subject and starts a session.
  - [x] **2.1.1** Show only classes/subjects assigned to that teacher.
  - [x] **2.1.2** Let the teacher choose the date/time and create the session.
- [x] **2.2** Support scheduled, active, paused, extended, and ended sessions; show today, upcoming, and past sessions.
  - [x] **2.2.1** Add a simple status and start/end time to each session.
  - [x] **2.2.2** Add teacher tabs or filters for today's, upcoming, and completed sessions.
- [x] **2.3** Check schedule conflicts and show the roster, current attendance counts, and session state on the session detail page.
  - [x] **2.3.1** Warn if another session overlaps for the same class/subject.
  - [x] **2.3.2** Display enrolled students and present/late/pending/absent totals.
- [x] **2.4** Show a projector-friendly QR with class/subject, countdown, connection state, and simple timed refresh.
  - [x] **2.4.1** Render the current session token as a large QR code.
  - [x] **2.4.2** Show a countdown and refresh the QR on the configured interval.
  - [x] **2.4.3** Show the class, subject, session timer, and offline/connected status around the QR.
- [x] **2.5** Add a small admin settings page for QR expiry/refresh, scan window, late cutoff, and whether face check is required.
  - [x] **2.5.1** Provide demo defaults such as a short QR lifetime and the existing 10-minute late cutoff.
  - [x] **2.5.2** Save settings in the database so a restart does not reset them.
  - [x] **2.5.3** Show the effective settings to the teacher before the session starts.
- [x] **2.6** Add a student scan screen with camera permission recovery and a manual demo-code option.
  - [x] **2.6.1** Add a prominent scan action and request camera access only after it is selected.
  - [x] **2.6.2** Show how to allow camera access again if the browser blocks it.
  - [x] **2.6.3** Allow a short session code when camera scanning is unavailable.
- [x] **2.7** Validate that the student belongs to the selected class and reject expired, wrong-session, or repeated scans.
  - [x] **2.7.1** Check the QR/session identifier and expiry on the backend.
  - [x] **2.7.2** Confirm the signed-in student is enrolled in the class.
  - [x] **2.7.3** Show a simple error for expired code, wrong class, or already scanned.
- [x] **2.8** Return a short-lived challenge/ticket after a valid scan; scanning alone does not mark the student present.
  - [x] **2.8.1** Create a temporary record tied to student and session.
  - [ ] **2.8.2** Pass the ticket to the face-assisted attendance step in Phase 3.
- [x] **2.9** Show the roster and present/late/pending/absent counts in a refreshable teacher view.
  - [x] **2.9.1** Refresh the roster periodically or when the teacher presses refresh.
  - [x] **2.9.2** Show each student's status and check-in time.
  - [x] **2.9.3** Add filters and copy-absent-list action.
- [x] **2.10** Let teachers start/pause/extend/end a session, rotate the displayed QR, and warn before ending with pending checks.
  - [x] **2.10.1** Add controls to the session detail/projector screen.
  - [x] **2.10.2** Confirm the teacher wants to end when students are still checking in.
  - [x] **2.10.3** Refresh the QR immediately after a manual rotation.
- [x] **2.11** Close stale demo sessions and mark students with no scan absent; distinguish present from late using the configured cutoff.
  - [x] **2.11.1** Add a simple close-session action/job for sessions past their end time.
  - [x] **2.11.2** Compare check-in time with session start and the configured late cutoff.
  - [x] **2.11.3** Show unresolved students as absent after the session closes.
- [x] **2.12** Record who started, changed, and ended each session; show a simple session history and safe scan failure reasons.
  - [x] **2.12.1** Store the actor, action, session, and timestamp for changes.
  - [x] **2.12.2** Show recent session changes and scan errors to the teacher/admin.

## Demo done when

A presenter can start a session, scan or enter its code as a student, and see that student appear in the teacher view.

## Acceptance criteria

- A teacher can create a session only for a class and subject assigned to them; overlapping sessions for the same class schedule are rejected with a useful explanation.
- Session state transitions follow scheduled → active/paused → ended, with extension and manual QR rotation recorded and reflected in the detail and projector views.
- The session detail page shows the correct enrolled roster, per-status counts, and today's/upcoming/past session lists; roster data refreshes after a valid scan.
- The projector QR identifies the session without exposing a reusable credential, expires/rotates at the configured interval, and shows a visible countdown and connection state.
- A student may submit a QR or demo code only for their own active enrollment. Expired, malformed, wrong-session, non-member, and duplicate submissions are rejected with safe messages.
- A successful scan returns a short-lived verification challenge or ticket; it does not create an attendance record by itself.
- Closing a session resolves remaining students as absent and classifies check-ins at either side of the configured late cutoff consistently.
- Session start, pause, extension, QR rotation, and end actions retain actor and timestamp; pending checks trigger a confirmation before ending.

## Keep it simple

Use a basic session timer and the existing API/database. No central policy builder, signing-key rotation console, or realtime infrastructure is needed for the demo.
