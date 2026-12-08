"use client";

import Link from "next/link";
import { Select } from "../ui/Select";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, BellRing, Check, ChevronLeft, ChevronRight, Eye, LogOut, Shuffle, Trash2, Wand2 } from "lucide-react";
import {
  addMember,
  adminLogout,
  approveRequest,
  assignDuty,
  autofillDuty,
  broadcastUrgent,
  clearDuty,
  deleteMember,
  deleteRequest,
  moveMember,
  rotateCode,
  setHoldForReview,
  swapDuty,
  unhideRequest,
  updateMember,
  type ActionResult,
} from "@/actions/admin";
import { dayMonthShort, weekdayShort } from "@/lib/dates";

interface ReqView {
  id: string;
  html: string;
  date: string;
  name: string | null;
  isUrgent: boolean;
  hiddenReason: string | null;
}
interface Props {
  initialTab?: string;
  today: string;
  month: string;
  holdForReview: boolean;
  pushReady: boolean;
  members: { id: string; name: string; isActive: boolean }[];
  days: { date: string; memberId: string | null; exists: boolean }[];
  pending: ReqView[];
  hidden: ReqView[];
  urgent: ReqView[];
  audit: { id: string; action: string; targetId: string | null; detail: string | null; at: string }[];
}

const TABS = [
  { id: "moderation", label: "Moderation" },
  { id: "members", label: "Members" },
  { id: "roster", label: "Roster" },
  { id: "codes", label: "Codes" },
  { id: "audit", label: "Audit log" },
];

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1 + delta, 1)).toISOString().slice(0, 7);
}

function useAction() {
  const [pending, start] = useTransition();
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult>, onOk?: () => void, onFail?: () => void) =>
    start(async () => {
      const r = await fn();
      setFlash({ ok: r.ok, text: r.ok ? (r.message ?? "Saved") : (r.error ?? "Failed") });
      if (r.ok) onOk?.();
      else onFail?.();
      router.refresh();
      setTimeout(() => setFlash(null), 3500);
    });
  return { pending, flash, run };
}

function Card({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-3xl border border-line bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

function Body({ r }: { r: ReqView }) {
  return (
    <div className="min-w-0 flex-1">
      <div className="prose-prayer text-sm" dangerouslySetInnerHTML={{ __html: r.html }} />
      <p className="mt-1 text-xs text-muted">
        {r.date} · {r.name ?? "Anonymous"} {r.isUrgent && <span className="font-semibold text-red-600">· Urgent</span>}
        {r.hiddenReason && <> · Note: {r.hiddenReason}</>}
      </p>
    </div>
  );
}

export function AdminPanel(p: Props) {
  const [tab, setTab] = useState(TABS.some((t) => t.id === p.initialTab) ? p.initialTab! : "moderation");
  const { pending, flash, run } = useAction();

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl italic">Admin</h1>
        <button type="button" onClick={() => adminLogout()} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm hover:bg-violet-50">
          <LogOut className="h-4 w-4" aria-hidden /> Lock admin
        </button>
      </div>

      <div role="tablist" className="flex gap-1 overflow-x-auto rounded-full bg-violet-100/70 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`relative shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${tab === t.id ? "text-violet-800" : "text-muted"}`}
          >
            {tab === t.id && <motion.span layoutId="admin-tab" className="absolute inset-0 rounded-full bg-white shadow" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
            <span className="relative">{t.label}</span>
            {t.id === "moderation" && p.pending.length > 0 && <span className="relative ml-1.5 rounded-full bg-red-500 px-1.5 text-[11px] text-white">{p.pending.length}</span>}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {flash && (
          <motion.p
            key={flash.text}
            role="status"
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.12 } }}
            className={`rounded-xl px-3 py-2 text-sm ${flash.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}
          >
            {flash.text}
          </motion.p>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
      <motion.div key={tab} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.2 }} className="space-y-5">
      {tab === "moderation" && <Moderation key={String(p.holdForReview)} {...p} pending={p.pending} run={run} busy={pending} />}
      {tab === "members" && <Members members={p.members} run={run} busy={pending} />}
      {tab === "roster" && <RosterEditor {...p} run={run} busy={pending} />}
      {tab === "codes" && <Codes run={run} busy={pending} />}
      {tab === "audit" && (
        <Card title="Audit log">
          <p className="mb-3 text-xs text-muted">With shared codes there is no way to record who acted — only what happened.</p>
          <ul className="divide-y divide-line text-sm">
            {p.audit.map((a) => (
              <li key={a.id} className="flex flex-wrap gap-x-3 py-2">
                <span className="w-40 shrink-0 text-xs text-muted">{new Date(a.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
                <span className="font-medium">{a.action.replace(/_/g, " ")}</span>
                {a.targetId && <span className="text-xs text-muted">{a.targetId}</span>}
                {a.detail && <span className="text-xs break-all text-muted">{a.detail}</span>}
              </li>
            ))}
            {!p.audit.length && <li className="py-4 text-muted">Nothing yet.</li>}
          </ul>
        </Card>
      )}
      </motion.div>
      </AnimatePresence>
    </div>
  );
}

type RunFn = (fn: () => Promise<ActionResult>, onOk?: () => void, onFail?: () => void) => void;

function Moderation({ holdForReview, pushReady, pending, hidden, urgent, run, busy }: Props & { run: RunFn; busy: boolean }) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [hold, setHold] = useState(holdForReview);
  return (
    <div className="space-y-5">
      <Card title="Hold for review">
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={hold}
            onChange={(e) => {
              const on = e.target.checked;
              setHold(on);
              run(() => setHoldForReview(on), undefined, () => setHold(!on));
            }}
            className="mt-1 h-5 w-5 accent-violet-600"
          />
          <span className="text-sm">
            <span className="font-semibold">Queue new requests until approved.</span>
            <span className="block text-muted">The panic button if the app is ever found and flooded. Leave off in normal use.</span>
          </span>
        </label>
      </Card>

      <Card title={`Waiting for review (${pending.length})`}>
        {pending.length ? (
          <ul className="divide-y divide-line">
            {pending.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <Body r={r} />
                <button type="button" disabled={busy} onClick={() => run(() => approveRequest(r.id))} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                  <Check className="h-3.5 w-3.5" /> Approve
                </button>
                <button type="button" disabled={busy} onClick={() => confirm("Delete this request?") && run(() => deleteRequest(r.id))} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing waiting.</p>
        )}
      </Card>

      <Card title="Urgent broadcast">
        {!pushReady && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Push isn&apos;t configured yet (VAPID keys missing), so broadcasts will reach no one.</p>}
        <p className="mb-3 text-xs text-muted">Urgent requests are never pushed automatically. The notification shows only the title below, never the request text.</p>
        {urgent.length ? (
          <ul className="divide-y divide-line">
            {urgent.map((r) => (
              <li key={r.id} className="space-y-2 py-3">
                <Body r={r} />
                <div className="flex gap-2">
                  <input
                    aria-label="Notification title"
                    maxLength={60}
                    placeholder="Urgent prayer request"
                    value={titles[r.id] ?? ""}
                    onChange={(e) => setTitles({ ...titles, [r.id]: e.target.value })}
                    className="flex-1 rounded-lg border border-line px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => confirm("Notify every subscribed device?") && run(() => broadcastUrgent(r.id, titles[r.id] ?? ""))}
                    className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white"
                  >
                    <BellRing className="h-4 w-4" /> Send
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No urgent requests waiting to be sent.</p>
        )}
      </Card>

      <Card title={`Hidden requests (${hidden.length})`}>
        {hidden.length ? (
          <ul className="divide-y divide-line">
            {hidden.map((r) => (
              <li key={r.id} className="flex items-start gap-3 py-3">
                <Body r={r} />
                <button type="button" disabled={busy} onClick={() => run(() => unhideRequest(r.id))} className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold">
                  <Eye className="h-3.5 w-3.5" /> Unhide
                </button>
                <button type="button" disabled={busy} onClick={() => confirm("Delete permanently?") && run(() => deleteRequest(r.id))} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No hidden requests. Hide a request from its ⋯ menu on the dashboard.</p>
        )}
      </Card>
    </div>
  );
}

function Members({ members, run, busy }: { members: Props["members"]; run: RunFn; busy: boolean }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  return (
    <Card title={`Members (${members.filter((m) => m.isActive).length} active)`}>
      <p className="mb-3 text-xs text-muted">Names only, for the roster. A member name is never attached to a request.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) run(() => addMember(name), () => setName(""));
        }}
        className="mb-4 flex gap-2"
      >
        <input aria-label="New member name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Add a member…" className="flex-1 rounded-xl border border-line px-3 py-2 text-sm" />
        <button type="submit" disabled={busy || !name.trim()} className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Add
        </button>
      </form>
      <ul className="divide-y divide-line">
        {members.map((m, i) => (
          <li key={m.id} className="flex items-center gap-2 py-2">
            <span className="w-6 text-xs text-muted">{i + 1}.</span>
            {editing?.id === m.id ? (
              <form
                className="flex flex-1 gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => updateMember(m.id, { name: editing.name }), () => setEditing(null));
                }}
              >
                <input autoFocus aria-label="Member name" value={editing.name} onChange={(e) => setEditing({ id: m.id, name: e.target.value })} className="flex-1 rounded-lg border border-line px-2 py-1 text-sm" />
                <button type="submit" className="text-sm font-semibold text-violet-700">
                  Save
                </button>
              </form>
            ) : (
              <button type="button" onClick={() => setEditing({ id: m.id, name: m.name })} className={`flex-1 text-left text-sm ${m.isActive ? "font-medium" : "text-muted line-through"}`}>
                {m.name}
              </button>
            )}
            <label className="flex items-center gap-1 text-xs text-muted">
              <input type="checkbox" checked={m.isActive} disabled={busy} onChange={(e) => run(() => updateMember(m.id, { isActive: e.target.checked }))} className="accent-violet-600" />
              Active
            </label>
            <button type="button" aria-label={`Move ${m.name} up`} disabled={busy || i === 0} onClick={() => run(() => moveMember(m.id, "up"))} className="rounded p-1 text-muted hover:bg-violet-50 disabled:opacity-30">
              <ArrowUp className="h-4 w-4" />
            </button>
            <button type="button" aria-label={`Move ${m.name} down`} disabled={busy || i === members.length - 1} onClick={() => run(() => moveMember(m.id, "down"))} className="rounded p-1 text-muted hover:bg-violet-50 disabled:opacity-30">
              <ArrowDown className="h-4 w-4" />
            </button>
            <button type="button" aria-label={`Remove ${m.name}`} disabled={busy} onClick={() => confirm(`Remove ${m.name}? Their roster days become unassigned.`) && run(() => deleteMember(m.id))} className="rounded p-1 text-red-500 hover:bg-red-50">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        {!members.length && <li className="py-3 text-sm text-muted">No members yet.</li>}
      </ul>
    </Card>
  );
}

function RosterEditor({ month, today, members, days, run, busy }: Props & { run: RunFn; busy: boolean }) {
  const [fillFrom, setFillFrom] = useState(days[0]?.date ?? today);
  const [fillTo, setFillTo] = useState(days[days.length - 1]?.date ?? today);
  const [swapA, setSwapA] = useState("");
  const [swapB, setSwapB] = useState("");
  const name = (id: string | null) => members.find((m) => m.id === id)?.name;
  const title = new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-5">
      <Card title="Auto-fill">
        <p className="mb-3 text-xs text-muted">Cycles active members in roster order, skipping days that already have someone.</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-muted">
            From
            <input type="date" value={fillFrom} onChange={(e) => setFillFrom(e.target.value)} className="mt-1 block rounded-lg border border-line px-2 py-1.5 text-sm text-ink" />
          </label>
          <label className="text-xs text-muted">
            To
            <input type="date" value={fillTo} onChange={(e) => setFillTo(e.target.value)} className="mt-1 block rounded-lg border border-line px-2 py-1.5 text-sm text-ink" />
          </label>
          <button type="button" disabled={busy} onClick={() => run(() => autofillDuty(fillFrom, fillTo))} className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white">
            <Wand2 className="h-4 w-4" /> Auto-fill
          </button>
        </div>
      </Card>

      <Card title="Swap two days">
        <div className="flex flex-wrap items-end gap-2">
          <input type="date" aria-label="First date" value={swapA} onChange={(e) => setSwapA(e.target.value)} className="rounded-lg border border-line px-2 py-1.5 text-sm" />
          <Shuffle className="mb-2 h-4 w-4 text-muted" aria-hidden />
          <input type="date" aria-label="Second date" value={swapB} onChange={(e) => setSwapB(e.target.value)} className="rounded-lg border border-line px-2 py-1.5 text-sm" />
          <button type="button" disabled={busy || !swapA || !swapB} onClick={() => run(() => swapDuty(swapA, swapB))} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Swap
          </button>
        </div>
      </Card>

      <Card
        title={title}
        right={
          <div className="flex gap-1">
            <Link href={`/admin?tab=roster&m=${shiftMonth(month, -1)}`} aria-label="Previous month" className="rounded-full border border-line p-1 hover:bg-violet-50">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link href={`/admin?tab=roster&m=${shiftMonth(month, 1)}`} aria-label="Next month" className="rounded-full border border-line p-1 hover:bg-violet-50">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        }
      >
        <ul className="divide-y divide-line">
          {days.map((d) => (
            <li key={d.date} className={`flex items-center gap-2 py-1.5 text-sm ${d.date === today ? "rounded-lg bg-violet-50 px-1" : ""}`}>
              <span className="w-10 text-xs font-semibold text-muted">{weekdayShort(d.date)}</span>
              <span className="w-14 text-xs">{dayMonthShort(d.date)}</span>
              <Select
                size="sm"
                className="flex-1"
                ariaLabel={`Collector on ${d.date}`}
                value={d.exists ? (d.memberId ?? "none") : ""}
                disabled={busy}
                onChange={(v) => run(() => (v === "" ? clearDuty(d.date) : assignDuty(d.date, v === "none" ? null : v)))}
                options={[
                  { value: "", label: "Not set" },
                  { value: "none", label: "No collector this day" },
                  ...members.map((m) => ({ value: m.id, label: m.isActive ? m.name : `${m.name} (inactive)` })),
                ]}
              />
              {d.memberId && !name(d.memberId) && <span className="text-xs text-muted">?</span>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Codes({ run, busy }: { run: RunFn; busy: boolean }) {
  const [kind, setKind] = useState<"group" | "admin">("group");
  const [code, setCode] = useState("");
  const [confirmCode, setConfirmCode] = useState("");
  return (
    <Card title="Rotate a code">
      <p className="mb-4 text-sm text-muted">
        Changing a code signs out <strong>every other device</strong> immediately. Share the new code with the group yourself (e.g. in WhatsApp).
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (confirm(`Change the ${kind} code now?`))
            run(() => rotateCode(kind, code, confirmCode), () => {
              setCode("");
              setConfirmCode("");
            });
        }}
        className="space-y-3"
      >
        <div className="flex gap-2">
          {(["group", "admin"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${kind === k ? "bg-violet-600 text-white" : "border border-line"}`}>
              {k === "group" ? "Group code" : "Admin code"}
            </button>
          ))}
        </div>
        <input type="password" aria-label="New code" placeholder="New code (min 6 characters)" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="new-password" className="w-full rounded-xl border border-line px-3 py-2" />
        <input type="password" aria-label="Confirm new code" placeholder="Type it again" value={confirmCode} onChange={(e) => setConfirmCode(e.target.value)} autoComplete="new-password" className="w-full rounded-xl border border-line px-3 py-2" />
        <button type="submit" disabled={busy || code.length < 6} className="rounded-xl bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50">
          Change {kind} code
        </button>
      </form>
    </Card>
  );
}
