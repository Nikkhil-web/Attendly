# ADR-002: Authentication and session tokens

- Status: Accepted
- Date: 2026-12-11

## Decision

Use email and password for all four fixed roles. Hash passwords with Argon2. Issue short-lived JWT access tokens and rotate refresh tokens stored in an `httpOnly`, `secure` in production, `sameSite` cookie. Student ID is an institutional identifier, not a login credential.

## Context

Every role needs a consistent login while sessions need revocation and rotation. Student email addresses are uniquely provisioned by administrators.

## Consequences

Authentication, token lifecycle, permissions, and login audit events are Phase 2 work. This ADR does not authorize implementing auth in the foundation phase.
