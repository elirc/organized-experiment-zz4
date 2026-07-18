/**
 * What this file does:
 * Clears the session cookie so the browser is no longer authenticated.
 * What calls it:
 * src/components/layout/app-shell.tsx logout button.
 * What it calls:
 * src/lib/auth/session.ts and src/lib/http/responses.ts.
 * One thing a junior engineer would likely get wrong:
 * Forgetting to make logout idempotent, which creates inconsistent UI after the cookie is already gone.
 */
import { clearSessionCookie } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";

export async function POST() {
  return handleRoute(async () => {
    await clearSessionCookie();
    return { success: true };
  });
}
