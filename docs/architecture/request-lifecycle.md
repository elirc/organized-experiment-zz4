# Request Lifecycle

Request: Create a draft purchase request
1. [src/app/api/requests/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/route.ts) — `POST()` receives JSON and starts the route wrapper in `handleRoute()`.
2. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` verifies the signed cookie before the route continues.
3. [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `draftRequestSchema.parse()` validates the outer request payload shape.
4. [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) — `createDraft()` loads the referenced template version, validates `formData` against the stored form definition, and derives the request category from the template.
5. [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts) — `findTemplateVersion()` fetches the frozen version referenced by the client.
6. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `createDraft()` inserts the request row with status `DRAFT`.
7. [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts) — `record()` writes `request.draft_created`.
8. Returns `200` with `{ requestId }`.

Request: Submit a draft and materialize the approval path
1. [src/app/api/requests/[requestId]/submit/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/submit/route.ts) — `POST()` resolves `requestId` from the route params.
2. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` verifies the caller is authenticated.
3. [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) — `submitRequest()` loads the request, enforces `canEditDraft()`, re-validates `formData`, and parses the workflow definition from the stored template version.
4. [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts) — `buildWorkflowStages()` evaluates conditions and resolves manager/role approvers into materialized stages.
5. [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts) — `createStages()` inserts the concrete stage rows inside the transaction.
6. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `submitRequest()` flips the request status to `SUBMITTED`.
7. [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) — `enqueueSubmission()` writes a `NotificationJob` instead of sending inline.
8. Returns `200` with `{ requestId, stageCount }`.

Request: Approve the current stage of a submitted request
1. [src/app/api/requests/[requestId]/decisions/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/decisions/route.ts) — `POST()` accepts an approval or rejection body.
2. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` verifies the reviewer session.
3. [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `decisionSchema.parse()` checks the action/comment body.
4. [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) — `decideRequest()` checks queue permission, enforces that the request is `SUBMITTED`, ensures the current stage is pending, and verifies reviewer assignment with `canActOnStage()`.
5. [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts) — `createDecision()` and `markStageApproved()` or `markStageRejected()` persist the stage-level transition.
6. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `advanceCurrentStage()` or `finalizeRequest()` updates the request aggregate in the same transaction.
7. Returns `200` with `{ requestId, action }`.

Request: Employee hits the approval queue endpoint without reviewer permission
1. [src/app/api/approvals/queue/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/approvals/queue/route.ts) — `GET()` resolves the session and calls the approval service.
2. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` accepts the authenticated employee session.
3. [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) — `listQueue()` calls `assertPermission(session, PERMISSIONS.VIEW_APPROVAL_QUEUE)` and throws `AuthorizationError`.
4. [src/lib/http/responses.ts](/c:/Users/Owner/Desktop/zz4/src/lib/http/responses.ts) — `handleRoute()` maps the `AuthorizationError` into a JSON HTTP response.
5. Returns `403` with `{ error: "FORBIDDEN", message }`.
