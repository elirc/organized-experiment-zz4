import { AppShell } from "@/components/layout/app-shell";
import { RequestListPanel } from "@/components/requests/request-list-panel";
import { requirePageSession } from "@/lib/auth/guards";

export default async function RequestsPage() {
  const session = await requirePageSession();

  return (
    <AppShell session={session}>
      <RequestListPanel />
    </AppShell>
  );
}
