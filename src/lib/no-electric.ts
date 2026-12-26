// Stands in for @tanstack/electric-db-collection in demo and npx builds (see vite.config.ts),
// so they don't ship the client that streams a self-hosted server's Postgres.
export function electricCollectionOptions(): never {
  throw new Error("Only the self-hosted build syncs with a server.");
}
