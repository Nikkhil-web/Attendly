# Phase 5 — Parent View and Demo Finish

**Goal:** Complete the role walkthrough, admin overview, and demo handover.

## Checklist

- [ ] **5.1** Parent dashboard with linked-child switcher, overall/month/subject attendance, history, attendance concerns, corrections, and dispute status.
  - **5.1.1** Show each linked child and allow switching between them.
  - **5.1.2** Reuse the same attendance totals as the student dashboard.
  - **5.1.3** Show low attendance, recent absence/late records, correction, and dispute outcome.
- [ ] **5.2** Add notification center and simple preferences for in-app/email demo channels, categories, opt-out, and quiet hours.
  - **5.2.1** Show alerts for absence, lateness, low attendance, correction, and dispute outcome.
  - **5.2.2** Let the user turn demo channels/categories on or off and set quiet hours.
  - **5.2.3** Include a weekly/monthly digest preview and avoid duplicate alerts for one event.
- [ ] **5.3** Admin overview with institution/department/class drill-down, attendance trends, rankings, absenteeism, and verification-failure summaries; add CSV export.
  - **5.3.1** Show institution totals and let the admin open a department, class, or student summary.
  - **5.3.2** Add date/term filters, low-attendance list, and verification failure breakdown.
  - **5.3.3** Export the current summary as CSV.
- [ ] **5.4** Admin QR/attendance settings with institution defaults, department/class overrides, effective-settings preview, policy versions, and change history.
  - **5.4.1** Configure QR expiry/refresh, scan window, late cutoff, face-check requirement, and retry limit.
  - **5.4.2** Preview which settings apply to a class before saving.
  - **5.4.3** Keep the settings used by an active session unchanged if the admin updates defaults.
- [ ] **5.5** Add demo controls to refresh the QR signing key or invalidate active demo sessions; show the effect on active sessions and audit the change.
  - **5.5.1** Add a confirmation before invalidating active QRs.
  - **5.5.2** Show which sessions need a refreshed QR afterward.
  - **5.5.3** Add the action to the admin activity history.
- [ ] **5.6** Admin activity/audit screen with filters for actor, action, entity, date, and outcome.
  - **5.6.1** Include login failures, invalid scans, attendance changes, biometric enrollment status, and session events.
  - **5.6.2** Show event details with time and request/reference ID.
  - **5.6.3** Allow a CSV export of the filtered demo activity.
- [ ] **5.7** Add basic security signals for repeated login/scan/verification failures and a simple investigation note/status.
  - **5.7.1** Group repeated failures by account/session and show a count.
  - **5.7.2** Let the admin mark a signal as open, reviewing, or resolved and add a note.
- [ ] **5.8** Add a role/permission matrix for the four fixed roles; prevent removing/demoting the only admin.
  - **5.8.1** Show the pages/actions available to each role.
  - **5.8.2** Keep the role list fixed to admin, teacher, student, and parent.
  - **5.8.3** Warn before a change would leave no admin account.
- [ ] **5.9** Show failed demo notification deliveries with status and retry action.
  - **5.9.1** List notification type, recipient, failure reason, and last attempt.
  - **5.9.2** Retry delivery through the demo notification adapter.
- [ ] **5.10** Prepare a resettable demo dataset and one-page presenter script.
  - **5.10.1** Add a single command to restore the expected users, classes, and sample attendance.
  - **5.10.2** Write a short walkthrough with the account to use for each step.
- [ ] **5.11** Check the main flow at laptop and mobile widths; verify camera-denial and empty-data fallbacks.
  - **5.11.1** Walk the QR-to-confirmation flow at both widths.
  - **5.11.2** Check no-camera, empty-list, expired QR, and failed-match states.
- [ ] **5.12** Run the key demo flows, fix visible errors, and document setup, demo accounts, user steps, and known simulations.
  - **5.12.1** Walk through admin setup, teacher session, student scan, and parent summary.
  - **5.12.2** Note which face-recognition or notification results are simulated.
  - **5.12.3** Fix errors that interrupt the presenter path.
- [ ] **5.13** Add a demo build/run checklist, environment setup, database reset/backup steps, and basic error/health screen.
  - **5.13.1** Document environment variables and commands to start each service.
  - **5.13.2** Add a simple health check and recovery steps for the local database.
- [ ] **5.14** Smoke-check the main screens on current desktop/mobile browsers, keyboard navigation, date/time boundaries, and common failures.
  - **5.14.1** Check the main paths in the browsers available for the demo.
  - **5.14.2** Check labels, focus, contrast, and keyboard access on the primary forms.
  - **5.14.3** Verify IST dates and the 10-minute late boundary.
- [ ] **5.15** If hosting the demo, add a simple build/deploy/migration/rollback checklist, HTTPS configuration, backup/restore check, error log review, and dependency update scan.
  - **5.15.1** Build frontend and backend and deploy to the selected demo host.
  - **5.15.2** Apply migrations, confirm HTTPS, and smoke-check login/attendance.
  - **5.15.3** Keep a simple rollback and database restore procedure.
- [ ] **5.16** If time allows, add basic performance checks, backup recovery, error alerts, and a short user guide for each role.
  - **5.16.1** Try a full class-sized sample roster and note slow screens.
  - **5.16.2** Verify one backup can be restored.
  - **5.16.3** Document the top tasks for admin, teacher, student, and parent.

## Demo done when

The presenter can reset the data and complete the same short walkthrough without relying on external services or a specific camera.

## Acceptance criteria

- A parent can switch among only their linked children and see the same attendance totals, dates, concerns, corrections, and dispute outcomes shown to each child; unrelated student IDs are denied.
- Notification preferences and quiet hours persist; in-app demo alerts reflect configured categories and opt-outs, while failed delivery is visible and retryable without claiming email was sent when no provider is configured.
- Admin overview filters, drill-downs, and CSV exports agree with the underlying attendance records and show their selected period and scope.
- Effective QR/attendance settings show the source of inherited or overridden values, retain policy version/history, and changes affect only sessions covered by that policy.
- Demo session invalidation/key refresh is restricted to admins, audits actor/time/reason, and visibly identifies affected active sessions.
- Audit and security screens filter by actor/action/entity/date/outcome; investigation notes/status are retained, and sensitive credentials, tokens, and face templates never appear.
- The four-role permission matrix is enforced by API routes as well as navigation; attempts to remove or demote the last active admin are rejected.
- A reset from the documented procedure restores the demo dataset and presenter script; the handover lists setup, demo accounts, steps, external-service assumptions, and simulations.
- The documented desktop/mobile smoke paths pass for available browsers, keyboard-only primary flows, camera denial, empty data, and IST/late-cutoff boundaries.
- If hosted, deployment acceptance requires a successful build, migration, HTTPS check, backup restore, rollback plan, and reviewed error logs; otherwise hosting-specific items are explicitly marked not applicable.
- If optional performance work is included, a class-sized sample has recorded response measurements and a verified restorable backup.

## Keep it simple

Use in-app sample notifications and simple local charts/reports. Production hosting, formal security audits, accessibility certification, load testing, managed storage, email/SMS providers, and disaster-recovery drills can wait beyond the college demo.
