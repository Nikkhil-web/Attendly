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

- [x] Define `User` (id, unique admin-provisioned email, password hash, role, status, last login, timestamps).
- [x] Make email the login identifier for all four roles; student ID is a separate institutional identifier.
- [x] Enforce case-insensitive unique emails and a verification flow before first login if required.
- [x] Define role enum: `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`.
- [x] Define permission catalog and role-to-permission mapping.
- [x] Define `RefreshSession` (hashed token, user, expiry, revoke reason, user agent, IP).
- [x] Define `PasswordResetToken` and `LoginAttempt` models.
- [x] Permission matrix:
  - Admin: all institution, academic, attendance, biometric, and security operations.
  - Teacher: assigned classes/subjects only; sessions, corrections, notes, reports.
  - Student: own profile, attendance, disputes, and enrolled-class content only.
  - Parent: linked children's attendance and notifications only.
- [x] Decide account statuses: invited, active, suspended, deactivated.

#### Decisions

- Emails are stored as entered for display and as a trimmed, lowercase `emailNormalized` value for lookup and uniqueness. All account creation and email changes must derive the normalized value; the database unique constraint prevents duplicates after normalization.
- New accounts start `INVITED`; only `ACTIVE` accounts with a verified email may authenticate. Since emails are institution-provisioned, the admin provisioning flow is responsible for confirming the address and activating/verifying it; no separate self-registration verification link is used.
- Permissions use stable string keys in `Permission`, with `RolePermission` mappings. Resource ownership (assigned class, own profile, linked child) remains an additional runtime scope check, not a role permission.
- Login attempts retain the normalized identifier, outcome, timestamp, IP, user agent, and non-sensitive failure code. Passwords and raw refresh/reset tokens are never stored.
- Role permission scope: Admin has all institution operations; Teacher has assigned class/subject operations; Student has own profile, attendance, disputes, and enrolled-class content; Parent has linked-child attendance and notification reads. The catalog is populated by the auth seed/bootstrap work in Task B.

### B. Backend authentication

- [x] Implement Argon2 password hashing and verification helpers.
- [x] Seed the first admin account through an explicit, documented bootstrap command.
- [x] Implement `POST /auth/login` with generic failure messages and account-status checks.
- [x] Implement rotating refresh tokens in an `httpOnly`, `secure`, `sameSite` cookie.
- [x] Implement `POST /auth/refresh` with token rotation and reuse detection.
- [x] Implement `POST /auth/logout` (current session) and logout-all.
- [x] Implement `GET /auth/me` returning user, role, and permissions.
- [x] Implement forgot-password and reset-password flows (token hashing, single use, expiry).
- [x] Add rate limiting and temporary lockout after repeated failed logins.
- [x] Record login success/failure, lockout, and password reset events in the audit log.
- [x] Add password policy validation and a change-password endpoint.

#### Task B decisions

- Access tokens are signed HS256 JWTs held by clients in memory; refresh tokens are random opaque values stored as SHA-256 hashes and rotated on every refresh. Reuse revokes all active sessions in the token family.
- Password policy is 12–128 characters with lowercase, uppercase, and numeric characters. Argon2id is used for password hashes.
- Login is limited to 10 requests per IP per 15 minutes; five consecutive failures cause exponential account lockout up to one hour. Password reset requests are limited to five per hour.
- Development password-reset email uses the local Mailpit service (`http://localhost:8025`). Production must set SMTP and a strong access-token secret; production refresh cookies require `Secure`.
- `SameSite=Lax` is the default CSRF mitigation for same-site deployment. Cross-site cookie deployments require a deliberate CSRF token/origin-check design before changing to `SameSite=None`.

### C. Authorization

- [x] Add `authenticate` middleware that validates access tokens and loads a safe user context.
- [x] Add `authorize(...roles)` and `requirePermission(...)` middleware.
- [x] Add ownership/scope helpers for teacher-class and parent-child checks.
- [x] Ensure all error responses avoid leaking whether an account exists.
- [x] Add tests proving cross-role and cross-owner access is denied.

#### Task C decisions

- The bearer token's user and session IDs are verified against the database on every protected request. The account must remain active and verified, and the refresh session must still be active; logging out or rotating the session invalidates its access token immediately.
- Middleware attaches only user ID, email, role, status, session ID, and permission keys. It never places password hashes or token material in the request context.
- Teacher-class and parent-child middleware take an ownership lookup callback. The academic assignment and guardian-link tables arrive in Phase 3, so feature routes provide those queries when those models exist. Admin bypasses these ownership callbacks; role and permission checks remain explicit.
- Malformed JSON bodies return a generic `400 INVALID_JSON` response instead of an internal server error.

### D. Frontend authentication

- [x] Build auth context/provider with bootstrap, login, logout, and refresh handling.
- [x] Build a responsive login page with validation and accessible error messaging.
- [x] Implement protected routes and role-based redirects after login.
- [x] Build placeholder dashboards for Admin, Teacher, Student, and Parent.
- [x] Add automatic access-token refresh and graceful session-expiry handling.
- [x] Add "forgot password" and "reset password" screens.
- [x] Add a change-password screen and account menu.
- [x] Ensure navigation hides links the role cannot access (defense in depth, not the only control).

#### Task D decisions

- The access token stays in JavaScript memory; the browser stores only the `httpOnly` refresh cookie. On app startup the provider calls `/auth/refresh` and `/auth/me` to restore the user and permission list.
- API requests include credentials and the in-memory bearer token. A 401 from a protected request triggers one shared refresh request and one retry; refresh failure clears the client session and protected routes return to sign-in.
- Role dashboards and navigation are protected by the client role from `/auth/me`. These checks improve the user experience and do not replace server authorization.
- Frontend password validation mirrors the backend's 12–128 character uppercase/lowercase/number rule. Forgot-password success copy remains generic to avoid account discovery.

### E. Security and QA

- [x] Verify cookie flags, CORS, CSRF strategy, and token storage.
- [x] Add tests: login success/failure, lockout, refresh rotation, reuse detection, logout, role denial.
- [x] Add frontend tests for auth guard and role redirects.
- [x] Add a Playwright login/logout smoke test.
- [x] Document auth flows and the permission matrix.

#### Task E decisions

- Browser requests to cookie-authenticated login, refresh, logout, logout-all, and password-change routes reject a supplied `Origin` outside configured frontend origins. `SameSite=Lax` remains the default, and `SameSite=None` cannot be used without `Secure`.
- Pino request/response serializers redact `Authorization`, `Cookie`, and `Set-Cookie` headers; request bodies are not logged.
- Backend auth integration tests use only the explicit `attendly_test` database. `pnpm --filter @attendly/backend test` resets that database before running tests.
- Playwright uses installed Microsoft Edge on Windows when available and its managed Chromium elsewhere. Browser auth responses are mocked so smoke tests do not require seeded accounts or a running backend.

---

## Acceptance criteria

- [x] Each role can log in and lands on its own dashboard.
- [x] A logged-out user cannot reach protected pages or APIs.
- [x] A student cannot call teacher/admin APIs, and a parent cannot read another family's data.
- [x] Refresh-token reuse invalidates the session family.
- [x] Failed and successful logins are auditable with IP and user agent.
- [x] Passwords are never logged or returned.

## Out of scope

- MFA, SSO, OAuth providers (note as future work).
- Student/teacher/parent profile creation (Phase 3) — only auth accounts exist here.
- Biometrics and attendance.

## Risks / decisions

- Email-only login relies on admin-provisioned student emails. Ensure the provisioning process creates a unique, deliverable mailbox or alias for password resets and notifications.
- Parent accounts are admin-created, one parent can link multiple children, and multiple guardians can link the same child.
- Email delivery for password resets and invitations may block this phase; use a dev mail catcher initially.
