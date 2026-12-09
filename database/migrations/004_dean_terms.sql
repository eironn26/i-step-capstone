-- ============================================================
-- 004_dean_terms.sql
-- Academic year / semester management (Dean) + index for the academic audit trail.
-- Safe to run more than once. Run in Supabase SQL Editor (production) and pgAdmin (local istep_db)
-- BEFORE deploying the new backend. Requires 003_audit_actor_role.sql to have been run.
-- ============================================================
CREATE TABLE IF NOT EXISTS academic_terms (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(120) NOT NULL,
  school_year VARCHAR(20)  NOT NULL,
  semester    VARCHAR(20)  NOT NULL,
  start_date  DATE NOT NULL,
  end_date    DATE NOT NULL,
  is_current  BOOLEAN NOT NULL DEFAULT FALSE,
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT academic_terms_dates_chk CHECK (end_date >= start_date)
);

-- only one term can be "current"
CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_terms_current ON academic_terms (is_current) WHERE is_current;

CREATE INDEX IF NOT EXISTS idx_dev_audit_role_created ON developer_audit_logs (actor_role, created_at DESC);
