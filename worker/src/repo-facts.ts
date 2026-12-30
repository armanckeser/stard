// Repo facts as GitHub last told them, kept for every player. GitHub gives the Worker's
// one token 5,000 points an hour, and each query for a pool's repo facts costs a point.
// Popular repos sit in thousands of pools, so keeping their facts for a week lets most
// players' pools cost only the read of their own profile. The edge cache can't do this:
// it keeps a whole pool, per account and per data center.

import type { FactsNode, RepoHealth } from "../../server/repo-health.ts";
import type { FactsStore } from "./battle.ts";
import type { HealthStore } from "./repo-health.ts";

/** Keeps one repo's facts: its name in lower case, its facts as JSON, and when GitHub gave them. */
export const KEEP_FACTS = "INSERT INTO repo_facts (name, facts, read_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET facts = excluded.facts, read_at = excluded.read_at";

export function d1FactsStore(db: D1Database): FactsStore {
  return {
    read: async (names) => {
      if (names.length === 0) return [];
      const marks = names.map(() => "?").join(", ");
      const { results } = await db
        .prepare(`SELECT facts, read_at FROM repo_facts WHERE name IN (${marks})`)
        .bind(...names.map((name) => name.toLowerCase()))
        .all<{ facts: string; read_at: number }>();
      return results.map((row) => ({ node: JSON.parse(row.facts) as FactsNode, readAt: row.read_at }));
    },
    keep: async (nodes, readAt) => {
      const write = db.prepare(KEEP_FACTS);
      await db.batch(nodes.map((node) => write.bind(node.nameWithOwner.toLowerCase(), JSON.stringify(node), readAt)));
    },
  };
}

/** Repo health, a row per repo (repo_health); worker/src/repo-health.ts says how long it holds. */
export function d1HealthStore(db: D1Database): HealthStore {
  return {
    read: async (names) => {
      if (names.length === 0) return [];
      const { results } = await db
        .prepare(`SELECT name, health, read_at FROM repo_health WHERE name IN (${names.map(() => "?").join(", ")})`)
        .bind(...names.map((name) => name.toLowerCase()))
        .all<{ name: string; health: string; read_at: number }>();
      return results.map((row) => ({ name: row.name, health: JSON.parse(row.health) as RepoHealth, readAt: row.read_at }));
    },
    keep: async (name, health, readAt) => {
      await db
        .prepare("INSERT INTO repo_health (name, health, read_at) VALUES (?, ?, ?) ON CONFLICT (name) DO UPDATE SET health = excluded.health, read_at = excluded.read_at")
        .bind(name.toLowerCase(), JSON.stringify(health), readAt)
        .run();
    },
  };
}
