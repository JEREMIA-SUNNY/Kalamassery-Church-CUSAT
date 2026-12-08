import { redirect } from "next/navigation";
import { HeroArt, PrayingHands } from "@/components/HeroArt";
import { getSettings, isMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  wrong: "That code isn't right. Please check with your group.",
  locked: "Too many attempts. Please try again in an hour.",
  setup: "This app hasn't been set up yet.",
};

export default async function GatePage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  if (await isMember()) redirect("/");
  const { e } = await searchParams;
  const settings = await getSettings().catch(() => null);
  const groupName = settings?.groupName ?? "Prayer Group";
  const error = e ? ERRORS[e] : undefined;

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-night px-5 py-10">
      <HeroArt className="absolute inset-0 h-full w-full" />
      <div className="relative w-full max-w-sm">
        <div className="animate-rise mb-8 flex flex-col items-center text-white">
          <PrayingHands className="h-11 w-11" />
          <p className="mt-2 text-lg font-semibold tracking-wide">{groupName}</p>
          <h1 className="mt-6 text-center font-display text-4xl leading-tight italic">Welcome</h1>
        </div>
        <form method="post" action="/gate/enter" className="animate-rise-delay rounded-3xl bg-white/95 p-6 shadow-2xl shadow-black/30 backdrop-blur">
          <label htmlFor="code" className="block text-sm font-semibold text-ink">
            Group code
          </label>
          <input
            id="code"
            name="code"
            type="password"
            autoComplete="off"
            required
            autoFocus
            className="mt-2 w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
          />
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
          <button
            type="submit"
            className="mt-5 w-full rounded-xl bg-gradient-to-r from-violet-500 to-violet-700 px-4 py-3 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110"
          >
            Enter
          </button>
        </form>
      </div>
    </main>
  );
}
