// One-time setup: creates the settings row with hashed codes.
//   npm run db:seed
// Reads INITIAL_GROUP_NAME, INITIAL_GROUP_CODE, INITIAL_ADMIN_CODE from .env.local.
// Refuses to overwrite existing codes (rotate them from the admin screen instead).
import { config } from "dotenv";
config({ path: ".env.local" });

import postgres from "postgres";
import bcrypt from "bcryptjs";

async function main() {
  const url = process.env.DATABASE_URL;
  const group = process.env.INITIAL_GROUP_CODE ?? "";
  const admin = process.env.INITIAL_ADMIN_CODE ?? "";
  const name = process.env.INITIAL_GROUP_NAME || "Prayer Group";
  if (!url) throw new Error("DATABASE_URL missing");
  if (group.trim().length < 6 || admin.trim().length < 6) throw new Error("INITIAL_GROUP_CODE and INITIAL_ADMIN_CODE must be at least 6 characters");
  if (group.trim() === admin.trim()) throw new Error("Group and admin codes must differ");

  const sql = postgres(url, { prepare: false, max: 1 });
  try {
    const existing = await sql`select id from settings where id = 1`;
    if (existing.length) {
      console.log("settings row already exists — leaving codes unchanged.");
      return;
    }
    const [gh, ah] = await Promise.all([bcrypt.hash(group.trim(), 12), bcrypt.hash(admin.trim(), 12)]);
    await sql`insert into settings (id, group_name, group_code_hash, admin_code_hash) values (1, ${name}, ${gh}, ${ah})`;
    console.log(`Created settings for "${name}".`);
  } finally {
    await sql.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
