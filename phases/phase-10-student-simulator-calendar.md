# Phase 10 — Student Insights: What-If Simulator & Contribution Calendar

**Goal:** Help students understand attendance patterns and plan ahead with hypothetical scenarios and a GitHub-style attendance calendar.

**Depends on:** Phase 9
**Unlocks:** Phase 11
**Milestone:** M3

---

## Deliverables

- Server-side attendance projection engine with tested rules.
- What-if simulator API and interactive UI.
- Attendance contribution calendar with status colors and month navigation.
- Accessible explanations for every simulated result.

---

## Tasks

### A. Projection engine

- [ ] Define the projection model: remaining scheduled classes, current attended/total, minimum threshold (75%), late = present, excused excluded.
- [ ] Use the shared attendance formula and Mon–Fri academic calendar; do not duplicate policy logic.
- [ ] Implement pure functions for: miss next N classes, attend next N classes, required classes to reach target %, can I skip a specific class.
- [ ] Account for holidays, future scheduled sessions, and subject-specific vs overall scenarios.
- [ ] Enforce bounds and validate inputs (non-negative, capped ranges).
- [ ] Return a transparent explanation: current %, projected %, margin, assumptions.
- [ ] Handle edge cases: zero scheduled classes, already above target, impossible target, past dates.
- [ ] Unit-test the engine exhaustively with table-driven cases.

### B. Simulator API

- [ ] `POST /student/simulator` for scenario evaluation.
- [ ] Support scenario types: skip, attend, reach-target, custom.
- [ ] Optionally scope by subject or overall.
- [ ] Validate target thresholds within allowed ranges.
- [ ] Do not persist simulations unless a "save scenario" feature is added.
- [ ] Rate-limit and keep responses fast.

### C. Simulator UI

- [ ] Build a simulator panel with scenario presets from the brief.
- [ ] Add controls for number of classes, subject, and target percentage.
- [ ] Show current vs projected attendance with a clear visual difference.
- [ ] Show a plain-language verdict: safe, risky, or below threshold.
- [ ] Explain assumptions (scheduled classes, holidays, policy).
- [ ] Handle impossible/edge scenarios gracefully.
- [ ] Make it keyboard-accessible and mobile-friendly.

### D. Contribution calendar

- [ ] Define the daily status mapping: present, absent, late, no classes, mixed-day policy.
- [ ] Exclude weekends and holidays; use Mon–Fri working days and label non-class days correctly.
- [ ] Build `GET /student/attendance/calendar?from=&to=` with daily aggregates.
- [ ] Build a GitHub-style calendar grid with month navigation and a legend.
- [ ] Add tooltips/details for each day: subjects, statuses, counts.
- [ ] Handle partial days and multiple sessions per day with an agreed rule.
- [ ] Ensure color is not the only signal (icons/labels/patterns for accessibility).
- [ ] Add responsive layout for small screens.
- [ ] Optimize rendering for a full academic year.

### E. QA and docs

- [ ] Unit-test day-status aggregation, IST boundaries, and holiday handling.
- [ ] API tests for date ranges, authorization, and invalid inputs.
- [ ] Frontend tests for simulator scenarios and calendar rendering.
- [ ] Playwright test: run a simulation and navigate calendar months.
- [ ] Verify color contrast and screen-reader labels.
- [ ] Document projection assumptions and calendar semantics.

---

## Acceptance criteria

- [ ] "What if I miss the next 3 classes?" returns current, projected, and a clear verdict.
- [ ] "How many classes must I attend to reach 85%?" returns the correct minimum.
- [ ] "Can I skip tomorrow's lecture without falling below 75%?" respects the actual schedule.
- [ ] Simulations never alter real attendance data.
- [ ] Calendar colors match the brief, and no-class days are distinguishable.
- [ ] Calendar and simulator respect the institution's Asia/Kolkata (IST) calendar and configured holidays.

## Out of scope

- Persisting saved scenarios or sharing them.
- Predictive ML risk scoring (Phase 12 covers at-risk lists).
- Teacher/parent versions of the simulator.

## Risks / decisions

- Future class schedules must exist for projections to be meaningful; define behavior when the timetable is incomplete.
- Mixed present/absent days need a deterministic calendar rule (recommend: absent/late takes precedence, with detail in tooltip).
- Target thresholds below 75% may be disallowed.
- Calendar math uses Asia/Kolkata (IST), the Mon–Fri working week, and configured holidays; weekends and holidays are "no classes".
