-- Guild member roster: canonical 30-slot name list per guild
-- Decoupled from periods — changes here don't affect existing period entries

CREATE TABLE guild_members (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id   uuid NOT NULL REFERENCES guilds(id) ON DELETE CASCADE,
  position   int  NOT NULL CHECK (position BETWEEN 1 AND 30),
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (guild_id, position)
);

ALTER TABLE guild_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated_manage_guild_members"
  ON guild_members FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');
