import { AppShell } from "@/components/layout/app-shell";
import { RequestDetailPanel } from "@/components/requests/request-detail-panel";
import { requirePageSession } from "@/lib/auth/guards";

export default async function RequestDetailPage({ params }: { params: Promise<{ requestId: string }> }) {
  const session = await requirePageSession();
  const { requestId } = await params;

  return (
    <AppShell session={session}>
      <RequestDetailPanel requestId={requestId} />
    </AppShell>
  );
}
