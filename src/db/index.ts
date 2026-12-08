import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __prayerDb?: DB };

function createDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  // prepare: false is required for Supabase's transaction pooler (port 6543)
  // DATABASE_POOL_MAX=1 is used by the e2e test database (PGlite can't interleave connections)
  const max = Number(process.env.DATABASE_POOL_MAX) || 5;
  const client = postgres(url, { prepare: false, max });
  return drizzle(client, { schema });
}

export function getDb(): DB {
  if (!globalForDb.__prayerDb) globalForDb.__prayerDb = createDb();
  return globalForDb.__prayerDb;
}

export { schema };
