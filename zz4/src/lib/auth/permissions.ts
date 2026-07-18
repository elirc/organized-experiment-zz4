/**
 * What this file does:
 * Centralizes role-to-permission mapping so the UI, routes, and services all share one authorization vocabulary.
 * What calls it:
 * src/lib/auth/guards.ts, src/services/requestService.ts, src/services/requestTemplateService.ts, and server components that tailor navigation.
 * What it calls:
 * Prisma Role enum values from @prisma/client.
 * One thing a junior engineer would likely get wrong:
 * Duplicating role checks inline in pages and handlers, which drifts over time and creates invisible authorization gaps.
 */
import type { Role } from "@prisma/client";

export const PERMISSIONS = {
  CREATE_REQUEST: "CREATE_REQUEST",
  VIEW_OWN_REQUESTS: "VIEW_OWN_REQUESTS",
  VIEW_APPROVAL_QUEUE: "VIEW_APPROVAL_QUEUE",
  DECIDE_ASSIGNED_APPROVALS: "DECIDE_ASSIGNED_APPROVALS",
  VIEW_ADMIN_SURFACES: "VIEW_ADMIN_SURFACES",
  MANAGE_TEMPLATES: "MANAGE_TEMPLATES",
  VIEW_ALL_REQUESTS: "VIEW_ALL_REQUESTS",
  PROCESS_NOTIFICATION_JOBS: "PROCESS_NOTIFICATION_JOBS",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const rolePermissionMap: Record<Role, Permission[]> = {
  EMPLOYEE: [PERMISSIONS.CREATE_REQUEST, PERMISSIONS.VIEW_OWN_REQUESTS],
  MANAGER: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  SECURITY: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  PROCUREMENT: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  HR: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  COMPLIANCE: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  IT: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
  ],
  ADMIN: [
    PERMISSIONS.CREATE_REQUEST,
    PERMISSIONS.VIEW_OWN_REQUESTS,
    PERMISSIONS.VIEW_APPROVAL_QUEUE,
    PERMISSIONS.DECIDE_ASSIGNED_APPROVALS,
    PERMISSIONS.VIEW_ADMIN_SURFACES,
    PERMISSIONS.MANAGE_TEMPLATES,
    PERMISSIONS.VIEW_ALL_REQUESTS,
    PERMISSIONS.PROCESS_NOTIFICATION_JOBS,
  ],
};

export function hasPermission(role: Role, permission: Permission) {
  return rolePermissionMap[role].includes(permission);
}

export function isOperationalRole(role: Role) {
  return role !== "EMPLOYEE";
}
