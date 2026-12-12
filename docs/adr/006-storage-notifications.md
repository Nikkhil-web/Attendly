# ADR-006: File storage and notification providers

- Status: Provisional; provider selection deferred to Phases 11, 13, and 15
- Date: 2026-12-12

## Decision

Use an S3-compatible object-storage interface with short-lived signed URLs for user files. Deliver notifications through an outbox and provider adapters; the MVP channels are in-app and email.

## Context

Lecture notes and dispute evidence need durable storage, while notification delivery must be retryable and replaceable without coupling domain code to a provider.

## Consequences

No cloud vendor, email provider, or retention period is selected. Keep credentials and provider configuration external. Evaluate residency, encryption, access controls, cost, deliverability, and deletion needs before selecting providers in their owning phases.
