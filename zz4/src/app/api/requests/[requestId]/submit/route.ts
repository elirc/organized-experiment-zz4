/**
 * What this file does:
 * Submits a draft request, materializes its approval stages, and enqueues notifications.
 * What calls it:
 * src/components/requests/request-detail-panel.tsx.
 * What it calls:
 * src/lib/auth/session.ts and src/services/requestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Creating approval stages before validating the frozen template version referenced by the draft.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { requestService } from "@/services/requestService";

export async function POST(_: Request, context: { params: Promise<{ requestId: string }> }) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const { requestId } = await context.params;
    const result = await requestService.submitRequest(session, requestId);

    return result;
  });
}
