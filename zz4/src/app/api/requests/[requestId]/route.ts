/**
 * What this file does:
 * Returns request detail for authorized viewers and updates draft requests for the submitter.
 * What calls it:
 * src/hooks/useRequestDetail.ts and src/components/requests/request-detail-panel.tsx.
 * What it calls:
 * src/lib/auth/session.ts, src/lib/validation/request-schemas.ts, and src/services/requestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Allowing PATCH on any request status, which makes already-submitted audit records mutable.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { updateDraftRequestSchema } from "@/lib/validation/request-schemas";
import { requestService } from "@/services/requestService";

export async function GET(_: Request, context: { params: Promise<{ requestId: string }> }) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const { requestId } = await context.params;
    const requestDetail = await requestService.getRequestById(session, requestId);

    return { request: requestDetail };
  });
}

export async function PATCH(request: Request, context: { params: Promise<{ requestId: string }> }) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const { requestId } = await context.params;
    const payload = updateDraftRequestSchema.parse({
      ...(await request.json()),
      requestId,
    });
    const updated = await requestService.updateDraft(session, payload);

    return updated;
  });
}
