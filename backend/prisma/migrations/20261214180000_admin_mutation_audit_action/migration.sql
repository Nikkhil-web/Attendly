-- Extend the audit action enum without modifying the previously applied Phase 2 migration.
ALTER TYPE "AuthAuditAction" ADD VALUE 'ADMIN_MUTATION';
