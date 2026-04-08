-- Global participant registry
-- Admins create names here first; Input page uses these as the authoritative source
-- preventing typos and duplicate name variants.

CREATE TABLE IF NOT EXISTS registered_participants (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT registered_participants_name_unique UNIQUE (name)
);

CREATE INDEX IF NOT EXISTS registered_participants_name_idx
  ON registered_participants (name);
