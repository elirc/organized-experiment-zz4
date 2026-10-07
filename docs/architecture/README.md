# Architecture Overview

This is a single-organization internal workflow platform. All paths below are relative to the repository root. The source sits under `zz4/` (see the README's layout note).

## Layers

- **`zz4/src/app/`**:
  - Pages: `/` redirects to `/dashboard` or `/login`. Then `/dashboard`, `/requests`, `/requests/new`, `/requests/[requestId]`, `/approvals` (needs `VIEW_APPROVAL_QUEUE`), `/admin/templates` (needs `MANAGE_TEMPLATES`), and `/login`.
  - API: 11 route files under `zz4/src/app/api/`. Every handler is `handleRoute(async () => ...)` (`zz4/src/lib/http/responses.ts:18-34`). It returns the handler's object as JSON with status **200**, or `{ error: code, message, details }` with the error's status.
- **`zz4/src/lib/`**:
  - `auth/session.ts`: JWT sign and verify, cookie I/O.
  - `auth/permissions.ts`: the role-to-permission map.
  - `auth/guards.ts`: permission, request-access, draft-edit, and stage-assignment predicates, plus page guards.
  - `validation/`: Zod request schemas, plus `workflow-schemas.ts`, which validates admin-authored JSON and builds per-template form schemas at runtime.
  - `workflows/engine.ts`: turns a workflow definition and form answers into stage rows.
  - `http/`: errors and `handleRoute`.
  - `db.ts`: a pooled Prisma client.
- **`zz4/src/services/`**: `requestService`, `approvalService`, `requestTemplateService`, `notificationService`, `auditLogService`, `authService`, `dashboardService`.
- **`zz4/src/repositories/`**: `requestRepository`, `approvalRepository`, `requestTemplateRepository`, `notificationJobRepository`, `auditLogRepository`, `userRepository`. Every method takes an optional `db: DbClient = prisma` last argument, so services can pass a transaction client (`DbClient`, `zz4/src/lib/db.ts:40`).
- **`zz4/src/hooks/` and `zz4/src/components/`**: React Query hooks and panels. `forms/dynamic-form-fields.tsx` renders the form definition.
- **`zz4/prisma/`**: `schema.prisma` (8 models, 9 enums) and `seed.ts`.
- **`zz4/src/test/`**: four Vitest files.

## The central idea: freeze configuration at the right moments

1. **Template versions are immutable once created.** `createTemplateVersion` always inserts a new `TemplateVersion` row with status `DRAFT` (`zz4/src/services/requestTemplateService.ts:100-109`; `zz4/src/repositories/requestTemplateRepository.ts:75-93`). Publishing archives the old published version and publishes the chosen one in a single transaction (`requestTemplateService.ts:128-158`).
2. **Each request points at one version** (`Request.templateVersionId`). Its `formData` is validated against that version's form definition, both when it is saved (`zz4/src/services/requestService.ts:101-113`) and again on submit (`:254-256`).
3. **Stages are materialized at submission.** `buildWorkflowStages` evaluates conditions once (`zz4/src/lib/workflows/engine.ts:69-105`), and the resulting `RequestStage` rows are what approvers act on. Later template edits cannot change an in-flight request's approval path.

## Walkthrough: submitting a purchase request

1. The detail panel's "Submit for approval" button (`zz4/src/components/requests/request-detail-panel.tsx:179`) sends a POST to `/api/requests/:id/submit`.
2. `zz4/src/app/api/requests/[requestId]/submit/route.ts:15-23` calls `requireServerSession()` and then `requestService.submitRequest`.
3. `submitRequest` (`requestService.ts:237-293`):
   - loads the request;
   - checks `canEditDraft` (status `DRAFT`, and the caller is the submitter or has `VIEW_ALL_REQUESTS`; `zz4/src/lib/auth/guards.ts:70-72`). Failure is a 409;
   - loads the submitter for their `managerId`;
   - re-parses the stored form and workflow definitions and the form data;
   - calls `buildWorkflowStages`. With `amount: 12000`, all three purchase stages apply: Manager, Procurement (`>= 1000`), and Compliance (`>= 10000`).
4. Transaction (`:265-292`): `createStages`, a single `createMany` (`zz4/src/repositories/approvalRepository.ts:17-30`); then `requestRepository.submitRequest` sets `SUBMITTED`, `submittedAt`, and `currentStageIndex: 0`; then the `request.submitted` audit row; then `notificationService.enqueueSubmission`, which writes a `NotificationJob` plus a `notification.enqueued` audit row through the same `tx`.
5. The response is `200 { requestId, stageCount: 3 }`.

## Where the layers leak

- **Pre-transaction reads.** The `DRAFT` check in `submitRequest` and the pending-stage check in `decideRequest` both read before `prisma.$transaction` opens. The writes inside do not re-check: `requestRepository.submitRequest` and `approvalRepository.markStageApproved` update by id only. The database catches some duplicates, because `@@unique([requestId, sequence])` on `RequestStage` makes a double submit fail. The decision path has no such backstop.
- **Two visibility implementations.** `canAccessRequest` (`guards.ts:40-62`) and `listVisibleRequests` (`zz4/src/repositories/requestRepository.ts:17-60`) encode the same rule twice. Today they agree.
- **Error codes.** "Not assigned to this stage" and "not your draft" are both reported as **409 Conflict** (`zz4/src/services/approvalService.ts:63-65`; `requestService.ts:209-211`, `:244-246`). They are authorization failures, so 403 would be the expected code.

## Exercises

1. **Goal:** Prove that a template edit cannot change an already-submitted request's approvers.
   **Check:** Approvers come from `RequestStage` rows (`approvalService.ts:57`), not from the template. `decideRequest` never reads `templateVersion`. Find the only call to `buildWorkflowStages`: `requestService.ts:258`.
2. **Goal:** List the API routes that perform no permission check beyond "logged in".
   **Check:** The requests routes, submit, decisions, and request-templates GET call only `requireServerSession`. The permission checks happen in services: `listQueue`, `decideRequest`, `createTemplateVersion`, and `publishVersion`. Find the declared permission that nothing checks: `CREATE_REQUEST`. It appears only in `zz4/src/lib/auth/permissions.ts`.
3. **Goal:** Find the route parameter that is ignored.
   **Check:** `zz4/src/app/api/request-templates/[templateId]/publish/route.ts:16-23` never reads `params`. It publishes whatever `versionId` the body names, even one that belongs to a different template.
