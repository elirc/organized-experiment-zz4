# Concepts Demonstrated

Paths are relative to the repository root, with source under `zz4/`. Each concept covers where to look, how it works here, the risk if it is done badly, where this code falls short, and a **Check**.

## Service layer
**Where to look:** `zz4/src/services/requestService.ts` (`submitRequest`, `:237-293`) and `zz4/src/services/approvalService.ts` (`decideRequest`, `:44-114`).
**How it works:** Services take a `SessionUser` plus input. They perform authorization, validation against stored config, and the transaction. Routes only authenticate and parse.
**Risk if wrong:** Rules end up scattered across routes and UI.
**Where it falls short:** The guards read state before the transaction, and the writes inside do not re-check it.
**Check:** Find the service method that does both authorization and a transaction. Answer: `decideRequest`, with the permission check at `:45`, `canActOnStage` at `:63`, and the transaction at `:67`.

## Repository pattern with an optional transaction client
**Where to look:** Every repository method ends with `db: DbClient = prisma`. For example, `zz4/src/repositories/approvalRepository.ts:17`.
**How it works:** Services pass `tx` inside `prisma.$transaction(async (tx) => ...)`. Omitting it falls back to the global client.
**Where it falls short:** Defaulting to the global client makes it easy to forget `tx`. `createDraft`'s audit call is an example of a write that runs outside any transaction.
**Check:** In `submitRequest`, confirm all four writes receive `tx` (`requestService.ts:268-286`).

## Zod validation boundary, including runtime-built schemas
**Where to look:**
- `zz4/src/lib/validation/request-schemas.ts` for request shapes;
- `zz4/src/lib/validation/workflow-schemas.ts` for admin JSON;
- `buildFormDataSchema` (`:115-175`), which builds a Zod object from each stored form definition.
**Where it falls short:**
- DATE fields are plain strings.
- Condition and field compatibility is not checked when a template is saved.
- `createTemplateSchema` types `formDefinition` and `workflowDefinition` as `z.unknown()` (`request-schemas.ts:48-49`). The real validation happens in the service, so the route schema alone never rejects bad config.
**Check:** Find what an unknown key in `formData` becomes. Answer: it is dropped, because `z.object` strips unknown keys by default.

## Auth and session flow
**Where to look:** `zz4/src/lib/auth/session.ts`.
**How it works:** A stateless HS256 JWT with a 12-hour expiry. Every verification error fails closed to `null`.
**Where it falls short:** Roles go stale, logout does not revoke, and the secret has a default.
**Check:** Find the claim that carries the role. Answer: the JWT payload is the whole `SessionUser` object (`:32-33`), so `role` is in it.

## Role-based access control
**Where to look:** `rolePermissionMap` (`zz4/src/lib/auth/permissions.ts:26-74`).
**Where it falls short:**
- Four permissions are declared but never enforced.
- One check (`listTemplates`) compares the role string directly instead of a permission (`zz4/src/services/requestTemplateService.ts:45`).
**Check:** Explain why `MANAGER` and `SECURITY` have identical permissions but approve different things. Answer: permissions gate *whether* someone may decide at all. `canActOnStage` decides *which* stages.

## Entity-aware authorization
**Where to look:** `canAccessRequest`, `canEditDraft`, `canActOnStage` (`zz4/src/lib/auth/guards.ts:40-83`), mirrored for lists in `listVisibleRequests` (`zz4/src/repositories/requestRepository.ts:31-46`).
**Where it falls short:** There is no rule that a submitter may not approve their own request.
**Check:** Write the predicate that would block self-approval, and name the file where you would add it.

## Status and state transitions
**Where to look:** `submitRequest` (DRAFT to SUBMITTED) and `decideRequest` (stage PENDING to APPROVED or REJECTED; request to APPROVED or REJECTED).
**Where it falls short:**
- Downstream stages stay PENDING after a rejection.
- `CANCELLED` and `SKIPPED` exist in the enums but are unreachable.
- `minApprovals` is ignored.
**Check:** After Mary rejects, count the requests in Sam's queue and in his dashboard "awaiting approval" count (`requestRepository.ts:181-190`).

## Dynamic forms and versioned configuration
**Where to look:**
- `TemplateVersion` (`zz4/prisma/schema.prisma:108-123`);
- `createTemplateVersion` and `publishVersion`;
- `zz4/src/components/forms/dynamic-form-fields.tsx`.
**How it works:** Each save creates a new version. Publishing archives the previous one. Requests pin a version, and stages are materialized from it.
**Where it falls short:** Requests can pin unpublished versions, and `publishVersion` does not check which template or status the version has.
**Check:** Find the guarantee that two versions are never published at once. Answer: `archivePublishedVersions` followed by `publishVersion` in one transaction (`requestTemplateService.ts:131-157`). The database has no partial unique index to enforce it.

## Workflow routing logic
**Where to look:** `zz4/src/lib/workflows/engine.ts`.
**How it works:** Conditions are AND-ed per stage. Stages that apply are kept in order and renumbered. Manager stages resolve to the submitter's `managerId`, and role stages store the role.
**Check:** Find whether a stage can list conditions combined with OR. Answer: no. `applies` uses `every` (`:65-67`).

## Audit logging
**Where to look:** `auditLogService.record` (`zz4/src/services/auditLogService.ts:16-30`) and its callers.
**How it works:** Free-text `action` values: `session.login`, `request.draft_created`, `request.draft_updated`, `request.submitted`, `request.stage_approve`, `request.stage_reject`, `template.version_created`, `template.version_published`, `notification.enqueued`, and `notification.sent`.
**Where it falls short:**
- Audit rows cascade-delete with their request.
- The request detail API returns full audit metadata, including notification emails, to everyone who can view the request (`requestService.ts:81-87`).
**Check:** Find the action whose name is built from input. Answer: `` `request.stage_${input.action.toLowerCase()}` `` (`approvalService.ts:97`).

## Background job design (outbox)
**Where to look:** `zz4/src/services/notificationService.ts`, `zz4/src/repositories/notificationJobRepository.ts`, `zz4/src/app/api/worker/notifications/route.ts`.
**How it works:** Jobs are inserted in the same transaction as the business change. A secret-protected endpoint drains them.
**Where it falls short:** No lease, no retry, no real delivery, and a default secret compared with `!==`.

## Multi-tenancy readiness
**Where to look:** The final section of `docs/architecture/auth-and-permissions.md`.
**Check:** List every globally unique column that would need tenant scoping. Answer: `User.email`, `RequestTemplate.key`, `Request.requestNumber`.
