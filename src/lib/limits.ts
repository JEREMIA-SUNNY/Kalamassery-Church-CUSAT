// Rate-limit policy (group of ~15–30 members). Pure data so it is easy to tune.
export interface Limit {
  windowMs: number;
  max: number;
  /** "source" = per hashed IP, "global" = whole group */
  scope: "source" | "global";
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// RATE_LIMIT_SCALE lets the e2e suite (all traffic from one machine) raise the caps. Never set it in production.
const SCALE = Math.max(1, Number(process.env.RATE_LIMIT_SCALE) || 1);

const BASE_LIMITS: Record<string, Limit[]> = {
  submit: [
    { scope: "source", windowMs: HOUR, max: 5 },
    { scope: "source", windowMs: DAY, max: 20 },
    { scope: "global", windowMs: HOUR, max: 30 },
  ],
  gate_fail: [{ scope: "source", windowMs: HOUR, max: 10 }],
  admin_fail: [{ scope: "source", windowMs: HOUR, max: 5 }],
  pray: [{ scope: "source", windowMs: HOUR, max: 300 }],
  export: [{ scope: "source", windowMs: HOUR, max: 30 }],
  push_subscribe: [{ scope: "source", windowMs: HOUR, max: 10 }],
};

export const LIMITS: Record<string, Limit[]> = Object.fromEntries(
  Object.entries(BASE_LIMITS).map(([k, rules]) => [k, rules.map((r) => ({ ...r, max: r.max * SCALE }))]),
);

export const MIN_FORM_FILL_MS = 3000;
export const RATE_LIMIT_TTL_MS = DAY;
