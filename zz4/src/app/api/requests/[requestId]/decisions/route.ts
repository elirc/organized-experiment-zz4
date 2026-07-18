/**
 * What this file does:
 * Records an approval or rejection against the current stage of a submitted request.
 * What calls it:
 * src/components/approvals/approval-queue-panel.tsx and src/components/requests/request-detail-panel.tsx.
 * What it calls:
 * src/lib/validation/request-schemas.ts, src/lib/auth/session.ts, and src/services/approvalService.ts.
 * One thing a junior engineer would likely get wrong:
 * Not checking that the stage being decided is still pending, which creates double-approval race bugs.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { decisionSchema } from "@/lib/validation/request-schemas";
import { approvalService } from "@/services/approvalService";

export async function POST(request: Request, context: { params: Promise<{ requestId: string }> }) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const { requestId } = await context.params;
    const payload = decisionSchema.parse(await request.json());
    const result = await approvalService.decideRequest(session, requestId, payload);

    return result;
  });
}
