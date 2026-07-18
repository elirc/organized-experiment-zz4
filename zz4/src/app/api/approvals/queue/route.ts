/**
 * What this file does:
 * Returns the approval queue for the current reviewer based on manager assignment or operational role.
 * What calls it:
 * src/hooks/useApprovalQueue.ts.
 * What it calls:
 * src/lib/auth/session.ts and src/services/approvalService.ts.
 * One thing a junior engineer would likely get wrong:
 * Returning every pending stage and assuming the UI will filter it later.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { approvalService } from "@/services/approvalService";

export async function GET() {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const approvals = await approvalService.listQueue(session);

    return { approvals };
  });
}
