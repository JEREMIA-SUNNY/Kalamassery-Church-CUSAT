"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BookOpen, CalendarDays, Home, Plus, Presentation, Settings, Upload } from "lucide-react";
import { PrayingHands } from "./HeroArt";
import { useExportModal } from "./ExportModal";
import { MotionProvider, spring } from "./motion";
import { Toaster } from "./ui/toast";

const NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/submit", label: "Submit Request", short: "Submit", icon: Plus },
  { href: "/requests", label: "Requests", icon: BookOpen },
  { href: "/roster", label: "Roster", icon: CalendarDays },
];

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
}

/** Small spinner shown on the link that was just tapped, until the next page arrives. */
function Pending({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" aria-label="Loading" className={`h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} /> : null;
}

function SideLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={`relative flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${active ? "text-white" : "text-white/80 hover:bg-white/10"}`}>
      {active && <motion.span layoutId="side-active" className="absolute inset-0 rounded-xl bg-violet-500/80 shadow-lg shadow-violet-900/40" transition={spring} />}
      <span className="relative flex flex-1 items-center gap-3">{children}</span>
      <Pending className="relative opacity-80" />
    </Link>
  );
}

export function AppShell({ groupName, children }: { groupName: string; children: React.ReactNode }) {
  const path = usePathname();
  const { open } = useExportModal();
  return (
    <MotionProvider>
      <div className="min-h-dvh lg:flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-gradient-to-b from-violet-900 to-night px-4 py-8 text-white lg:flex">
          <Link href="/" className="mb-10 flex flex-col items-center gap-2">
            <motion.span whileHover={{ rotate: [0, -8, 8, 0], transition: { duration: 0.5 } }}>
              <PrayingHands className="h-10 w-10" />
            </motion.span>
            <span className="text-center text-lg leading-snug font-semibold">{groupName}</span>
          </Link>
          <nav className="flex flex-col gap-1" aria-label="Main">
            {NAV.map(({ href, label, icon: Icon }) => (
              <SideLink key={href} href={href} active={isActive(path, href)}>
                <Icon className="h-4.5 w-4.5" aria-hidden />
                {label}
              </SideLink>
            ))}
            <SideLink href="/slides" active={isActive(path, "/slides")}>
              <Presentation className="h-4.5 w-4.5" aria-hidden />
              Create Slides
            </SideLink>
            <motion.button
              type="button"
              onClick={() => open()}
              whileTap={{ scale: 0.97 }}
              className="flex items-center gap-3 rounded-xl px-4 py-2.5 text-left text-sm font-medium text-white/80 transition-colors hover:bg-white/10"
            >
              <Upload className="h-4.5 w-4.5" aria-hidden />
              Export
            </motion.button>
            <div className="my-3 border-t border-white/15" />
            <SideLink href="/admin" active={isActive(path, "/admin")}>
              <Settings className="h-4.5 w-4.5" aria-hidden />
              Admin
            </SideLink>
          </nav>
        </aside>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-night/95 px-4 py-3 text-white backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <PrayingHands className="h-6 w-6" />
            <span className="max-w-[60vw] truncate font-semibold">{groupName}</span>
          </Link>
          <Link href="/admin" className="rounded-full border border-white/25 px-3 py-1 text-xs font-medium text-white/90">
            Admin
          </Link>
        </header>

        <main className="min-w-0 flex-1 pb-28 lg:pb-0">{children}</main>
        <Toaster />

        {/* Mobile bottom tab bar, Submit raised in the centre */}
        <motion.nav
          aria-label="Main"
          initial={{ y: 80 }}
          animate={{ y: 0 }}
          transition={{ ...spring, delay: 0.1 }}
          className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:hidden"
        >
          <div className="mx-auto grid max-w-md grid-cols-4 items-end px-2 pt-1.5 pb-1.5">
            {NAV.map(({ href, label, short, icon: Icon }) => {
              const active = isActive(path, href);
              if (href === "/submit") {
                return (
                  <Link key={href} href={href} className="relative flex flex-col items-center gap-0.5 text-[11px] font-semibold text-violet-700">
                    <motion.span
                      whileTap={{ scale: 0.88, rotate: 90 }}
                      whileHover={{ y: -2 }}
                      animate={active ? { rotate: 45 } : { rotate: 0 }}
                      transition={spring}
                      className="-mt-6 flex h-13 w-13 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-700 text-white shadow-lg shadow-violet-500/40 ring-4 ring-white"
                    >
                      <Icon className="h-6 w-6" aria-hidden />
                    </motion.span>
                    {short}
                    <Pending className="absolute top-0 right-1/4 text-white" />
                  </Link>
                );
              }
              return (
                <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${active ? "text-violet-700" : "text-muted"}`}>
                  {active && <motion.span layoutId="tab-active" className="absolute -top-1.5 h-1 w-8 rounded-full bg-violet-600" transition={spring} />}
                  <motion.span whileTap={{ scale: 0.85 }} animate={{ y: active ? -1 : 0 }}>
                    <Icon className="h-5.5 w-5.5" aria-hidden />
                  </motion.span>
                  {short ?? label}
                  <Pending className="absolute top-0 right-1/4 h-3 w-3 text-violet-600" />
                </Link>
              );
            })}
          </div>
        </motion.nav>
      </div>
    </MotionProvider>
  );
}
