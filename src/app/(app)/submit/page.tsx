import { EyeOff, Lock, ShieldCheck } from "lucide-react";
import { HeroArt } from "@/components/HeroArt";
import { SubmitForm } from "@/components/SubmitForm";
import { Meteors, Spotlight, TextGenerate } from "@/components/ui/aceternity";
import { env } from "@/lib/env";
import { MAX_BODY_CHARS } from "@/lib/sanitize";
import { signFormTime } from "@/lib/token";

export const dynamic = "force-dynamic";

const POINTS = [
  { icon: EyeOff, title: "Anonymous by default", text: "Your name is only shown if you choose to share it." },
  { icon: Lock, title: "Only our group sees it", text: "Requests stay behind the group code and are never public." },
  { icon: ShieldCheck, title: "Prayed over together", text: "The day's collector compiles every request for the group." },
];

export default function SubmitPage() {
  // eslint-disable-next-line react-hooks/purity -- render time is the point: it starts the 3-second minimum
  const formTime = signFormTime(Date.now(), env.sessionSecret);
  return (
    // Desktop: two panes, one screen tall, no page scroll.
    <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(320px,36%)_1fr] lg:overflow-hidden">
      <section className="relative overflow-hidden bg-night text-white lg:flex lg:flex-col lg:justify-center lg:rounded-r-[2.5rem]">
        <HeroArt className="absolute inset-0 h-full w-full" />
        <Spotlight className="-top-40 left-0 md:-top-20 md:left-10" fill="#c4b5fd" />
        <Meteors number={12} />
        <div className="relative px-5 pt-8 pb-16 sm:px-10 lg:pb-8">
          <h1 className="font-display text-4xl leading-tight italic xl:text-5xl">
            <TextGenerate text="Share a Prayer Request" />
          </h1>
          <p className="mt-2 text-white/85">You don&apos;t have to share your name. We&apos;re here to pray together 🙏</p>
          <ul className="mt-8 hidden space-y-4 lg:block">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/30 text-violet-100">
                  <p.icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="block text-xs text-white/70">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="relative mx-auto -mt-8 max-w-xl px-4 pb-8 lg:mx-0 lg:mt-0 lg:flex lg:max-w-none lg:items-center lg:justify-center lg:overflow-y-auto lg:p-6 xl:p-8">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xl shadow-violet-900/5 sm:p-6 lg:w-full lg:max-w-2xl">
          <SubmitForm formTime={formTime} maxChars={MAX_BODY_CHARS} turnstileSiteKey={env.turnstileSiteKey} />
        </div>
      </div>
    </div>
  );
}
