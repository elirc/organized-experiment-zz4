/**
 * What this file does:
 * Publishes the requested template version and archives the previous published version.
 * What calls it:
 * src/components/admin/template-admin-panel.tsx.
 * What it calls:
 * src/lib/auth/session.ts, src/lib/validation/request-schemas.ts, and src/services/requestTemplateService.ts.
 * One thing a junior engineer would likely get wrong:
 * Trusting the `[templateId]` URL segment alone instead of validating the actual `versionId` being published.
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { publishTemplateVersionSchema } from "@/lib/validation/request-schemas";
import { requestTemplateService } from "@/services/requestTemplateService";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const payload = publishTemplateVersionSchema.parse(await request.json());
    const result = await requestTemplateService.publishVersion(session, payload.versionId);

    return result;
  });
}
