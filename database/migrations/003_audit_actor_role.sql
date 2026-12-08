-- ============================================================
-- 003_audit_actor_role.sql
-- Lets the audit log (developer_audit_logs) also record ADMIN actions.
-- Existing rows are all developer actions, so the default is 'developer'.
-- Safe to run more than once. Run in Supabase SQL Editor (production)
-- and in pgAdmin (local istep_db) BEFORE deploying the new backend.
-- ============================================================

ALTER TABLE developer_audit_logs
  ADD COLUMN IF NOT EXISTS actor_role VARCHAR(20) NOT NULL DEFAULT 'developer';