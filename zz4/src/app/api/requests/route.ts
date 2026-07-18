/**
 * What this file does:
 * Lists visible requests for the current user and creates new draft requests.
 * What calls it:
 * src/hooks/useRequests.ts and src/components/requests/request-create-form.tsx.
 * What it calls:
 * src/lib/auth/session.ts, src/lib/validation/request-schemas.ts, and src/services/requestService.ts.
 * One thing a junior engineer would likely get wrong:
 * Trusting client-supplied visibility filters without re-applying server-side access rules.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { draftRequestSchema, requestListQuerySchema } from "@/lib/validation/request-schemas";
import { requestService } from "@/services/requestService";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const { searchParams } = new URL(request.url);
    const filters = requestListQuerySchema.parse(Object.fromEntries(searchParams.entries()));
    const requests = await requestService.listRequests(session, filters);

    return { requests };
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const payload = draftRequestSchema.parse(await request.json());
    const created = await requestService.createDraft(session, payload);

    return created;
  });
}
