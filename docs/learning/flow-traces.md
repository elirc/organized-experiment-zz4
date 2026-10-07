# Flow Traces

Each flow runs from a UI component through a hook and a route to a service and a repository. Paths are relative to the repository root, with source under `zz4/`. Exercises follow each flow.

---

## Flow 1: Create a draft request

1. `zz4/src/components/requests/request-create-form.tsx`:
   - the user picks a template;
   - the form refuses to continue if the template has no published version (`:46`);
   - it sends `templateVersionId: selectedTemplate.publishedVersionId` (`:58`) together with the dynamic `formData` rendered by `zz4/src/components/forms/dynamic-form-fields.tsx`.
2. `POST /api/requests` (`zz4/src/app/api/requests/route.ts:27-35`): session, then `draftRequestSchema`.
3. `requestService.createDraft` (`zz4/src/services/requestService.ts:154-189`): version and template match check, then runtime form validation, then `requestRepository.createDraft`, then the audit row.
4. The response is `{ requestId }`.

**Exercises**
- **Goal:** Find the gap between what the UI sends and what the API accepts.
  **Check:** The UI always sends the published version id (`request-create-form.tsx:58`). The API accepts **any** version of that template (`requestService.ts:94`), including DRAFT and ARCHIVED ones. Any caller who knows a draft version's id can use it, and `findPublishedTemplateVersion` (`zz4/src/repositories/requestTemplateRepository.ts:47-58`) is never called.
- **Goal:** Find where a `SELECT` answer is constrained.
  **Check:** `z.enum([firstOption, ...rest])` (`zz4/src/lib/validation/workflow-schemas.ts:156-165`).

---

## Flow 2: Submit a request into the workflow

1. The detail panel shows "Save draft" and "Submit for approval" only when `canEditDraft`, which in the UI is `status === "DRAFT" && session.userId === submitterId` (`zz4/src/components/requests/request-detail-panel.tsx:35`, `:174-181`).
2. `POST /api/requests/:id/submit`, then `submitRequest` (`requestService.ts:237-293`).
3. `buildWorkflowStages` (`zz4/src/lib/workflows/engine.ts:69-105`) filters and materializes the stages.
4. Transaction: stages, then status, then audit, then the outbox job.
5. The response is `{ requestId, stageCount }`.

**Exercises**
- **Goal:** Explain the difference between the UI rule and the server rule for who may submit.
  **Check:** The UI allows only the submitter (`request-detail-panel.tsx:35`). The server also allows admins (`zz4/src/lib/auth/guards.ts:71`). An admin can submit someone else's draft through the API but not through the UI.
- **Goal:** Count the stages for Alice's privileged access request.
  **Check:** The access template has Manager, plus Security when `requiresPrivilegedAccess == true` (`zz4/prisma/seed.ts:42-48`). With `true` there are 2 stages. Mary is resolved as the manager.

---

## Flow 3: An approver accepts the current stage

1. The detail panel shows Approve and Reject when `canActOnCurrentStage` (`request-detail-panel.tsx:36-41`, `:186-199`). That client-side check mirrors `canActOnStage`. The queue panel (`zz4/src/components/approvals/approval-queue-panel.tsx`) lists the items.
2. `POST /api/requests/:id/decisions`, then `decisionSchema`, then `approvalService.decideRequest` (`zz4/src/services/approvalService.ts:44-114`).
3. Permission, then `SUBMITTED`, then the first pending stage, then `canActOnStage`. Then a transaction: decision, then the stage status, then advance or finalize, then audit, then the outbox job.
4. The response is `{ requestId, action }`.

**Exercises**
- **Goal:** Find whether one approval satisfies a stage configured with `minApprovals: 2`.
  **Check:** Yes. `markStageApproved` runs on the first APPROVE (`approvalService.ts:82`), and `minApprovals` is never read after it is stored (`zz4/src/repositories/approvalRepository.ts:26`).
- **Goal:** Find what happens to Security's queue when Mary rejects Alice's privileged request.
  **Check:** `finalizeRequest("REJECTED")` leaves the Security stage `PENDING` (`approvalService.ts:78-80`). `findQueueForActor` still returns it for Sam (`approvalRepository.ts:45-60`). If Sam clicks Approve, he gets 409 "Only submitted requests can be decided."

---

## Flow 4: An unauthorized employee requests the approval queue

1. `zz4/src/app/approvals/page.tsx:6` calls `requirePagePermission("VIEW_APPROVAL_QUEUE")`, which redirects an employee to `/dashboard` (`guards.ts:95-103`).
2. A direct `GET /api/approvals/queue` goes to `listQueue`, then `assertPermission`, which throws `AuthorizationError`.
3. `handleRoute` returns **403** `{ error: "FORBIDDEN", ... }`.

**Exercises**
- **Goal:** Find the other page that is guarded by a permission.
  **Check:** `zz4/src/app/admin/templates/page.tsx:6` uses `MANAGE_TEMPLATES`. Every other page uses only `requirePageSession`.

---

## Flow 5: The worker drains the notification outbox

1. An external caller sends `POST /api/worker/notifications` with an `x-worker-secret` header (`zz4/src/app/api/worker/notifications/route.ts:17-28`). No session is involved.
2. The body is parsed with `processNotificationsSchema`: `limit` is 1-50, default 20 (`zz4/src/lib/validation/request-schemas.ts:56-58`). A missing or invalid JSON body becomes `{}` through `.catch(() => ({}))` (`:25` of the route).
3. `notificationService.processPending(limit)` (`zz4/src/services/notificationService.ts:66-96`):
   - `listPending` returns PENDING jobs, oldest first;
   - for each job, `markProcessing` sets PROCESSING and increments `attempts`. Then `markSent` and a `notification.sent` audit row that carries `recipientHint: submitter.email`. On a throw, it calls `markFailed`.
4. The response is `{ processedCount, jobs }`.

**Exercises**
- **Goal:** Explain why two workers can double-send.
  **Check:** `listPending` and `markProcessing` are separate, unconditional queries (`zz4/src/repositories/notificationJobRepository.ts:33-57`). Two workers can both list the same PENDING job, and both mark it. The code's own comment admits this (`notificationService.ts:71-72`).
- **Goal:** Find what actually gets "sent".
  **Check:** Nothing. `markSent` runs right after `markProcessing`, with no provider call (`:75-77`). FAILED is only reachable if the database write itself throws, and no code path retries FAILED or stuck PROCESSING jobs.
