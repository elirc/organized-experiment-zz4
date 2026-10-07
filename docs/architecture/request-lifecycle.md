# Request Lifecycle

Four requests traced through the code. All paths are relative to the repository root.

Every handler wraps its body in `handleRoute` (`zz4/src/lib/http/responses.ts:18-34`):
- **Success** returns the handler's return value as JSON with status **200**, including creates. There is no 201 anywhere.
- **Errors** go through `normalizeError` (`:6-16`):
  - a `ZodError` becomes `ValidationBoundaryError` (400, `VALIDATION_ERROR`, with `error.flatten()` as `details`);
  - an `AppError` passes through unchanged;
  - anything else becomes a 500 `INTERNAL_SERVER_ERROR`, **without being logged**.
- **Error body:** `{ error: code, message, details }`.

---

## Request 1: Create a draft purchase request

`POST /api/requests` with `{ title, summary?, templateId, templateVersionId, subjectUserId?, formData }`

1. `zz4/src/app/api/requests/route.ts:27-35` runs `requireServerSession()`, which turns a missing or invalid JWT into a 401 (`zz4/src/lib/auth/session.ts:80-88`).
2. `draftRequestSchema.parse` (`zz4/src/lib/validation/request-schemas.ts:19-26`):
   - `title` must be 5-120 characters;
   - the template ids and `subjectUserId` must be cuids;
   - `formData` is any record.
3. `requestService.createDraft` (`zz4/src/services/requestService.ts:154-189`):
   - `loadTemplateVersionForDraft` (`:91-99`) loads the version by id and requires `version.templateId === templateId`. **It does not require the version to be `PUBLISHED`.**
   - `validateFormData` (`:101-113`) parses the stored `formDefinition`, builds the runtime schema with `buildFormDataSchema` (`zz4/src/lib/validation/workflow-schemas.ts:115-175`), and parses `formData` with it. Unknown keys are stripped (Zod's default for `z.object`), and required fields are enforced per definition.
   - `requestRepository.createDraft` (`zz4/src/repositories/requestRepository.ts:96-117`) runs with `category` taken from the **template**, not from the client.
   - It writes a `request.draft_created` audit row. This happens **outside** any transaction, so if the audit write fails, the draft still exists.
4. The response is **200** `{ requestId }`.

---

## Request 2: Submit a draft and materialize the approval path

`POST /api/requests/:requestId/submit` (no body)

1. `zz4/src/app/api/requests/[requestId]/submit/route.ts:15-23`: session, then `requestService.submitRequest`.
2. `submitRequest` (`requestService.ts:237-293`), before the transaction:
   - `findById` returns 404 if missing;
   - `canEditDraft`, which requires `DRAFT` and the caller to be the submitter or an admin, otherwise **409**;
   - `userRepository.findById(submitterId)`;
   - re-parse the form definition, the workflow definition, and the stored `formData`;
   - `buildWorkflowStages` (`zz4/src/lib/workflows/engine.ts:69-105`):
     - verifies every condition's field exists in the form, otherwise 409 (`:70-78`);
     - keeps the stages whose conditions all hold (`:80-81`);
     - throws 409 if a MANAGER stage applies and the submitter has no `managerId` (`:83-85`);
     - numbers the kept stages 0..n-1 (`:88`);
     - throws 409 if no stage applies (`:100-102`).
3. Transaction (`:265-292`): `approvalRepository.createStages`, then `requestRepository.submitRequest` (status `SUBMITTED`, `submittedAt`, `currentStageIndex: 0`), then the `request.submitted` audit row, then `notificationService.enqueueSubmission` (job plus audit row).
4. The response is **200** `{ requestId, stageCount }`.

**Double submit:** the `DRAFT` check in step 2 is outside the transaction. A second concurrent submit passes it too, but its `createStages` violates `@@unique([requestId, sequence])` (`zz4/prisma/schema.prisma:171`), so the second transaction rolls back and the caller gets a 500.

---

## Request 3: Approve the current stage

`POST /api/requests/:requestId/decisions` with `{ action: "APPROVE" | "REJECT", comment? }`

1. `zz4/src/app/api/requests/[requestId]/decisions/route.ts:16-25`: session, then `decisionSchema.parse` (`request-schemas.ts:32-35`), then `approvalService.decideRequest`.
2. `decideRequest` (`zz4/src/services/approvalService.ts:44-114`):
   - `assertPermission(DECIDE_ASSIGNED_APPROVALS)` (`:45`), which returns 403 for employees;
   - `findById`, with stages ordered by `sequence` (`requestRepository.ts:74-76`);
   - status must be `SUBMITTED`, otherwise 409 (`:53-55`);
   - `pendingStage` is the first stage with status `PENDING` (`:57`);
   - `canActOnStage` must pass, otherwise **409** (`:63-65`).
3. Transaction (`:67-113`):
   - `createDecision`;
   - for REJECT: `markStageRejected`, then `finalizeRequest("REJECTED")`;
   - for APPROVE: `markStageApproved`, then either `advanceCurrentStage(nextStage.sequence)` if there is a later pending stage, or `finalizeRequest("APPROVED")`;
   - then the audit row `request.stage_approve` or `request.stage_reject`, then `enqueueDecision`.
4. The response is **200** `{ requestId, action }`.

**Concurrent approvals:** two holders of the same role (for example two SECURITY users) who approve at the same moment both pass the pre-transaction checks. `markStageApproved` updates by id with no `status: "PENDING"` guard (`zz4/src/repositories/approvalRepository.ts:62-70`), so both transactions commit. The result is two `ApprovalDecision` rows, two audit rows, two notifications, and possibly a double advance. A conditional `updateMany({ where: { id, status: "PENDING" } })` with a count check would close this.

---

## Request 4: An employee hits the approval queue

`GET /api/approvals/queue` as Alice

1. `zz4/src/app/api/approvals/queue/route.ts:15-22`: `requireServerSession()` succeeds.
2. `approvalService.listQueue` (`approvalService.ts:23-42`) calls `assertPermission(session, VIEW_APPROVAL_QUEUE)`. `EMPLOYEE` lacks it (`zz4/src/lib/auth/permissions.ts:27`), so it throws `AuthorizationError`.
3. `handleRoute` returns **403** `{ error: "FORBIDDEN", message: "You do not have permission to perform this action." }`.

`zz4/src/test/approvals-route.test.ts` covers exactly this path, with the session mocked.

---

## Exercises

1. **Goal:** Find every write that happens outside a transaction.
   **Check:** In `createDraft` and `updateDraft`, the request write and the audit write are separate calls (`requestService.ts:168-186`, `:216-232`). In `authService.login`, the audit write is standalone. In `processPending`, each job's status changes and audit row are separate calls (`zz4/src/services/notificationService.ts:66-96`).
2. **Goal:** Show that a client cannot inject an extra form field.
   **Check:** `buildFormDataSchema` returns `z.object(shape)` (`workflow-schemas.ts:174`). Zod strips unknown keys by default, and `createDraft` stores `normalizedFormData`, not the raw body (`requestService.ts:176`).
3. **Goal:** Find the status code for submitting a draft as Mary.
   **Check:** Mary has no `managerId` (`zz4/prisma/seed.ts:17`). Every template starts with a MANAGER stage, so `engine.ts:83-85` throws `ConflictError`, which is a 409.
