"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, BellRing, Copy, EyeOff, MoreHorizontal, Trash2 } from "lucide-react";
import { broadcastUrgent, deleteRequest, hideRequest } from "@/actions/admin";
import { useAnchor } from "./ui/anchor";
import { toast } from "./ui/toast";

type Step = "menu" | "hide" | "delete" | "push";
type Result = { ok: boolean; error?: string; message?: string };

const item =
  "group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-sm font-medium text-ink outline-none transition-colors hover:bg-violet-50 focus-visible:bg-violet-50 disabled:opacity-50";
const iconBox = "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors";

export function RequestMenu({ id, isAdmin, isUrgent, text }: { id: string; isAdmin: boolean; isUrgent: boolean; text?: string }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("menu");
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pos = useAnchor(btnRef, open, { align: "end", width: 248, estHeight: isAdmin ? 300 : 130 });

  const close = () => {
    setOpen(false);
    setStep("menu");
    setReason("");
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !panelRef.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // wait for the step transition to mount the new panel
    const t = setTimeout(() => panelRef.current?.querySelector<HTMLElement>("[data-autofocus], [role=menuitem]")?.focus(), step === "menu" ? 0 : 180);
    return () => clearTimeout(t);
  }, [open, step]);

  const flash = toast;

  const run = (fn: () => Promise<Result>, done = "Done") =>
    start(async () => {
      const r = await fn();
      flash(r.ok, r.ok ? (r.message ?? done) : (r.error ?? "Something went wrong"));
      close();
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text ?? "");
      flash(true, "Copied to clipboard");
    } catch {
      flash(false, "Couldn't copy");
    }
    close();
  };

  return (
    <>
      <motion.button
        ref={btnRef}
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        whileTap={{ scale: 0.85 }}
        className={`rounded-full p-1.5 transition-colors ${open ? "bg-violet-100 text-violet-700" : "text-muted hover:bg-violet-50 hover:text-violet-700"}`}
      >
        <MoreHorizontal className="h-5 w-5" />
      </motion.button>

      {typeof document !== "undefined" &&
        createPortal(
          <>
            <AnimatePresence>
              {open && pos && (
                <motion.div
                  ref={panelRef}
                  role="menu"
                  aria-label="Request actions"
                  initial={{ opacity: 0, scale: 0.94, y: pos.placement === "below" ? -8 : 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 520, damping: 34 } }}
                  exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                  style={{
                    position: "fixed",
                    left: pos.left,
                    width: pos.width,
                    ...(pos.placement === "below" ? { top: pos.top } : { bottom: window.innerHeight - pos.top }),
                    transformOrigin: pos.placement === "below" ? "top right" : "bottom right",
                  }}
                  className="z-[100] overflow-hidden rounded-2xl border border-white/60 bg-white/90 p-1.5 shadow-2xl shadow-violet-900/20 ring-1 ring-violet-900/5 backdrop-blur-xl"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {step === "menu" && (
                      <motion.div key="menu" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.15 }}>
                        <Link role="menuitem" href={`/r/${id}`} onClick={close} className={item}>
                          <span className={`${iconBox} bg-violet-100 text-violet-700 group-hover:bg-violet-600 group-hover:text-white`}>
                            <ArrowUpRight className="h-4 w-4" />
                          </span>
                          Open request
                        </Link>
                        {text && (
                          <button role="menuitem" type="button" onClick={copy} className={item}>
                            <span className={`${iconBox} bg-sky-50 text-sky-600 group-hover:bg-sky-500 group-hover:text-white`}>
                              <Copy className="h-4 w-4" />
                            </span>
                            Copy text
                          </button>
                        )}
                        {isAdmin && (
                          <>
                            <p className="mx-2.5 mt-2 mb-1 border-t border-line pt-2 text-[10px] font-bold tracking-widest text-muted uppercase">Admin</p>
                            {isUrgent && (
                              <button role="menuitem" type="button" onClick={() => setStep("push")} className={item}>
                                <span className={`${iconBox} bg-amber-50 text-amber-600 group-hover:bg-amber-500 group-hover:text-white`}>
                                  <BellRing className="h-4 w-4" />
                                </span>
                                Send urgent push
                              </button>
                            )}
                            <button role="menuitem" type="button" onClick={() => setStep("hide")} className={item}>
                              <span className={`${iconBox} bg-slate-100 text-slate-600 group-hover:bg-slate-600 group-hover:text-white`}>
                                <EyeOff className="h-4 w-4" />
                              </span>
                              Hide
                            </button>
                            <button role="menuitem" type="button" onClick={() => setStep("delete")} className={`${item} text-red-600 hover:bg-red-50 focus-visible:bg-red-50`}>
                              <span className={`${iconBox} bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white`}>
                                <Trash2 className="h-4 w-4" />
                              </span>
                              Delete
                            </button>
                          </>
                        )}
                      </motion.div>
                    )}

                    {step !== "menu" && (
                      <motion.div key={step} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.15 }} className="p-1.5">
                        {step === "hide" && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              run(() => hideRequest(id, reason), "Request hidden");
                            }}
                          >
                            <p className="text-sm font-semibold">Hide this request?</p>
                            <p className="mt-0.5 text-xs text-muted">It disappears from the list and exports. You can restore it from Admin.</p>
                            <input
                              data-autofocus
                              aria-label="Reason (optional)"
                              placeholder="Reason (optional)"
                              value={reason}
                              maxLength={200}
                              onChange={(e) => setReason(e.target.value)}
                              className="mt-2.5 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                            />
                            <Actions onCancel={() => setStep("menu")} pending={pending} label="Hide request" tone="dark" />
                          </form>
                        )}
                        {step === "delete" && (
                          <>
                            <p className="text-sm font-semibold text-red-700">Delete permanently?</p>
                            <p className="mt-0.5 text-xs text-muted">This can&apos;t be undone.</p>
                            <Actions onCancel={() => setStep("menu")} pending={pending} label="Delete" tone="red" onConfirm={() => run(() => deleteRequest(id), "Request deleted")} />
                          </>
                        )}
                        {step === "push" && (
                          <>
                            <p className="text-sm font-semibold">Notify everyone?</p>
                            <p className="mt-0.5 text-xs text-muted">Sends a push to every subscribed device. The request text is never included.</p>
                            <Actions onCancel={() => setStep("menu")} pending={pending} label="Send push" tone="amber" onConfirm={() => run(() => broadcastUrgent(id, "Urgent prayer request"))} />
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}
            </AnimatePresence>

          </>,
          document.body,
        )}
    </>
  );
}

function Actions({ onCancel, onConfirm, pending, label, tone }: { onCancel: () => void; onConfirm?: () => void; pending: boolean; label: string; tone: "red" | "dark" | "amber" }) {
  const cls = tone === "red" ? "bg-red-600 hover:bg-red-700" : tone === "amber" ? "bg-amber-500 hover:bg-amber-600" : "bg-night hover:bg-violet-900";
  return (
    <div className="mt-3 flex gap-2">
      <button type="button" onClick={onCancel} className="flex-1 rounded-lg border border-line px-3 py-1.5 text-sm font-medium hover:bg-violet-50">
        Cancel
      </button>
      <button
        type={onConfirm ? "button" : "submit"}
        data-autofocus={onConfirm ? true : undefined}
        onClick={onConfirm}
        disabled={pending}
        className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60 ${cls}`}
      >
        {pending ? "Working…" : label}
      </button>
    </div>
  );
}
