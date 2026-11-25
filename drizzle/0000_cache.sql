CREATE TABLE archives (
  user_id TEXT PRIMARY KEY NOT NULL,
  payload TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE artist_cache (
  user_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  record TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, provider_id)
);
--> statement-breakpoint
CREATE TABLE artist_alias (
  user_id TEXT NOT NULL,
  alias TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  PRIMARY KEY (user_id, alias)
);
