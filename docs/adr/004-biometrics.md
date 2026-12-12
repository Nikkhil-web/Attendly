# ADR-004: Biometric capture and retention

- Status: Provisional; SDK and model require a Phase 4 prototype
- Date: 2026-12-12

## Decision

Use administrator-assisted browser enrollment with on-device landmark and liveness checks. Send capture data over TLS to a server-side matching service; store only encrypted biometric templates, never source face images. Obtain guardian consent for minors and delete templates on consent withdrawal or graduation.

## Context

Mobile browsers must support enrollment without native apps. Biometric data is sensitive, and both liveness and retention need an explicit privacy boundary.

## Consequences

The SDK, model, matching threshold, key-management service, and deletion verification process remain open. Phase 4 must compare browser compatibility, accuracy, accessibility, licensing, and privacy before selecting an implementation. Do not ship capture or matching code before that review.
