"use client";

import { useEffect, useRef, useState } from "react";

/** Submit button for the plain-HTML gate form: shows progress once the form is sent. */
export function GateButton() {
  const ref = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const onSubmit = () => setBusy(true);
    // the browser restores this page from cache on Back; reset the button then
    const onShow = () => setBusy(false);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("pageshow", onShow);
    return () => {
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("pageshow", onShow);
    };
  }, []);
  return (
    <button
      ref={ref}
      type="submit"
      aria-busy={busy}
      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-violet-700 px-4 py-3 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:brightness-110 aria-busy:opacity-80"
    >
      {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />}
      {busy ? "Opening…" : "Enter"}
    </button>
  );
}
