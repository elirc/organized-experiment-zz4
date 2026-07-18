/**
 * What this file does:
 * Validates login input, authenticates the user, and persists the signed session cookie.
 * What calls it:
 * src/components/forms/login-form.tsx posts credentials here.
 * What it calls:
 * src/lib/validation/auth-schemas.ts, src/services/authService.ts, and src/lib/auth/session.ts.
 * One thing a junior engineer would likely get wrong:
 * Setting the cookie before authentication succeeds, which creates a session fixation bug.
 */
import { loginSchema } from "@/lib/validation/auth-schemas";
import { persistSessionCookie } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";
import { authService } from "@/services/authService";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const payload = loginSchema.parse(await request.json());
    const session = await authService.login(payload.email, payload.password);
    await persistSessionCookie(session);

    return { session };
  });
}
