# Phase 4 — Dashboards and Class Tools

**Goal:** Give each role a useful view of attendance and finish the student/teacher workflows.

## Checklist

- [ ] **4.1** Teacher live session view: roster, present/late/pending/failed/absent filters, counts, sync state, QR shortcut, absent-list copy, and session controls.
  - **4.1.1** Refresh the view periodically and after reconnecting to the session.
  - **4.1.2** Highlight new check-ins and show failed/pending checks with a next action.
  - **4.1.3** Let the teacher start, pause, extend, end, or open the projector screen.

- [ ] **4.2** Let teachers mark present/late/absent/excused or correct a record; capture reason and remarks, show before/after history, and allow admin reversal.
  - **4.2.1** Add status actions to a student's session row.
  - **4.2.2** Require a reason category and short note for a correction.
  - **4.2.3** Save old/new status, actor, and time; allow an admin to reverse with a reason.

- [ ] **4.3** Show students their profile, overall/monthly/subject percentages, date-filtered session history, attendance warnings, and correction history.
  - **4.3.1** Add summary cards and subject totals.
  - **4.3.2** Add date/month filters and status/time for each session.
  - **4.3.3** Explain low-attendance warnings and show who changed a record and why.
  
- [ ] **4.4** Let teachers post class announcements and attach lecture notes; let enrolled students view/download them.
  - **4.4.1** Create, edit, publish, and remove class announcements.
  - **4.4.2** Upload a note with title, subject, class, and description.
  - **4.4.3** List notes and downloads only for students in the relevant class/subject.

- [ ] **4.5** Add an attendance simulator for skipping/attending the next N classes, reaching a target, and checking whether a specific class can be skipped.
  - **4.5.1** Provide presets such as “miss the next three classes” and “attend until 85%”.
  - **4.5.2** Show current and projected percentages, verdict, and assumptions.
  - **4.5.3** Keep simulations separate from saved attendance records.

- [ ] **4.6** Add a contribution calendar with daily status, month navigation, legend, and session details.
  - **4.6.1** Use attendance records to color/label each class day.
  - **4.6.2** Distinguish weekends, holidays, and days without a class.
  - **4.6.3** Open a day to show its sessions and statuses.

- [ ] **4.7** Let students submit, view, and withdraw attendance disputes; let teachers/admins review, request information, approve/reject with a reason, and update attendance on approval.
  - **4.7.1** Student selects a record, category, and explanation, then submits the dispute.
  - **4.7.2** Teacher/admin queue supports open, under-review, more-info, approved, and rejected states.
  - **4.7.3** Approval updates attendance through the correction flow; rejection includes a reason.

- [ ] **4.8** Support simple dispute evidence attachments using local/demo storage; show status, due date, and timeline.
  - **4.8.1** Allow a small image or document attachment and display upload progress.
  - **4.8.2** Show submitted/reviewed/resolved timestamps and the reviewer's response.
  - **4.8.3** Let the student withdraw an open dispute.

- [ ] **4.9** Add student streaks and badges: first attendance, weekly/monthly streak, perfect month, comeback, early arrival, and subject progress.
  - **4.9.1** Calculate badges from attendance history.
  - **4.9.2** Show locked/unlocked badges and progress on the student dashboard.
  - **4.9.3** Recalculate badges after a teacher corrects a record.

- [ ] **4.10** Add teacher analytics with class/subject/date filters: attendance trends, subject comparisons, frequently absent/at-risk lists, verification failures, and daily/monthly CSV reports.
  - **4.10.1** Show attendance totals and trends by day/week/month.
  - **4.10.2** List students below the 75% target or frequently absent, with a short explanation.
  - **4.10.3** Preview and download simple daily, monthly, subject, and at-risk CSV reports.

- [ ] **4.11** Let teachers acknowledge an at-risk item and navigate to the relevant student/session detail.
  - **4.11.1** Add a dismiss/acknowledge action with a short reason.
  - **4.11.2** Link the item to the student's attendance history.

- [ ] **4.12** Use one attendance formula across screens: late counts present; excused sessions are excluded.
  - **4.12.1** Calculate attended ÷ scheduled eligible sessions.
  - **4.12.2** Exclude excused sessions and apply corrections before calculating totals.
  
- [ ] **4.13** Use the 75% attendance target, 10-minute late cutoff, IST dates, weekdays, and configured holidays consistently.
  - **4.13.1** Share the same rules between dashboard, simulator, calendar, and reports.
  - **4.13.2** Check month boundaries and late arrival around the cutoff.

- [ ] **4.14** Use sample data, simple tables/charts, and clear empty/error states so every screen can be demonstrated.
  - **4.14.1** Seed both ordinary and edge-case examples.
  - **4.14.2** Provide a table or text alternative for each chart.

## Demo done when

The presenter can follow one attendance record from teacher session view to student history and demonstrate a correction or dispute.

## Acceptance criteria

- Teachers can find a session and filter its roster by present, late, pending, failed, and absent; counts match the displayed roster and update after refresh/reconnect.
- Manual attendance changes require a reason, retain before/after values, actor, and timestamp, and can be reversed only by an admin with a recorded reason.
- Students can view only their own profile, attendance totals, subject/month breakdown, dated history, warnings, and correction history.
- Attendance percentages use attended ÷ eligible scheduled sessions, count late as attended, exclude excused sessions, and apply corrections consistently in dashboards, simulator, calendar, and reports.
- Date filters and calendar use institution timezone (Asia/Kolkata), configured weekdays/holidays, and the same late cutoff, including tested month/year boundaries.
- Students can read/download materials for enrolled classes only; teachers can post materials only to assigned classes.
- A dispute moves through submitted, information requested, approved/rejected, and withdrawn states with actor, reason, due date where applicable, evidence metadata, and a visible timeline; approval updates attendance exactly once.
- Simulator answers can be reproduced from the same attendance rule and show the inputs used; calendar dates link to the relevant session details.
- Analytics and CSV exports respect teacher assignment scope and selected filters, and a text/table alternative is available for each chart.
- Seeded ordinary and edge-case data support the demonstration; each main screen provides clear loading, empty, and error states.

## Keep it simple

Prefer straightforward totals, tables, local attachments, and seeded examples over complex analytics, report jobs, or elaborate gamification.
