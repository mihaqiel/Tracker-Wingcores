CREATE TABLE IF NOT EXISTS account_notes (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  period_id UUID NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (period_id, account_name)
);
CREATE INDEX IF NOT EXISTS idx_account_notes_period ON account_notes(period_id);
