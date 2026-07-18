/**
 * What this file does:
 * Signs, verifies, reads, and clears the session cookie used by both API handlers and server-rendered pages.
 * What calls it:
 * src/services/authService.ts, API routes under src/app/api/auth/*, and page guards in src/lib/auth/guards.ts.
 * What it calls:
 * jose for JWT signing/verification and next/headers cookies() for cookie access.
 * One thing a junior engineer would likely get wrong:
 * Trusting raw cookie values without signature verification, which turns role checks into a client-side editable field.
 */
import { type Role } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

import { AuthenticationError } from "@/lib/http/errors";
import { getDevSafeEnv } from "@/lib/utils/env";

export const SESSION_COOKIE_NAME = "irp_session";

export type SessionUser = {
  userId: string;
  email: string;
  name: string;
  role: Role;
};

const jwtSecret = new TextEncoder().encode(
  // This fallback keeps local setup simple, but production must set AUTH_SECRET explicitly.
  getDevSafeEnv("AUTH_SECRET", "dev-only-secret-change-me"),
);

export async function createSignedSessionToken(session: SessionUser) {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(jwtSecret);
}

export async function verifySignedSessionToken(token: string) {
  const verified = await jwtVerify<SessionUser>(token, jwtSecret);
  return verified.payload;
}

export async function persistSessionCookie(session: SessionUser) {
  const token = await createSignedSessionToken(session);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getServerSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    return await verifySignedSessionToken(token);
  } catch {
    // ⚠️ SENIOR NOTE: Invalid signatures should fail closed and look identical to a missing session.
    // Returning a "best effort" decoded token here would turn authentication into user-controlled input.
    return null;
  }
}

export async function requireServerSession() {
  const session = await getServerSession();

  if (!session) {
    throw new AuthenticationError();
  }

  return session;
}
