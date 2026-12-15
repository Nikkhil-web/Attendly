# Attendly Demo Roadmap

> **Purpose:** finish a clear, end-to-end college project demo quickly. This plan targets a local/staging demonstration, not production deployment.

## What already works

- React frontend, Express/TypeScript API, PostgreSQL, and Prisma are in place.
- Login, role-based navigation, admin user management, and academic setup are implemented.
- The admin face capture screen provides local camera guidance. Biometric schema and a development-only enrollment API exist, but the UI does not submit templates yet.

## Demo plan

| Phase | Outcome | Status |
|---|---|---|
| 1. Core setup | Sign in as admin, teacher, student, or parent; prepare demo users and classes | Mostly implemented |
| 2. Sessions and QR | Teacher starts a class session; students scan its changing QR | To build |
| 3. Face-assisted attendance | Student completes a simple camera challenge and sees attendance recorded | Capture prototype exists; end-to-end flow remains |
| 4. Dashboards and class tools | Show attendance, teacher monitoring, corrections, disputes, and basic insights | To build |
| 5. Parent view and demo finish | Show linked-child summary, sample notifications, and a polished walkthrough | To build |

The five phases retain the full scope of the former 15 phases:

| New phase | Includes former phases | Feature groups |
|---|---:|---|
| 1. Core setup | 1–3 | App foundation, login/roles, academic setup, users and family links |
| 2. Sessions and QR | 5 | Session lifecycle, QR policy/code, scanning, and attendance records |
| 3. Face-assisted attendance | 4, 6 | Enrollment, camera challenge, verification/demo matching, retries and fallback |
| 4. Dashboards and class tools | 7–12 | Live teacher view, corrections/audit, student content, simulator/calendar, disputes/achievements, teacher reports |
| 5. Parent view and demo finish | 13–15 | Parent summaries/notifications, admin analytics/policy/audit, QA and demo handover |

## Feature coverage

Every brief feature remains in scope:

| Brief feature | New phase |
|---|---:|
| User creation, roles, academic setup, face enrollment | 1 and 3 |
| QR scan and face challenge | 2 and 3 |
| Attendance what-if simulator | 4 |
| Attendance contribution calendar | 4 |
| Attendance disputes and review | 4 |
| Student achievements and streaks | 4 |
| Teacher live monitoring | 2 and 4 |
| Teacher analytics and reports | 4 |
| Manual corrections and audit trail | 4 |
| Parent attendance monitoring | 5 |
| Parent notifications | 5 |
| Institution analytics | 5 |
| QR/session management and policy | 2 and 5 |
| Audit and security activity views | 1 and 5 |

The grouped phases also retain setup, announcements/lecture notes, demo data, test walkthroughs, and handover work from the original plan. Individual high-effort implementation details are grouped into short demo-sized tasks; they have not been dropped from the feature scope.

## Demo-first choices

- Use one sample college, a small seeded class, and demo accounts for each role.
- Use the existing PostgreSQL database and local API; avoid adding cloud services or vendor integrations.
- Keep QR/session rules simple and configured in the app for the demo.
- Use the browser camera prototype for the face step. If a matching or liveness feature is simulated, label it as a demo simulation in the UI and presentation.
- Use a development notification view or mail catcher instead of setting up real email/SMS delivery.
- Keep the feature set broad, but implement small demo versions: simple tables/charts, local evidence files, in-app notifications, basic filters, and one sample workflow per feature.
- Skip production launch work, institutional sign-off, managed KMS setup, external security audits, and load testing for the college demo. Keep those clearly out of demo scope.
- Do not describe a simulated or prototype check as production biometric verification.

## Definition of done

The demo is ready when a presenter can sign in with the sample accounts, run one class attendance session from QR scan through confirmation, show the result to a teacher and student, and walk through the remaining role screens using realistic sample data. Manual fallbacks should be visible when a camera or network feature is unavailable.

See the five short checklists in [`phases/`](./phases/).
