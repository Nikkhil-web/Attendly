# Phase 14 — Admin Analytics, QR Policy Center & Security Console

**Goal:** Give administrators institution-wide analytics, centralized QR/attendance policy control, and a complete audit and security investigation console.

**Depends on:** Phase 13
**Unlocks:** Phase 15
**Milestone:** M4

---

## Deliverables

- Institution and department analytics with rankings and absenteeism.
- Central QR/session policy configuration with versioning and overrides.
- Audit and security log viewer with filters and export.
- Verification failure monitoring and suspicious-activity signals.
- User role/permission administration.

---

## Tasks

### A. Institution analytics

- [ ] Define institution/department/class metrics and comparison rules.
- [ ] `GET /admin/analytics/overview` with date range and academic term.
- [ ] `GET /admin/analytics/departments` with comparative statistics.
- [ ] `GET /admin/analytics/classes` with attendance trends.
- [ ] `GET /admin/analytics/rankings` for student/class attendance rankings (privacy-reviewed).
- [ ] `GET /admin/analytics/absenteeism` with chronic-absence segmentation using the 75% threshold.
- [ ] `GET /admin/analytics/verification-failures` with failure reasons and trends.
- [ ] Add drill-down from institution → department → class → student.
- [ ] Pre-aggregate or cache heavy queries; define refresh cadence.
- [ ] Export analytics summaries.

### B. Admin analytics UI

- [ ] Build an admin analytics dashboard with KPI cards and filters.
- [ ] Build department and class comparison charts with accessible tables.
- [ ] Build rankings and absenteeism tables with drill-down.
- [ ] Build the verification failure monitor with reason breakdowns.
- [ ] Add date/term filters and consistent metric definitions with teacher views.
- [ ] Handle large datasets, empty states, and IST timezone boundaries.
- [ ] Make exports and scheduled snapshots available if required.

### C. QR and attendance policy center

- [ ] Define policy scope: institution default, department override, class/section override.
- [ ] Configure QR expiry, rotation interval, scan window, late threshold, verification requirement, retry limits, and allowed devices.
- [ ] Enforce mandatory initial policy setup; there are no built-in QR defaults.
- [ ] Add a visual rule builder with validation and preview of the effective policy.
- [ ] Version policies and show change history with actor and reason.
- [ ] Apply policy snapshots to active sessions without breaking them.
- [ ] Add an emergency "rotate signing keys / invalidate sessions" control with confirmation.
- [ ] Audit every policy change and key rotation.
- [ ] Expose an effective-policy explainer to teachers.

### D. Audit and security logs

- [ ] Define the audit event catalog across auth, users, academics, biometrics, sessions, attendance, disputes, notifications, and admin actions.
- [ ] Build `GET /admin/audit-logs` with filters: actor, action, entity, date range, IP, outcome.
- [ ] Build an audit detail view with request ID and before/after diff.
- [ ] Build a security dashboard: failed logins, lockouts, invalid QR attempts, verification failures, permission denials.
- [ ] Add export with access control and audit-of-export.
- [ ] Define retention, archival, and legal-hold policy.
- [ ] Ensure audit logs are append-only and protected from application-level deletion.
- [ ] Add alerts for defined suspicious patterns (e.g. repeated mismatches, brute force, off-hours admin changes).
- [ ] Provide an incident investigation workflow with notes and status.

### E. Roles and permissions administration

- [ ] Build a role/permission matrix UI for the fixed four roles.
- [ ] Do not allow custom role creation in v1; only the four role permission sets are editable.
- [ ] Prevent removal of the last admin and self-lockout.
- [ ] Audit every role/permission change.
- [ ] Add a permission simulator/preview before saving.

### F. QA and docs

- [ ] Tests: analytics calculations, scope, caching, and IST timezone behavior.
- [ ] Tests: policy resolution order, effective snapshots, and key rotation.
- [ ] Tests: audit immutability, filters, export authorization, and alert rules.
- [ ] Frontend tests for charts, filters, policy builder, and audit detail.
- [ ] Security review of admin-only surfaces and destructive actions.
- [ ] Document the audit event catalog, policy precedence, and incident runbook.

---

## Acceptance criteria

- [ ] Admins see correct institution, department, and class analytics with drill-down.
- [ ] Policy overrides resolve predictably and are visible before saving; no default policy exists without admin setup.
- [ ] Active sessions continue safely when policy changes.
- [ ] Every sensitive action appears in the audit log with actor and context.
- [ ] Admins can investigate failed logins, invalid QR scans, and verification failures.
- [ ] Audit logs cannot be modified or deleted through the application.
- [ ] The last admin cannot be removed or demoted.
- [ ] Exports are authorized and themselves audited.

## Out of scope

- External SIEM integration (note as future work).
- Automated legal/compliance reporting.
- Cross-institution benchmarking unless multi-tenancy was approved.

## Risks / decisions

- Audit volume can grow quickly; define retention and archival early.
- Rankings can stigmatize students; review privacy and opt-out policy.
- Policy complexity can confuse teachers; default to institution-wide settings.
- Key rotation must be rehearsed to avoid invalidating live attendance.
