# ADR-005: Live monitoring transport

- Status: Provisional; validate in Phase 7
- Date: 2026-12-12

## Decision

Prefer Server-Sent Events (SSE) for teacher live attendance updates, with REST for commands and recovery snapshots.

## Context

The expected live-monitoring flow is server-to-browser updates. SSE is simpler to operate than a bidirectional socket protocol and supports reconnect semantics.

## Consequences

This is a default, not a final commitment. Phase 7 should validate concurrent-session scale, proxy timeouts, reconnect behavior, and hosting support. Choose Socket.IO if measured requirements need bidirectional low-latency messaging or SSE infrastructure proves unsuitable.
