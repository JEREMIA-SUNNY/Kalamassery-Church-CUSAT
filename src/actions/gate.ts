"use server";

import { redirect } from "next/navigation";
import { clearSession } from "@/lib/auth";

// Entering the group code is handled by the plain-form route at /gate/enter.

export async function leaveGroup(): Promise<void> {
  await clearSession("admin");
  await clearSession("member");
  redirect("/gate");
}
