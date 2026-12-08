import { Church, GraduationCap, HandHeart, Heart, ShieldPlus, Sun, Users, Wallet, type LucideIcon } from "lucide-react";
import { categoryLabel } from "@/lib/categories";

const STYLES: Record<string, { icon: LucideIcon; cls: string }> = {
  health: { icon: ShieldPlus, cls: "bg-sky-50 text-sky-600" },
  family: { icon: Heart, cls: "bg-rose-50 text-rose-500" },
  job_exam: { icon: GraduationCap, cls: "bg-violet-50 text-violet-600" },
  financial: { icon: Wallet, cls: "bg-amber-50 text-amber-600" },
  spiritual: { icon: Church, cls: "bg-indigo-50 text-indigo-600" },
  thanksgiving: { icon: Sun, cls: "bg-yellow-50 text-yellow-600" },
  other: { icon: Users, cls: "bg-orange-50 text-orange-500" },
};
const NONE = { icon: HandHeart, cls: "bg-emerald-50 text-emerald-600" };

export function CategoryIcon({ category, size = "md" }: { category: string | null; size?: "sm" | "md" }) {
  const s = (category && STYLES[category]) || NONE;
  const dim = size === "sm" ? "h-9 w-9" : "h-11 w-11";
  return (
    <span className={`flex ${dim} shrink-0 items-center justify-center rounded-full ${s.cls}`} title={categoryLabel(category) ?? "Prayer request"}>
      <s.icon className={size === "sm" ? "h-4.5 w-4.5" : "h-5 w-5"} aria-hidden />
    </span>
  );
}

/** Small coloured icon for dropdown options. */
export function CategoryDot({ category }: { category: string | null }) {
  const s = (category && STYLES[category]) || NONE;
  return (
    <span className={`flex h-6 w-6 items-center justify-center rounded-md ${s.cls}`}>
      <s.icon className="h-3.5 w-3.5" aria-hidden />
    </span>
  );
}

export function CategoryTag({ category }: { category: string | null }) {
  const label = categoryLabel(category);
  if (!label) return null;
  const s = (category && STYLES[category]) || NONE;
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.cls}`}>{label}</span>;
}
