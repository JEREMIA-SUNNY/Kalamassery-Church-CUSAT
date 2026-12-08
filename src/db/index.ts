import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __prayerDb?: DB };

function createDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // prepare: false and max_pipeline: 1 keep the client compatible with Supabase's poolers.
  // Supavisor's transaction mode (port 6543, used in production) hangs when several
  // queries are pipelined on one connection, so each connection sends one query at a time.
  // DATABASE_POOL_MAX=1 is used by the e2e test database (PGlite can't interleave connections).
  // On Vercel many function instances can share Supabase's small session pool, so idle
  // connections are released quickly instead of being held by sleeping instances.
  const max = Number(process.env.DATABASE_POOL_MAX) || 5;
  const client = postgres(url, { prepare: false, max_pipeline: 1, max, idle_timeout: 20, max_lifetime: 60 * 10, connect_timeout: 10 });
  return drizzle(client, { schema });
}

export function getDb(): DB {
  if (!globalForDb.__prayerDb) globalForDb.__prayerDb = createDb();
  return globalForDb.__prayerDb;
}

export { schema };
