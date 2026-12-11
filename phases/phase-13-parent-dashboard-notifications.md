# Phase 13 — Parent Dashboard & Attendance Notifications

**Goal:** Parents can monitor each linked child's attendance and receive timely, preference-aware notifications about absences, lateness, shortages, and dispute outcomes.

**Depends on:** Phase 12
**Unlocks:** Phase 14
**Milestone:** M4

---

## Deliverables

- Parent-child access controls and parent dashboard.
- Child attendance summary, subject view, history, and concerns.
- Notification domain: templates, preferences, outbox, worker, and provider adapters.
- In-app + email notifications with retries; SMS and web push adapters are deferred.
- Automated triggers for absence, lateness, threshold, corrections, and disputes.

---

## Tasks

### A. Parent access and APIs

- [ ] Enforce that parents can access only linked children, with relationship/permission checks.
- [ ] Define behavior for multiple children and multiple guardians per child.
- [ ] `GET /parent/children` with safe summaries.
- [ ] `GET /parent/children/:id/attendance/summary`.
- [ ] `GET /parent/children/:id/attendance/subjects`.
- [ ] `GET /parent/children/:id/attendance/history`.
- [ ] `GET /parent/children/:id/concerns` for low attendance and recent absences.
- [ ] `GET /parent/children/:id/disputes` for dispute status (read-only by default).
- [ ] Audit parent access to sensitive records where required.

### B. Parent dashboard UI

- [ ] Build a parent layout with a child switcher.
- [ ] Build child summary cards: overall %, month %, absences, threshold status.
- [ ] Build subject-wise attendance and daily history views.
- [ ] Build a concerns panel with severity and recommended action.
- [ ] Show recent corrections and dispute outcomes.
- [ ] Add a notification center and preferences page.
- [ ] Make the experience mobile-first and accessible.
- [ ] Handle unlinked accounts, missing data, and multiple children gracefully.

### C. Notification domain

- [ ] Define `Notification` (recipient, type, channel, payload, status, attempts, dedupe key).
- [ ] Define `NotificationPreference` per user: channels, quiet hours, digest frequency, categories.
- [ ] Build a template registry with versioned, localized-ready content.
- [ ] Build the outbox pattern: write notifications transactionally, deliver asynchronously.
- [ ] Build a worker with retries, exponential backoff, and dead-letter handling.
- [ ] Add idempotency/deduplication keys to prevent duplicate alerts.
- [ ] Implement provider adapters: in-app (DB) and email first; keep SMS and web push behind the same interface for later.
- [ ] Add a dev mode that logs deliveries and a dev mail catcher instead of sending.
- [ ] Track delivery status and expose it to admins for troubleshooting.

### D. Triggers and rules

- [ ] Notify on absence after the session finalizes.
- [ ] Notify on late arrival according to policy.
- [ ] Notify when attendance crosses below the institution threshold.
- [ ] Notify on attendance corrections affecting the child.
- [ ] Notify on dispute submission, approval, or rejection.
- [ ] Add weekly/monthly summary digests.
- [ ] Respect quiet hours, preferences, and deduplication.
- [ ] Allow parents to opt out of non-essential channels where legally permitted.
- [ ] Avoid notifying before attendance is finalized.

### E. Delivery and operations

- [ ] Add an admin view of failed deliveries and retry controls (base for Phase 14).
- [ ] Add bounce/invalid-contact handling for email now and SMS when it is enabled.
- [ ] Add unsubscribe/consent handling for email now and SMS when it is enabled.
- [ ] Monitor queue depth, failure rate, and delivery latency.
- [ ] Document provider setup, credentials, and rate limits.

### F. QA and docs

- [ ] Tests: parent access isolation across families.
- [ ] Tests: trigger generation, deduplication, quiet hours, and retries.
- [ ] Provider tests with mocked adapters; one sandbox integration test per channel.
- [ ] Frontend tests for child switching and preferences.
- [ ] Playwright test: parent sees a child's attendance and a notification.
- [ ] Document notification categories, templates, and SLAs.

---

## Acceptance criteria

- [ ] A parent sees only their linked children and cannot access another family's data.
- [ ] Attendance percentages and history match the student view.
- [ ] Absence, lateness, threshold, correction, and dispute events generate in-app and email notifications per preference.
- [ ] Notifications are deduplicated and retried safely.
- [ ] Parents can manage in-app and email channels and quiet hours.
- [ ] Delivery failures are visible and recoverable.
- [ ] Notification content never exposes unnecessary sensitive data.

## Out of scope

- SMS and web push delivery in the first release (adapters can follow).
- Parent-teacher messaging/chat.
- Fee, exam, or transport modules.
- Native push apps (responsive web only).

## Risks / decisions

- Email deliverability depends on a verified sending domain and provider setup; configure SPF/DKIM/DMARC.
- SMS costs and regional regulations apply when SMS is added later; define which events justify it.
- Guardian contact data quality and consent are prerequisites.
- Too many alerts cause fatigue; default to meaningful, consolidated notifications.
- A parent with multiple children needs per-child preferences if the brief requires it.
