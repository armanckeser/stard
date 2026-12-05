-- A repo's star history and past year of activity (worker/src/repo-health.ts), for its /repo page.
-- `name` is owner/repo in lower case; `read_at` is when GitHub gave them, in epoch ms.
CREATE TABLE repo_health (
  name TEXT PRIMARY KEY,
  health TEXT NOT NULL,
  read_at INTEGER NOT NULL
);
