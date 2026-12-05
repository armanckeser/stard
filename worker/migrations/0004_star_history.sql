-- A repo's stargazer history for the Wrapped deck (worker/src/wrapped-history.ts), shared by everyone's Wrapped.
-- `name` is owner/repo in lower case; `history` is { weeks, total, from } as JSON; `read_at` is when GitHub gave it, in epoch ms.
CREATE TABLE star_history (
  name TEXT PRIMARY KEY,
  history TEXT NOT NULL,
  read_at INTEGER NOT NULL
);
