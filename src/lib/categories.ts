export const CATEGORIES = [
  { id: "health", label: "Health" },
  { id: "family", label: "Family" },
  { id: "job_exam", label: "Job or exam" },
  { id: "financial", label: "Financial" },
  { id: "spiritual", label: "Spiritual" },
  { id: "thanksgiving", label: "Thanksgiving" },
  { id: "other", label: "Other" },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]["id"];

export function isCategory(v: unknown): v is CategoryId {
  return typeof v === "string" && CATEGORIES.some((c) => c.id === v);
}

export function categoryLabel(id: string | null | undefined): string | null {
  return CATEGORIES.find((c) => c.id === id)?.label ?? null;
}
