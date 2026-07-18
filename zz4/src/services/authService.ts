/**
 * What this file does:
 * Authenticates users against the database-backed password hash and returns the session payload stored in the cookie.
 * What calls it:
 * src/app/api/auth/login/route.ts.
 * What it calls:
 * src/repositories/userRepository.ts, bcryptjs, and src/services/auditLogService.ts.
 * One thing a junior engineer would likely get wrong:
 * Returning the entire user row after login, including the password hash, instead of a minimized session object.
 */
import bcrypt from "bcryptjs";

import { AuthenticationError } from "@/lib/http/errors";
import { auditLogService } from "@/services/auditLogService";
import { userRepository } from "@/repositories/userRepository";
import type { SessionDto } from "@/types/api";

export const authService = {
  async login(email: string, password: string): Promise<SessionDto> {
    const user = await userRepository.findByEmail(email);

    if (!user) {
      throw new AuthenticationError("Invalid email or password.");
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      throw new AuthenticationError("Invalid email or password.");
    }

    // ⚠️ SENIOR NOTE: Successful logins are audited because session creation is a privileged state transition, not just a UI convenience.
    await auditLogService.record({
      entityType: "SESSION",
      entityId: user.id,
      action: "session.login",
      actorId: user.id,
      metadata: { email: user.email },
    });

    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  },
};
