# ADR-003: Tailwind and accessible components

- Status: Accepted
- Date: 2026-12-11

## Decision

Use Tailwind CSS for styling and accessible headless primitives where interaction complexity warrants them. Keep simple controls native and add shared project components as patterns emerge.

## Context

The application is mobile-first for students and parents, and consistent keyboard and screen-reader behavior is required.

## Consequences

Phase 1 configures Tailwind and shared design tokens. A specific component vendor is not required; avoid coupling the application to a large component framework prematurely.
