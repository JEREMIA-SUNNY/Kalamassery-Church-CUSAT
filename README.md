# Prayer Group

No-login prayer request app (see `Prayer Request App — PRD.docx`). Next.js 16 (App Router) · Supabase Postgres via Drizzle · TipTap · Cloudflare Turnstile · web push.

## Setup

1. `npm install`
2. Copy `.env.example` → `.env.local` and fill it in (Supabase **transaction pooler** URL, random secrets, Turnstile keys, VAPID keys from `npx web-push generate-vapid-keys`, initial codes).
3. Apply the schema to Supabase: run `drizzle/0000_init.sql`, then `drizzle/security.sql` (RLS on, anon/authenticated revoked, data constraints).
4. `npm run db:seed` — creates the settings row with bcrypt-hashed group and admin codes.
5. `npm run dev`

Deploying on Vercel: set the same env vars; `vercel.json` schedules the duty reminders (08:00 and 20:00 IST) and calls them with `CRON_SECRET`.

## Security model (summary)

- The browser never receives any Supabase key; all DB access is server-side (`src/db`, server actions, route handlers).
- Group/admin codes are bcrypt hashes; the session cookie is HMAC-signed, httpOnly, and bound to a fingerprint of the current code hash, so rotating a code signs every device out.
- Six anti-spam layers: gate code (`src/proxy.ts` + per-request check), Turnstile, honeypot + signed 3-second timer, hashed-IP rate limits (monthly salt, 24 h TTL), content rules (no URLs, 500 chars, strict tag allowlist), and admin moderation with a hold-for-review switch.
- Request HTML is sanitised on write and again on render (`src/lib/sanitize.ts`).
- Rate limiting trusts the first `x-forwarded-for` entry, which Vercel sets. On another host, make sure a trusted proxy sets it.

## Tests

- `npm test` — Vitest unit tests (sanitiser, IST dates, tokens, rate limiter, roster, exports) against an in-memory Postgres (PGlite) using the real migrations.
- `npm run build && npm run test:e2e` — Playwright end-to-end tests on desktop and mobile against a production build and a throwaway local database (`scripts/test-db.ts`, codes `faith-group` / `admin-secret`).
