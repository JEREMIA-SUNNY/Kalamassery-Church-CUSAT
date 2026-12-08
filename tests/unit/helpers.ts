import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import type { AnyDb } from "@/lib/ratelimit";

/** Fresh in-memory Postgres with the real migrations applied (minus Supabase-only role grants). */
export async function testDb(): Promise<{ db: AnyDb; client: PGlite }> {
  const client = new PGlite();
  const dir = path.resolve(__dirname, "../../drizzle");
  for (const f of readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) {
      if (stmt.trim()) await client.exec(stmt);
    }
  }
  const security = readFileSync(path.join(dir, "security.sql"), "utf8")
    .split("\n")
    .filter((l) => !/\b(anon|authenticated)\b/.test(l))
    .join("\n");
  await client.exec(security);
  return { db: drizzle(client, { schema }) as unknown as AnyDb, client };
}
