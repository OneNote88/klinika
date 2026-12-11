ALTER TABLE users ADD COLUMN IF NOT EXISTS block_reason text;

ALTER TABLE staff ALTER COLUMN department_id DROP NOT NULL;

ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS outcome text NOT NULL DEFAULT 'allowed';

DO $$
BEGIN
  ALTER TABLE audit_log
    ADD CONSTRAINT audit_outcome_chk CHECK (outcome IN ('allowed', 'denied'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
