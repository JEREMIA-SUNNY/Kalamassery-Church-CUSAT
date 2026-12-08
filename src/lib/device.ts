"use client";

// Random per-device id for the one-🙏-per-device rule. Not an identity: it is
// never linked to a name and is regenerated if storage is cleared.
const DEVICE_KEY = "pg_device";
const PRAYED_KEY = "pg_prayed";
const VISITS_KEY = "pg_visits";

function uuid(): string {
  const c = globalThis.crypto as Crypto & { randomUUID?: () => string };
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = uuid();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return uuid();
  }
}

export function getPrayedSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(PRAYED_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

export function markPrayed(id: string) {
  try {
    const s = getPrayedSet();
    s.add(id);
    localStorage.setItem(PRAYED_KEY, JSON.stringify([...s].slice(-2000)));
  } catch {}
}

/** Counts distinct days the app was opened on this device. */
export function bumpVisit(): number {
  try {
    const raw = JSON.parse(localStorage.getItem(VISITS_KEY) ?? "{}") as { n?: number; last?: string };
    const today = new Date().toDateString();
    if (raw.last !== today) {
      raw.n = (raw.n ?? 0) + 1;
      raw.last = today;
      localStorage.setItem(VISITS_KEY, JSON.stringify(raw));
    }
    return raw.n ?? 1;
  } catch {
    return 1;
  }
}
