// Local in-memory Postgres for e2e tests: applies the real migrations and seeds
// known codes + a small roster, then serves the Postgres wire protocol on :54329.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import bcrypt from "bcryptjs";

const PORT = Number(process.env.TEST_DB_PORT ?? 54329);

async function main() {
  const db = new PGlite();
  const dir = path.resolve("drizzle");
  for (const f of readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
    for (const stmt of readFileSync(path.join(dir, f), "utf8").split("--> statement-breakpoint")) if (stmt.trim()) await db.exec(stmt);
  }
  const security = readFileSync(path.join(dir, "security.sql"), "utf8")
    .split("\n")
    .filter((l) => !/\b(anon|authenticated)\b/.test(l))
    .join("\n");
  await db.exec(security);

  const [g, a] = await Promise.all([bcrypt.hash("faith-group", 4), bcrypt.hash("admin-secret", 4)]);
  await db.query(`insert into settings (id, group_name, group_code_hash, admin_code_hash) values (1, 'Prayer Group', $1, $2)`, [g, a]);
  await db.exec(`insert into members (name, sort_order) values ('Anil George',1),('Rinu Mathew',2),('Kevin Thomas',3)`);

  const server = new PGLiteSocketServer({ db, port: PORT, host: "127.0.0.1", maxConnections: 20 });
  await server.start();
  console.log(`test db ready on ${PORT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
