# Phase 15 — Hardening, UAT & Launch

**Goal:** Make Attendly secure, reliable, observable, accessible, documented, and deployable for a real institution.

**Depends on:** Phase 14
**Unlocks:** production launch
**Milestone:** M5

---

## Deliverables

- Security and privacy review with fixes.
- Performance and reliability validation.
- End-to-end and UAT sign-off on critical flows.
- CI/CD, environments, monitoring, backups, and runbooks.
- Launch checklist and handover documentation.

---

## Tasks

### A. Security and privacy

- [ ] Run an OWASP Top 10 review across APIs and frontend.
- [ ] Verify authorization on every route and object (IDOR/BOLA tests).
- [ ] Review secrets management, env separation, and key rotation.
- [ ] Enforce HTTPS, secure cookies, CSP, HSTS, and CORS in production.
- [ ] Review CSRF protections and file-upload security (type, size, malware, signed URLs).
- [ ] Run dependency and container vulnerability scans; patch criticals.
- [ ] Verify rate limits, lockouts, and abuse protections.
- [ ] Review biometric consent, retention, deletion, and access logging with legal counsel.
- [ ] Verify PII minimization in logs, analytics, and error tracking.
- [ ] Conduct a data-deletion and export request drill.
- [ ] Penetration-test the attendance/QR/verification flow specifically.

### B. Performance and scalability

- [ ] Add and review database indexes for all hot queries.
- [ ] Analyze slow queries and fix N+1 patterns.
- [ ] Load-test QR scan bursts, live dashboards, and analytics.
- [ ] Test realtime behavior with many concurrent sessions and clients.
- [ ] Add caching where safe and define invalidation.
- [ ] Optimize frontend bundles, images, and route-level code splitting.
- [ ] Test low-bandwidth and low-end devices.
- [ ] Define capacity limits and scaling strategy (API replicas, worker scaling, DB connections).

### C. Reliability and observability

- [ ] Add structured logs, metrics, and tracing with correlation IDs.
- [ ] Add error tracking (e.g. Sentry) with PII scrubbing.
- [ ] Add uptime checks and alerting for API, DB, queue, and realtime.
- [ ] Verify backup and restore procedures for database and object storage.
- [ ] Test migration rollback and disaster recovery.
- [ ] Add health/readiness checks and graceful shutdown in production.
- [ ] Document incident response and on-call ownership.
- [ ] Add job monitoring for notifications, reports, and auto-close tasks.

### D. Quality and accessibility

- [ ] Run full E2E suites for the critical paths: login, enrollment, session, scan, verify, correction, dispute, parent alert, admin audit.
- [ ] Run cross-browser and device QA (Chrome, Safari, Firefox, Android, iOS).
- [ ] Complete an accessibility audit (WCAG 2.1 AA): keyboard, focus, labels, contrast, reduced motion.
- [ ] Test Asia/Kolkata (IST) and locale edge cases.
- [ ] Test failure paths: camera denial, offline, expired QR, duplicate scan, notification outage.
- [ ] Fix all P0/P1 defects; triage the rest.
- [ ] Run UAT with representative admins, teachers, students, and parents.
- [ ] Capture sign-off per role and per feature.

### E. Deployment and operations

- [ ] Define environments: local, staging, production.
- [ ] Finalize CI/CD: build, test, migrate, deploy, smoke test, rollback.
- [ ] Provision managed PostgreSQL, Redis (if used), object storage, and the email provider; add SMS/push providers only when those channels are enabled.
- [ ] Configure deliverable student email provisioning for registration using a provider-supported mailbox or alias integration; verify uniqueness, password-reset delivery, and notification delivery. Keep generated `.local` login aliases development-only and unavailable for production accounts.
- [ ] Configure domains, TLS, DNS, and environment secrets.
- [ ] Run production migrations and seed the first admin safely.
- [ ] Add database backup schedules and retention.
- [ ] Add log retention and monitoring dashboards.
- [ ] Prepare a go-live and rollback checklist.
- [ ] Run a staging dress rehearsal with real devices and a sample class.

### F. Documentation and handover

- [ ] Update architecture diagrams, API docs, and data dictionary.
- [ ] Write operator runbooks: user management, enrollment issues, attendance incidents, notification failures, key rotation.
- [ ] Write user guides for admin, teacher, student, and parent.
- [ ] Document support and escalation paths.
- [ ] Prepare privacy policy, consent copy, and retention documentation.
- [ ] Train staff and run a pilot session.
- [ ] Define post-launch monitoring and feedback cadence.

---

## Acceptance criteria

- [ ] No open P0/P1 security or correctness defects.
- [ ] All critical E2E flows pass in staging on supported devices.
- [ ] Load tests meet agreed latency and concurrency targets.
- [ ] Backups restore successfully in a drill.
- [ ] Monitoring alerts fire for simulated failures.
- [ ] Accessibility audit has no blocking issues.
- [ ] UAT sign-off is recorded for all four roles.
- [ ] Production deployment and rollback are rehearsed.
- [ ] Runbooks and user guides are published.

## Out of scope

- Post-launch feature expansion.
- Multi-institution onboarding unless approved earlier.
- Native app store release unless chosen in Phase 1.

## Risks / decisions

- Biometric compliance may require legal review before launch; start early.
- Classroom connectivity and device diversity are the biggest operational unknowns; pilot first.
- Avoid launching notifications at full volume; ramp up with a small cohort.
- Budget for email and storage now; SMS costs apply only if that channel is enabled later.
