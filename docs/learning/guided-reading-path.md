# Guided Reading Path

Twelve stops. Paths are relative to the repository root, and the source is under `zz4/`. Each stop ends with a **Check** you can answer from the file. Most files open with a "What this file does / ... / junior mistake" header and contain `⚠️ SENIOR NOTE` comments. Treat those as claims to verify against the code.

## Step 1: `zz4/src/app/api/requests/route.ts`
**Why read this:** It shows the route pattern at its smallest.
**What to look for:** `GET` (`:16-25`) and `POST` (`:27-35`). Each one is `handleRoute`, then `requireServerSession`, then a Zod parse, then a service call.
**What to trace:** `request-schemas.ts`, `requestService.listRequests`, `requestService.createDraft`.
**What a junior would likely miss:** The route does no authorization beyond "logged in". All other checks live in services. Also, category comes from the template inside the service, never from the client.
**Check:** Find the status code a successful create returns. Answer: 200, because `handleRoute` always uses `NextResponse.json(result)` (`zz4/src/lib/http/responses.ts:21`).

## Step 2: `zz4/src/lib/auth/session.ts`
**Why read this:** Every authenticated request starts here.
**What to look for:**
- `createSignedSessionToken`: HS256 with a 12-hour `exp` (`:32-38`);
- `persistSessionCookie` (`:45-56`);
- `getServerSession`, which fails closed (`:63-78`).
**What to trace:** The login route, `guards.ts`, and every API route.
**What a junior would likely miss:** The role lives inside the token, so changing a user's role in the database has no effect until they log in again.
**Check:** Find the secret fallback. Answer: `"dev-only-secret-change-me"` (`:29`).

## Step 3: `zz4/src/lib/auth/permissions.ts`
**Why read this:** It is the RBAC map.
**What to look for:** `PERMISSIONS` (`:13-22`) and `rolePermissionMap` (`:26-74`). Six of the eight roles have identical permissions.
**What to trace:** `guards.ts`, `requestService.ts:128`, `dashboardService`.
**What a junior would likely miss:** Permissions decide *whether* a role may approve anything. Which stage a person may approve comes from `canActOnStage`.
**Check:** List the permissions that are never checked. Answer: `CREATE_REQUEST`, `VIEW_OWN_REQUESTS`, `VIEW_ADMIN_SURFACES`, `PROCESS_NOTIFICATION_JOBS`.

## Step 4: `zz4/src/lib/auth/guards.ts`
**Why read this:** Permission checks and entity-aware checks are kept in one module.
**What to look for:** `assertPermission` (`:34-38`), `canAccessRequest` (`:40-62`), `canEditDraft` (`:70-72`), `canActOnStage` (`:74-83`), and the page guards (`:85-103`).
**What to trace:** `requestService` and `approvalService`, plus the approvals and admin pages.
**What a junior would likely miss:** Viewing, editing, and deciding are three different rules. None of them stops a submitter from approving their own request.
**Check:** Find the admin bypass in draft editing. Answer: `|| hasPermission(session.role, "VIEW_ALL_REQUESTS")` (`:71`).

## Step 5: `zz4/src/lib/validation/workflow-schemas.ts`
**Why read this:** Admin-authored JSON becomes typed configuration here.
**What to look for:**
- `fieldDefinitionSchema`, where SELECT requires options (`:27-51`);
- `workflowStageDefinitionSchema`, where ROLE requires a role and MANAGER forbids one (`:59-83`);
- duplicate-key detection (`:85-103`);
- `buildFormDataSchema` (`:115-175`).
**What to trace:** `requestTemplateService` (on save) and `requestService` (on draft and submit).
**What a junior would likely miss:** Conditions are not checked against the form's fields here. That check runs only at submit time in the engine.
**Check:** Find what a `DATE` field validates. Answer: only that it is a string. There is no date parsing (`:123-136`).

## Step 6: `zz4/src/lib/workflows/engine.ts`
**Why read this:** It turns configuration into approver stages.
**What to look for:** `evaluateCondition` (`:38-53`), `applies` (`:65-67`), and `buildWorkflowStages` (`:69-105`).
**What to trace:** It is called only from `requestService.submitRequest` (`zz4/src/services/requestService.ts:258`).
**What a junior would likely miss:** `sequence` is renumbered after filtering (`:88`), so a skipped stage leaves no gap.
**Check:** Find the two 409s that come from the engine for valid templates. Answer: no manager (`:83-85`) and no applicable stage (`:100-102`).

## Step 7: `zz4/src/services/requestService.ts`
**Why read this:** It is the main aggregate service.
**What to look for:** `loadTemplateVersionForDraft` (`:91-99`), `validateFormData` (`:101-113`), `createDraft`, `updateDraft`, and `submitRequest` (`:237-293`).
**What a junior would likely miss:** The version status is never checked, and `updateDraft` can switch templates without updating `category`.
**Check:** Find where form data is re-validated at submit time. Answer: `:256`.

## Step 8: `zz4/src/repositories/requestRepository.ts`
**Why read this:** It shows scoping inside the query.
**What to look for:** `listVisibleRequests` (`:17-60`), the deep `findById` include (`:62-94`), and the unconditional updates (`:142-168`).
**What a junior would likely miss:** The list include takes only the first pending stage (`:53-57`). The detail include takes every stage plus its decisions and audit logs.
**Check:** Find the write methods that do not guard on the current status. Answer: `submitRequest`, `finalizeRequest`, and `advanceCurrentStage` all update by `id` only.

## Step 9: `zz4/src/services/approvalService.ts`
**Why read this:** It owns the SUBMITTED to APPROVED or REJECTED transition.
**What to look for:** `listQueue` (`:23-42`) and `decideRequest` (`:44-114`).
**What a junior would likely miss:** On rejection, the remaining stages stay `PENDING`.
**Check:** Find the error class used when the caller is not assigned. Answer: `ConflictError` (`:64`), which is a 409, not a 403.

## Step 10: `zz4/src/services/requestTemplateService.ts`
**Why read this:** It shows how config is versioned.
**What to look for:** `createTemplateVersion` (`:50-126`), including the `max + 1` version number (`:79`), and `publishVersion` (`:128-158`).
**What a junior would likely miss:** `publishVersion` publishes any version id, including an archived one or one that belongs to another template, because the route's `[templateId]` parameter is ignored.
**Check:** Find the line that archives previous versions. Answer: `archivePublishedVersions` at `:138`.

## Step 11: `zz4/src/services/notificationService.ts`
**Why read this:** It is a compact outbox.
**What to look for:** Both enqueue methods use the caller's `db` (`:16-64`). `processPending` (`:66-96`) does not.
**What a junior would likely miss:** Enqueueing is transactional with the business change. Draining the queue is not leased or locked.
**Check:** Find the PII in audit metadata. Answer: `recipientHint: job.request.submitter.email` (`:83`).

## Step 12: `zz4/src/components/requests/request-detail-panel.tsx`
**Why read this:** It shows how the frontend reflects backend rules.
**What to look for:** `canEditDraft` (`:35`) and `canActOnCurrentStage` (`:36-41`), the save and submit buttons (`:174-181`), and the decision buttons (`:186-199`).
**What a junior would likely miss:** These are affordances only. The server re-checks everything, and in one case allows more than the UI does (admins editing drafts).
**Check:** Compare `canActOnCurrentStage` with `canActOnStage` (`guards.ts:74-83`). They match, except that the UI also requires `status === "SUBMITTED"`, which the server checks separately (`approvalService.ts:53`).
