/**
 * What this file does:
 * Processes pending notification jobs behind a shared-secret worker endpoint.
 * What calls it:
 * External cron/worker automation or manual admin testing.
 * What it calls:
 * src/lib/validation/request-schemas.ts and src/services/notificationService.ts.
 * One thing a junior engineer would likely get wrong:
 * Exposing an unauthenticated worker endpoint that anyone can hit to process jobs or probe internal state.
 */
import { handleRoute } from "@/lib/http/responses";
import { AuthorizationError } from "@/lib/http/errors";
import { processNotificationsSchema } from "@/lib/validation/request-schemas";
import { notificationService } from "@/services/notificationService";
import { getDevSafeEnv } from "@/lib/utils/env";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const sharedSecret = request.headers.get("x-worker-secret");

    if (sharedSecret !== getDevSafeEnv("WORKER_SHARED_SECRET", "dev-worker-secret-change-me")) {
      throw new AuthorizationError("Invalid worker secret.");
    }

    const payload = processNotificationsSchema.parse(await request.json().catch(() => ({})));
    return notificationService.processPending(payload.limit);
  });
}
