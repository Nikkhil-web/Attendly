# Phase 2 — Authentication, Sessions & Role-Based Access Control

**Goal:** Secure login for Admin, Teacher, Student, and Parent, with server-enforced roles, permissions, and login auditing.

**Depends on:** Phase 1
**Unlocks:** Phase 3 and all role-specific areas
**Milestone:** M1

---

## Deliverables

- User, role, permission, session/refresh-token, and login-attempt models.
- Login, logout, refresh, and current-user APIs.
- Authentication and authorization middleware.
- Frontend auth flow, protected routes, and role-based navigation.
- Login audit trail and baseline brute-force protection.

---

## Tasks

### A. Data model and policy

- [ ] Define `User` (id, unique admin-provisioned email, password hash, role, status, last login, timestamps).
- [ ] Make email the login identifier for all four roles; student ID is a separate institutional identifier.
- [ ] Enforce case-insensitive unique emails and a verification flow before first login if required.
- [ ] Define role enum: `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`.
- [ ] Define permission catalog and role-to-permission mapping.
- [ ] Define `RefreshSession` (hashed token, user, expiry, revoke reason, user agent, IP).
- [ ] Define `PasswordResetToken` and `LoginAttempt` models.
- [ ] Permission matrix:
  - Admin: all institution, academic, attendance, biometric, and security operations.
  - Teacher: assigned classes/subjects only; sessions, corrections, notes, reports.
  - Student: own profile, attendance, disputes, and enrolled-class content only.
  - Parent: linked children's attendance and notifications only.
- [ ] Decide account statuses: invited, active, suspended, deactivated.

### B. Backend authentication

- [ ] Implement Argon2 password hashing and verification helpers.
- [ ] Seed the first admin account through an explicit, documented bootstrap command.
- [ ] Implement `POST /auth/login` with generic failure messages and account-status checks.
- [ ] Implement rotating refresh tokens in an `httpOnly`, `secure`, `sameSite` cookie.
- [ ] Implement `POST /auth/refresh` with token rotation and reuse detection.
- [ ] Implement `POST /auth/logout` (current session) and logout-all.
- [ ] Implement `GET /auth/me` returning user, role, and permissions.
- [ ] Implement forgot-password and reset-password flows (token hashing, single use, expiry).
- [ ] Add rate limiting and temporary lockout after repeated failed logins.
- [ ] Record login success/failure, lockout, and password reset events in the audit log.
- [ ] Add password policy validation and a change-password endpoint.

### C. Authorization

- [ ] Add `authenticate` middleware that validates access tokens and loads a safe user context.
- [ ] Add `authorize(...roles)` and `requirePermission(...)` middleware.
- [ ] Add ownership/scope helpers for teacher-class and parent-child checks.
- [ ] Ensure all error responses avoid leaking whether an account exists.
- [ ] Add tests proving cross-role and cross-owner access is denied.

### D. Frontend authentication

- [ ] Build auth context/provider with bootstrap, login, logout, and refresh handling.
- [ ] Build a responsive login page with validation and accessible error messaging.
- [ ] Implement protected routes and role-based redirects after login.
- [ ] Build placeholder dashboards for Admin, Teacher, Student, and Parent.
- [ ] Add automatic access-token refresh and graceful session-expiry handling.
- [ ] Add "forgot password" and "reset password" screens.
- [ ] Add a change-password screen and account menu.
- [ ] Ensure navigation hides links the role cannot access (defense in depth, not the only control).

### E. Security and QA

- [ ] Verify cookie flags, CORS, CSRF strategy, and token storage.
- [ ] Add tests: login success/failure, lockout, refresh rotation, reuse detection, logout, role denial.
- [ ] Add frontend tests for auth guard and role redirects.
- [ ] Add a Playwright login/logout smoke test.
- [ ] Document auth flows and the permission matrix.

---

## Acceptance criteria

- [ ] Each role can log in and lands on its own dashboard.
- [ ] A logged-out user cannot reach protected pages or APIs.
- [ ] A student cannot call teacher/admin APIs, and a parent cannot read another family's data.
- [ ] Refresh-token reuse invalidates the session family.
- [ ] Failed and successful logins are auditable with IP and user agent.
- [ ] Passwords are never logged or returned.

## Out of scope

- MFA, SSO, OAuth providers (note as future work).
- Student/teacher/parent profile creation (Phase 3) — only auth accounts exist here.
- Biometrics and attendance.

## Risks / decisions

- Email-only login relies on admin-provisioned student emails. Ensure the provisioning process creates a unique, deliverable mailbox or alias for password resets and notifications.
- Parent accounts are admin-created, one parent can link multiple children, and multiple guardians can link the same child.
- Email delivery for password resets and invitations may block this phase; use a dev mail catcher initially.
