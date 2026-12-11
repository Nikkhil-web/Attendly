# Phase 7 — Teacher Live Attendance Monitoring

**Goal:** Teachers watch attendance happen in real time as students scan, with counts, verified students, pending verifications, failures, and not-yet-marked students.

**Depends on:** Phase 6
**Unlocks:** Phase 8 (manual correction) and Phase 12 (analytics)
**Milestone:** M2

---

## Deliverables

- Authenticated realtime channel per attendance session.
- Live session dashboard with counts and student roster.
- Verification failure/pending feed.
- Session controls from the live screen.
- Reconnect, backfill, and snapshot consistency.

---

## Tasks

### A. Realtime infrastructure

- [ ] Finalize realtime transport (SSE vs Socket.IO) and document the choice.
- [ ] Authenticate realtime connections and authorize teacher access to a session.
- [ ] Create rooms/channels scoped to session IDs.
- [ ] Publish events for attendance marked, verification failed, student joined, session state changed.
- [ ] Add heartbeat, reconnect, and cleanup for abandoned connections.
- [ ] Ensure events are not a source of truth: always reconcile with the API/DB.

### B. Live session APIs

- [ ] `GET /sessions/:id/live` returning snapshot: counts, roster with status, pending verifications, failures.
- [ ] `GET /sessions/:id/events?since=` for backfill after reconnect.
- [ ] Add pagination/virtualization support for large classes.
- [ ] Include last-updated timestamp and session state in every payload.
- [ ] Enforce teacher ownership and admin read access.

### C. Teacher live dashboard UI

- [ ] Build a session header: class, section, subject, timer, status, QR shortcut.
- [ ] Show live counters: expected, present, late, pending, absent/not marked, failed.
- [ ] Show a searchable roster with status badges and last update time.
- [ ] Highlight newly marked students with a subtle animation (respect reduced motion).
- [ ] Show a verification failure feed with student, reason, and timestamp.
- [ ] Show pending manual-verification items with a clear next action.
- [ ] Add filters: all, present, late, pending, failed, not marked.
- [ ] Show a connection state indicator and last synced time.
- [ ] Add a "copy absent list" action for quick classroom use.
- [ ] Make the layout usable on a teacher laptop/tablet and accessible.

### D. Session controls

- [ ] Start/end/pause/extend from the live screen with confirmation.
- [ ] Open the projector view in a new window/tab.
- [ ] Regenerate/rotate the QR immediately if needed (audited).
- [ ] Warn before ending a session with pending verifications.
- [ ] Prevent double actions and show optimistic states safely.

### E. Notifications and edge cases

- [ ] Notify the teacher when a verification fails repeatedly or a student needs manual review.
- [ ] Handle students joining late and session auto-close.
- [ ] Handle duplicate events idempotently.
- [ ] Reconcile stale UI after reconnect or tab sleep.
- [ ] Ensure no cross-session event leakage.

### F. QA and docs

- [ ] Backend tests for live snapshot authorization and event scoping.
- [ ] Frontend tests for counters, filters, and reconnect states.
- [ ] Playwright test: simulated attendance event updates the roster.
- [ ] Manual multi-client test: simulate 30+ students scanning concurrently.
- [ ] Document the event contract and reconnect/backfill strategy.

---

## Acceptance criteria

- [ ] Teacher sees new attendance within a few seconds without refreshing.
- [ ] Counts always reconcile with the database after reconnect.
- [ ] Only the assigned teacher/admin can open a session's live channel.
- [ ] Failed and pending verifications are visible and actionable.
- [ ] Ending a session with pending items shows a warning.
- [ ] The dashboard remains usable for a full class roster.

## Out of scope

- Manual correction workflow and audit reasons (Phase 8).
- Historical analytics and reports (Phase 12).
- Parent notifications (Phase 13).

## Risks / decisions

- Realtime scale per institution may require a shared pub/sub adapter (Redis) before Phase 15.
- Classroom Wi-Fi may drop; design for reconnect and eventual consistency.
- Avoid putting sensitive student data in event payloads beyond what the teacher needs.
