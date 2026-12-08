import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { ExportProvider } from "@/components/ExportModal";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import { getDb } from "@/db";
import { getSettings, isMember } from "@/lib/auth";
import { env } from "@/lib/env";
import { listMembers } from "@/lib/roster";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // The proxy only checks the cookie signature; this also checks it against the current code.
  if (!(await isMember())) redirect("/gate");
  const [settings, members] = await Promise.all([getSettings(), listMembers(getDb(), true)]);
  return (
    <ExportProvider>
      <AppShell groupName={settings?.groupName ?? "Prayer Group"}>
        {env.vapidPublic && (
          <NotificationPrompt vapidPublicKey={env.vapidPublic} members={members.map((m) => ({ id: m.id, name: m.name }))} />
        )}
        {children}
      </AppShell>
    </ExportProvider>
  );
}
