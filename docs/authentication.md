# Authentication and role permissions

## Local setup

Start PostgreSQL and the development mail catcher:

```sh
docker compose up -d postgres mailpit
```

Open Mailpit at `http://localhost:8025`. The backend sends reset messages to SMTP at `127.0.0.1:1025` by default. Configure the SMTP variables and a strong `ACCESS_TOKEN_SECRET` in `backend/.env` for any shared or deployed environment. Production requires a non-local SMTP host and secure refresh cookies.

After migrations are applied, create the first admin once:

```sh
BOOTSTRAP_ADMIN_EMAIL=admin@example.edu BOOTSTRAP_ADMIN_PASSWORD='StrongPass1234' pnpm --filter @attendly/backend db:bootstrap-admin
```

The command refuses to run if an admin already exists. It creates an active, verified admin account and seeds the initial permission catalog. Do not keep bootstrap credentials in `.env` after provisioning.

Passwords must be 12–128 characters and include an uppercase letter, lowercase letter, and number. Passwords use Argon2id. Password reset tokens and refresh tokens are stored only as SHA-256 hashes.

## API

All paths are under `/api/v1/auth`:

| Method and path | Purpose |
|---|---|
| `POST /login` | Email/password login; returns a short-lived bearer access token and sets the refresh cookie. |
| `POST /refresh` | Rotates the refresh token and returns a new access token. |
| `POST /logout` | Revokes the current refresh session. |
| `POST /logout-all` | Revokes all refresh sessions for the bearer-token user. |
| `GET /me` | Returns the safe user profile and role permission keys. |
| `POST /forgot-password` | Sends a single-use reset link; response does not disclose account existence. |
| `POST /reset-password` | Consumes a reset token, changes the password, and revokes sessions. |
| `POST /change-password` | Changes the authenticated user's password and revokes refresh sessions. |

Login has an IP rate limit of 10 requests per 15 minutes. Active accounts are temporarily locked after five consecutive failed passwords; the delay grows exponentially and caps at one hour. Password reset requests have a limit of five per hour. Login attempts and authentication audit events record IP and user agent, never passwords or raw tokens.

The refresh cookie is `HttpOnly`, scoped to `/api/v1/auth`, and configured with `SameSite` and `Secure` flags from environment settings. Access tokens are short-lived HS256 JWTs and clients should keep them in memory. Credentialed CORS is restricted to configured frontend origins. The `SameSite=Lax` cookie policy is the baseline CSRF mitigation for the current same-site web deployment; use `SameSite=None; Secure` only with a deliberate CSRF token/origin-check design if frontend and API become cross-site.

## Initial role permission keys

| Role | Permission keys |
|---|---|
| Admin | `institution.manage`, `users.manage`, `academics.manage`, `attendance.manage`, `biometrics.manage`, `security.manage`, `reports.read` |
| Teacher | `attendance.sessions.manage`, `attendance.corrections.manage`, `notes.manage`, `reports.read.assigned` |
| Student | `profile.read.own`, `attendance.read.own`, `disputes.manage.own`, `content.read.enrolled` |
| Parent | `attendance.read.linked_children`, `notifications.read.linked_children` |

Permission keys describe operation categories. Route authorization and resource ownership checks are implemented in the authorization task; a permission key alone does not grant access to another user's or class's records.
