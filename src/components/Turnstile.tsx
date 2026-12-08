"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
  return new Promise((resolve, reject) => {
    const s = existing ?? Object.assign(document.createElement("script"), { src: SRC, async: true, defer: true });
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("turnstile failed to load")));
    if (!existing) document.head.appendChild(s);
  });
}

/** Cloudflare Turnstile widget. It writes a hidden `cf-turnstile-response` input into the form. */
export function Turnstile({ siteKey, resetKey }: { siteKey: string; resetKey?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  const idRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile || idRef.current) return;
        idRef.current = window.turnstile.render(ref.current, { sitekey: siteKey, appearance: "interaction-only", theme: "light" });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (idRef.current && window.turnstile) window.turnstile.remove(idRef.current);
      idRef.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey !== undefined && idRef.current && window.turnstile) window.turnstile.reset(idRef.current);
  }, [resetKey]);

  return <div ref={ref} className="min-h-0" />;
}
