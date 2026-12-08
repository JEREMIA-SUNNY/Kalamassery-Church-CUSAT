import Link from "next/link";
import { FadeIn } from "@/components/motion";
import { SuccessMark } from "@/components/SuccessMark";

export default async function SubmittedPage({ searchParams }: { searchParams: Promise<{ held?: string }> }) {
  const { held } = await searchParams;
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
      <SuccessMark held={!!held} />
      <FadeIn delay={0.5}>
        <h1 className="mt-5 font-display text-3xl italic">Thank you</h1>
        <p className="mt-3 text-ink">
          {held
            ? "Your request has been received and will appear once it's been reviewed."
            : "Your prayer request has been shared with the group. We're praying with you."}
        </p>
        <p className="mt-3 text-sm text-muted">Requests can&apos;t be edited or removed later by the person who sent them.</p>
      </FadeIn>
      <FadeIn delay={0.75} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/submit" className="rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-violet-700">
          Submit another
        </Link>
        <Link href="/requests" className="rounded-xl border border-line bg-white px-5 py-3 font-semibold transition hover:-translate-y-0.5 hover:bg-violet-50">
          See today&apos;s requests
        </Link>
      </FadeIn>
    </div>
  );
}
