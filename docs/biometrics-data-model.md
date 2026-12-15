# Biometric enrollment data model

Phase 4 adds consent, face profile, encrypted template, attempt, and audit records. The Prisma schema is in `backend/prisma/schema.prisma`; the additive migration is `backend/prisma/migrations/20261214210000_phase4_biometric_data_model/`.

## Records and lifecycle

- `ConsentRecord` stores the consent text version, student, person consenting, guardian link/name/relationship where applicable, consent time, operator, request IP/user-agent, and withdrawal time/reason. It records a consent grant; withdrawn grants stay as consent history while the student account exists.
- `FaceProfile` is the single lifecycle record per student. It tracks status, current template version, aggregate quality score/policy version, and enrollment/revocation metadata.
- `FaceTemplate` stores only the encrypted payload and its non-secret format/model and encryption metadata. Each profile can have versioned templates, but PostgreSQL permits at most one `ACTIVE` template for a profile.
- `EnrollmentAttempt` records the operator, outcome, a bounded failure code, timestamps, request metadata, and quality-policy version. It has no image, video, landmark, embedding, or arbitrary diagnostic field.
- `BiometricAuditEvent` records enrollment, template access, re-enrollment, deletion, and consent withdrawal events with actor/entity references, time, request metadata, and a bounded reason code. It has no biometric payload field. A database trigger rejects updates and deletes.

Deleting a student profile cascades to consent, face profile, templates, and attempts so biometric payloads cannot be orphaned. Audit entity and actor identifiers are stored without foreign keys so audit rows remain append-only and survive student or operator account deletion.

## Access rules

- `biometrics.enrollment.manage` is granted to admins only. It authorizes future enrollment operations and status metadata; it does not grant template decryption.
- No human application role receives template payload read/decrypt permission. A future matching service must use a separate service identity and KMS/HSM grant, and every decrypt must create a `TEMPLATE_ACCESSED` audit event.
- Keep payloads out of API responses, logs, traces, and diagnostics. Enrollment attempts accept only enumerated safe failure codes, never arbitrary biometric diagnostics.

## Constraints

- One `FaceProfile` row per student.
- One `FaceTemplate` version per profile; at most one active template per profile (PostgreSQL partial unique index).
- Quality scores, when present, are between 0 and 1. Template version, format version, and dimensions must be positive.
- Attempt outcomes and failure codes must agree: failed attempts require a safe reason; successful attempts have none.
- Consent withdrawal time cannot precede consent time.

## Enrollment API and retention

- `POST /api/v1/students/:id/face-enrollment` accepts a consent record and a normalized 256-value Float32 template only. It requires an admin bearer token with `biometrics.enrollment.manage` and an `Idempotency-Key`. It returns status and template version only.
- `DELETE /api/v1/students/:id/face-enrollment/consent` withdraws consent, revokes the profile, audits deletion, and deletes templates. It does not return biometric data.
- Enrollment checks active student/account status, date of birth, the versioned consent text, and a verified linked guardian for students under 18. Missing birth date fails closed. The age boundary is currently a conservative software default and needs institutional approval.
- A development-only envelope encryptor uses AES-256-GCM with a fresh data key per template and an environment-injected development KEK. Enrollment defaults off. Production enrollment is rejected until a deployment-managed KMS/HSM provider replaces this development key wrapper; do not enable production with `BIOMETRIC_DEV_KEK_BASE64`.
- No application route can decrypt templates. Decryption and `TEMPLATE_ACCESSED` auditing belong to the future matching service.
- `pnpm --filter @attendly/backend biometrics:retention` runs the retention worker. Deployment must schedule it at the institution-approved interval. It revokes profiles and deletes templates for withdrawn, transferred, graduated, or deactivated students.
- Successful re-enrollment revokes the prior active template and creates the next version in one transaction. The idempotency key is stored as a one-way hash scoped to the operator.

The development route is not a production enrollment system: model evaluation, approved quality gates, institutional consent approval, and KMS/HSM integration are still required. The current UI does not submit templates.
