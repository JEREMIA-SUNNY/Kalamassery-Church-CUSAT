"use client";

import { useActionState } from "react";
import { adminLogin, type ActionResult } from "@/actions/admin";

export function AdminLogin() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(adminLogin, { ok: false });
  return (
    <form action={action} className="mt-6 rounded-3xl border border-line bg-white p-6 shadow-sm">
      <label htmlFor="admin-code" className="text-sm font-semibold">
        Admin code
      </label>
      <input
        id="admin-code"
        name="code"
        type="password"
        required
        autoComplete="off"
        className="mt-2 w-full rounded-xl border border-line px-4 py-3 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      />
      {state.error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="mt-5 w-full rounded-xl bg-violet-600 px-4 py-3 font-semibold text-white hover:bg-violet-700 disabled:opacity-60">
        {pending ? "Checking…" : "Unlock admin"}
      </button>
    </form>
  );
}
