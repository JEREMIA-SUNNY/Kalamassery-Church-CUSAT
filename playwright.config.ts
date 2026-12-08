import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const DB_PORT = 54329;

// Production server against a throwaway in-memory Postgres seeded with known codes.
// Turnstile uses Cloudflare's official always-pass test keys.
const appEnv = {
  DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
  SESSION_SECRET: "e2e-session-secret-not-for-production",
  RATE_LIMIT_SECRET: "e2e-rate-limit-secret",
  CRON_SECRET: "e2e-cron-secret",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  PORT: String(PORT),
  DATABASE_POOL_MAX: "1",
  RATE_LIMIT_SCALE: "100",
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: "npx tsx scripts/test-db.ts",
      port: DB_PORT,
      reuseExistingServer: false,
      env: { TEST_DB_PORT: String(DB_PORT) },
    },
    {
      command: "npx next start -p " + PORT,
      port: PORT,
      reuseExistingServer: false,
      env: appEnv,
      timeout: 120_000,
    },
  ],
});
