"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, X } from "lucide-react";
import { savePushSubscription } from "@/actions/member";
import { bumpVisit } from "@/lib/device";
import { Select } from "./ui/Select";

const DISMISS_KEY = "pg_push_prompt";

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Offered from the second visit on. Optional roster-name claim for duty reminders. */
export function NotificationPrompt({ vapidPublicKey, members }: { vapidPublicKey: string; members: { id: string; name: string }[] }) {
  const [show, setShow] = useState(false);
  const [memberId, setMemberId] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");

  useEffect(() => {
    const visits = bumpVisit();
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    if (!supported) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state, read after hydration
    if (visits >= 2 && Notification.permission === "default" && !localStorage.getItem(DISMISS_KEY)) setShow(true);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "dismissed");
    setShow(false);
  };

  const enable = async () => {
    setStatus("working");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return dismiss();
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await savePushSubscription(json, memberId || null);
      setStatus(res.ok ? "done" : "error");
      if (res.ok) {
        localStorage.setItem(DISMISS_KEY, "subscribed");
        setTimeout(() => setShow(false), 2000);
      }
    } catch {
      setStatus("error");
    }
  };

  return (
    <AnimatePresence>
    {show && (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: 0.8, type: "spring", stiffness: 260, damping: 26 } }}
      exit={{ opacity: 0, y: 30, transition: { duration: 0.2 } }}
      className="fixed inset-x-3 bottom-24 z-40 lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-96"
    >
    <div className="rounded-2xl border border-white/60 bg-white/90 p-4 shadow-2xl shadow-violet-900/20 ring-1 ring-violet-900/5 backdrop-blur-xl">
      <div className="flex items-start gap-3">
        <motion.span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-500 text-white"
          animate={{ rotate: [0, -15, 13, -9, 6, 0] }}
          transition={{ delay: 1.1, duration: 0.8 }}
        >
          <Bell className="h-4.5 w-4.5" aria-hidden />
        </motion.span>
        <div className="flex-1">
          <p className="font-semibold">Get notified?</p>
          <p className="mt-0.5 text-sm text-muted">
            For urgent prayer requests and your duty day. Notifications never show the request text.
          </p>
          {members.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs text-muted">I am on the roster as (optional, for duty reminders)</p>
              <Select
                size="sm"
                ariaLabel="I am on the roster as"
                value={memberId}
                onChange={setMemberId}
                options={[{ value: "", label: "Not on the roster / skip" }, ...members.map((m) => ({ value: m.id, label: m.name }))]}
              />
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={enable} disabled={status === "working"} className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-semibold text-white">
              {status === "working" ? "Enabling…" : status === "done" ? "Enabled ✓" : "Turn on"}
            </button>
            <button type="button" onClick={dismiss} className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-violet-50">
              Not now
            </button>
          </div>
          {status === "error" && <p className="mt-2 text-xs text-red-600">Couldn&apos;t turn on notifications in this browser.</p>}
        </div>
        <button type="button" onClick={dismiss} aria-label="Dismiss" className="text-muted">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
    </motion.div>
    )}
    </AnimatePresence>
  );
}
