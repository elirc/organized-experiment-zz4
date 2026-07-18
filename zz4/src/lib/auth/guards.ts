/**
 * What this file does:
 * Provides reusable authorization guards for API handlers, services, and server-rendered pages.
 * What calls it:
 * API routes in src/app/api/*, services in src/services/*, and page components under src/app/*.
 * What it calls:
 * src/lib/auth/session.ts for session lookup and src/lib/auth/permissions.ts for centralized permission checks.
 * One thing a junior engineer would likely get wrong:
 * Checking only the parent entity's ownership and forgetting that approval-stage visibility is a second path to access.
 */
import type { ApprovalActorKind, RequestStageStatus, Role } from "@prisma/client";
import { redirect } from "next/navigation";

import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { getServerSession, requireServerSession, type SessionUser } from "@/lib/auth/session";
import { AuthorizationError } from "@/lib/http/errors";

type RequestAccessShape = {
  submitterId: string;
  stages: Array<{
    actorKind: ApprovalActorKind;
    requiredRole: Role | null;
    resolvedApproverId: string | null;
    status: RequestStageStatus;
  }>;
};

export async function requireSessionWithPermission(permission: Permission) {
  const session = await requireServerSession();
  assertPermission(session, permission);
  return session;
}

export function assertPermission(session: SessionUser, permission: Permission) {
  if (!hasPermission(session.role, permission)) {
    throw new AuthorizationError();
  }
}

export function canAccessRequest(session: SessionUser, request: RequestAccessShape) {
  if (hasPermission(session.role, "VIEW_ALL_REQUESTS")) {
    return true;
  }

  if (request.submitterId === session.userId) {
    return true;
  }

  return request.stages.some((stage) => {
    if (stage.status !== "PENDING") {
      return false;
    }

    // ⚠️ SENIOR NOTE: Approval visibility is limited to pending stages only.
    // If historical stages remained access paths forever, old approvers would keep unnecessary read access indefinitely.
    if (stage.actorKind === "MANAGER" && stage.resolvedApproverId === session.userId) {
      return true;
    }

    return stage.actorKind === "ROLE" && stage.requiredRole === session.role;
  });
}

export function assertRequestAccess(session: SessionUser, request: RequestAccessShape) {
  if (!canAccessRequest(session, request)) {
    throw new AuthorizationError("You cannot view this request.");
  }
}

export function canEditDraft(session: SessionUser, submitterId: string, status: string) {
  return status === "DRAFT" && (submitterId === session.userId || hasPermission(session.role, "VIEW_ALL_REQUESTS"));
}

export function canActOnStage(
  session: SessionUser,
  stage: { actorKind: ApprovalActorKind; resolvedApproverId: string | null; requiredRole: Role | null },
) {
  if (stage.actorKind === "MANAGER") {
    return stage.resolvedApproverId === session.userId;
  }

  return stage.requiredRole === session.role;
}

export async function requirePageSession() {
  const session = await getServerSession();

  if (!session) {
    redirect("/login");
  }

  return session;
}

export async function requirePagePermission(permission: Permission) {
  const session = await requirePageSession();

  if (!hasPermission(session.role, permission)) {
    redirect("/dashboard");
  }

  return session;
}
