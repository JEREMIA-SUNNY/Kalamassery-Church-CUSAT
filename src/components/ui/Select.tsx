"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { useAnchor } from "./anchor";

export interface SelectOption {
  value: string;
  label: string;
  icon?: ReactNode;
  hint?: string;
}

/**
 * Accessible custom dropdown (combobox + listbox): keyboard arrows, Home/End,
 * type-ahead, Escape. The list renders in a portal so it is never clipped.
 * Pass `name` to submit the value with a form.
 */
export function Select({
  options,
  value,
  defaultValue = "",
  onChange,
  name,
  label,
  ariaLabel,
  placeholder = "Select…",
  disabled,
  size = "md",
  className = "",
}: {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  label?: ReactNode;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const uid = useId();
  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ s: "", t: 0 });
  const pos = useAnchor(btnRef, open, { estHeight: Math.min(320, options.length * 40 + 12) });

  const selected = options.find((o) => o.value === current);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openList = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setOpen(true);
  };
  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    if (value === undefined) setInner(o.value);
    onChange?.(o.value);
    setOpen(false);
    btnRef.current?.focus();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    const move: Record<string, () => void> = {
      ArrowDown: () => setActive((a) => Math.min(options.length - 1, a + 1)),
      ArrowUp: () => setActive((a) => Math.max(0, a - 1)),
      Home: () => setActive(0),
      End: () => setActive(options.length - 1),
      Enter: () => choose(active),
      " ": () => choose(active),
      Escape: () => setOpen(false),
    };
    if (move[e.key]) {
      e.preventDefault();
      move[e.key]!();
    } else if (e.key === "Tab") setOpen(false);
    else if (e.key.length === 1) {
      const now = Date.now();
      typed.current = { s: (now - typed.current.t < 600 ? typed.current.s : "") + e.key.toLowerCase(), t: now };
      const i = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.s));
      if (i >= 0) setActive(i);
    }
  };

  const pad = size === "sm" ? "px-3 py-1.5 text-sm" : "px-3.5 py-2.5 text-[15px]";

  return (
    <div className={className}>
      {label && (
        <span id={`${uid}-label`} className="mb-1.5 block text-sm font-semibold" onClick={() => btnRef.current?.focus()}>
          {label}
        </span>
      )}
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={btnRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-labelledby={label ? `${uid}-label ${uid}-value` : undefined}
        aria-label={label ? undefined : ariaLabel}
        aria-activedescendant={open ? `${uid}-opt-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKey}
        className={`group flex w-full items-center gap-2 rounded-xl border bg-white text-left shadow-sm shadow-violet-900/[0.03] transition outline-none ${pad} ${
          open ? "border-violet-400 ring-4 ring-violet-100" : "border-line hover:border-violet-300 focus-visible:border-violet-400 focus-visible:ring-4 focus-visible:ring-violet-100"
        } disabled:cursor-not-allowed disabled:opacity-60`}
      >
        {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
        <span id={`${uid}-value`} className={`min-w-0 flex-1 truncate ${selected ? "text-ink" : "text-muted"}`}>
          {selected?.label ?? placeholder}
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} className="shrink-0 text-muted group-hover:text-violet-600">
          <ChevronDown className="h-4 w-4" aria-hidden />
        </motion.span>
      </button>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && pos && (
              <motion.ul
                ref={listRef}
                id={`${uid}-list`}
                role="listbox"
                aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
                initial={{ opacity: 0, y: pos.placement === "below" ? -6 : 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 520, damping: 34 } }}
                exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
                style={{
                  position: "fixed",
                  left: pos.left,
                  width: Math.max(pos.width, 180),
                  ...(pos.placement === "below" ? { top: pos.top } : { bottom: window.innerHeight - pos.top }),
                  transformOrigin: pos.placement === "below" ? "top" : "bottom",
                }}
                className="z-[100] max-h-80 overflow-auto rounded-2xl border border-white/60 bg-white/90 p-1.5 shadow-2xl shadow-violet-900/15 ring-1 ring-violet-900/5 backdrop-blur-xl"
              >
                {options.map((o, i) => {
                  const isSel = o.value === current;
                  return (
                    <li
                      key={o.value}
                      id={`${uid}-opt-${i}`}
                      data-idx={i}
                      role="option"
                      aria-selected={isSel}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(i)}
                      className="relative flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-sm"
                    >
                      {i === active && (
                        <motion.span layoutId={`${uid}-hl`} className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-100 to-violet-50" transition={{ type: "spring", stiffness: 600, damping: 40 }} />
                      )}
                      {o.icon && <span className="relative shrink-0">{o.icon}</span>}
                      <span className="relative min-w-0 flex-1">
                        <span className={`block truncate ${isSel ? "font-semibold text-violet-800" : "text-ink"}`}>{o.label}</span>
                        {o.hint && <span className="block truncate text-xs text-muted">{o.hint}</span>}
                      </span>
                      {isSel && <Check className="relative h-4 w-4 shrink-0 text-violet-600" aria-hidden />}
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
