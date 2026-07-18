import { ApprovalQueuePanel } from "@/components/approvals/approval-queue-panel";
import { AppShell } from "@/components/layout/app-shell";
import { requirePagePermission } from "@/lib/auth/guards";

export default async function ApprovalsPage() {
  const session = await requirePagePermission("VIEW_APPROVAL_QUEUE");

  return (
    <AppShell session={session}>
      <ApprovalQueuePanel />
    </AppShell>
  );
}
