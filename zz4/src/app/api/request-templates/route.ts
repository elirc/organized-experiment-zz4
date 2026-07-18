/**
 * What this file does:
 * Lists available templates and lets admins create a new template version.
 * What calls it:
 * src/hooks/useTemplates.ts and src/components/admin/template-admin-panel.tsx.
 * What it calls:
 * src/lib/auth/session.ts, src/lib/validation/request-schemas.ts, and src/services/requestTemplateService.ts.
 * One thing a junior engineer would likely get wrong:
 * Skipping definition validation on POST because the payload "already came from our admin UI."
 */
import { requireServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { createTemplateSchema } from "@/lib/validation/request-schemas";
import { requestTemplateService } from "@/services/requestTemplateService";

export async function GET() {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const templates = await requestTemplateService.listTemplates(session);

    return { templates };
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const session = await requireServerSession();
    const payload = createTemplateSchema.parse(await request.json());
    const result = await requestTemplateService.createTemplateVersion(session, payload);

    return result;
  });
}
