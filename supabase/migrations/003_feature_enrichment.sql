-- Phase 7: Feature Enrichment
-- Adds notes fields to guilds and periods, plus query-optimization indexes

ALTER TABLE guilds  ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE periods ADD COLUMN IF NOT EXISTS notes TEXT;

-- Index for cross-period name lookups used by claimAllByName
CREATE INDEX IF NOT EXISTS idx_participants_name ON participants(name);

-- Index for copy-previous-period and consistency queries
CREATE INDEX IF NOT EXISTS idx_periods_guild_archived
  ON periods(guild_id, is_archived, created_at DESC);
