-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Guilds (seeded with 2 rows)
CREATE TABLE guilds (
  id           uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  name         text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

INSERT INTO guilds (name) VALUES ('Photograph'), ('Nescafe');

-- Periods
CREATE TABLE periods (
  id             uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  guild_id       uuid NOT NULL REFERENCES guilds(id),
  week_number    integer NOT NULL,
  period_number  integer NOT NULL CHECK (period_number IN (1, 2)),
  schedule_label text NOT NULL,
  wc_remainder   integer,
  is_archived    boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, week_number, period_number)
);

-- Participants (free-text name per period, no master list)
CREATE TABLE participants (
  id         uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  period_id  uuid NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Account entries (daily input per account)
CREATE TABLE account_entries (
  id           uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  period_id    uuid NOT NULL REFERENCES periods(id) ON DELETE CASCADE,
  account_name text NOT NULL,
  day_number   integer NOT NULL CHECK (day_number BETWEEN 1 AND 4),
  wc_value     integer NOT NULL DEFAULT 0 CHECK (wc_value >= 0),
  has_wing     boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (period_id, account_name, day_number)
);

-- WC Claims (auto-created on archive, one per participant per period)
CREATE TABLE wc_claims (
  id             uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  participant_id uuid NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  period_id      uuid NOT NULL REFERENCES periods(id),
  wc_amount      integer NOT NULL,
  is_claimed     boolean NOT NULL DEFAULT false,
  claimed_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (participant_id, period_id)
);

-- Indexes for common queries
CREATE INDEX idx_periods_guild_id ON periods(guild_id);
CREATE INDEX idx_periods_is_archived ON periods(is_archived);
CREATE INDEX idx_participants_period_id ON participants(period_id);
CREATE INDEX idx_account_entries_period_id ON account_entries(period_id);
CREATE INDEX idx_wc_claims_participant_id ON wc_claims(participant_id);
CREATE INDEX idx_wc_claims_period_id ON wc_claims(period_id);
CREATE INDEX idx_wc_claims_is_claimed ON wc_claims(is_claimed);

-- Enable Row Level Security (admin-only: all operations require authenticated user)
ALTER TABLE guilds          ENABLE ROW LEVEL SECURITY;
ALTER TABLE periods         ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants    ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE wc_claims       ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admin" ON guilds          FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin" ON periods         FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin" ON participants    FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin" ON account_entries FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "admin" ON wc_claims       FOR ALL USING (auth.uid() IS NOT NULL);
