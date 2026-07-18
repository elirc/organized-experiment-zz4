/**
 * What this file does:
 * Returns the current signed-in session so client hooks can bootstrap UI state without duplicating cookie parsing.
 * What calls it:
 * src/hooks/useSession.ts.
 * What it calls:
 * src/lib/auth/session.ts and src/lib/http/responses.ts.
 * One thing a junior engineer would likely get wrong:
 * Returning sensitive cookie material instead of the minimized session payload.
 */
import { getServerSession } from "@/lib/auth/session";
import { handleRoute } from "@/lib/http/responses";

export async function GET() {
  return handleRoute(async () => {
    const session = await getServerSession();
    return { session };
  });
}
