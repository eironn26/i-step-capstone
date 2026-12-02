-- Force users to choose a new password after an admin/developer reset.
-- Safe to run more than once.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
