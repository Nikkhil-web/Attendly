# ADR-001: PostgreSQL and Prisma

- Status: Accepted
- Date: 2026-12-11

## Decision

Use PostgreSQL as the relational database and Prisma for schema management, migrations, and typed access.

## Context

Attendly has relational academic structures, attendance records, guardian links, and audit requirements. Referential integrity and repeatable migrations matter from the first feature phase.

## Consequences

Local development uses Docker Compose. Schema changes are committed as Prisma migrations and deployed with `prisma migrate deploy`. Product models are added by their owning phase; Phase 1 intentionally has no domain tables.
