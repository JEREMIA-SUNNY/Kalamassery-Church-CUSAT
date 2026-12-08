import "server-only";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

/** Runtime lookup: a computed key is never inlined at build time, unlike process.env.NEXT_PUBLIC_X. */
function optional(name: string): string {
  return process.env[name] ?? "";
}

export const env = {
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  get rateLimitSecret() {
    return required("RATE_LIMIT_SECRET");
  },
  get turnstileSecret() {
    return process.env.TURNSTILE_SECRET_KEY ?? "";
  },
  get turnstileSiteKey() {
    return optional("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  },
  get vapidPublic() {
    return optional("NEXT_PUBLIC_VAPID_PUBLIC_KEY");
  },
  get vapidPrivate() {
    return process.env.VAPID_PRIVATE_KEY ?? "";
  },
  get vapidSubject() {
    return process.env.VAPID_SUBJECT ?? "mailto:admin@example.invalid";
  },
  get cronSecret() {
    return process.env.CRON_SECRET ?? "";
  },
  get isProd() {
    return process.env.NODE_ENV === "production";
  },
};
