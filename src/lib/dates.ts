// All day grouping happens in Asia/Kolkata. Dates are passed around as
// "YYYY-MM-DD" strings so they never drift through UTC conversion.

export const TIME_ZONE = "Asia/Kolkata";

const ymdFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function istDate(d: Date = new Date()): string {
  return ymdFormatter.format(d); // en-CA gives YYYY-MM-DD
}

export function isValidYmd(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function toUtc(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`);
}

function fromUtc(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(ymd: string, n: number): string {
  const d = toUtc(ymd);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUtc(d);
}

/** Monday-based week containing ymd. */
export function weekRange(ymd: string): { from: string; to: string } {
  const dow = toUtc(ymd).getUTCDay(); // 0 = Sunday
  const offset = (dow + 6) % 7;
  const from = addDays(ymd, -offset);
  return { from, to: addDays(from, 6) };
}

export function monthRange(ymd: string): { from: string; to: string } {
  const [y, m] = ymd.split("-").map(Number);
  const from = `${y}-${String(m).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from, to: `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}` };
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function formatDayLabel(ymd: string, today = istDate()): string {
  if (ymd === today) return "Today";
  if (ymd === addDays(today, -1)) return "Yesterday";
  return toUtc(ymd).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function formatLongDate(ymd: string): string {
  return toUtc(ymd).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function weekdayShort(ymd: string): string {
  return toUtc(ymd).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
}

export function dayMonthShort(ymd: string): string {
  return toUtc(ymd).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function formatTime(d: Date): string {
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE });
}

/** Anonymous rows store created_at rounded down to the hour. */
export function roundToHour(d: Date): Date {
  // IST is UTC+5:30, so a UTC hour boundary is a :30 in IST. Round in IST instead.
  const istMinutes = (d.getUTCMinutes() + 30) % 60;
  const out = new Date(d.getTime() - istMinutes * 60_000);
  out.setUTCSeconds(0, 0);
  return out;
}
