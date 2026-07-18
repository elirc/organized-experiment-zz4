# Flow Traces

## Flow: Create draft request
1. [src/components/requests/request-create-form.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-create-form.tsx) — submitter clicks `Save draft`, mutation posts the selected template version and dynamic `formData`.
2. [src/app/api/requests/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/route.ts) — `POST()` handles the draft create request.
3. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` authenticates the caller.
4. [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `draftRequestSchema.parse()` validates the route payload.
5. [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) — `createDraft()` loads the referenced template version and validates `formData` with `buildFormDataSchema()`.
6. [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts) — `findTemplateVersion()` fetches the frozen template version.
7. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `createDraft()` inserts the request row scoped to the session user.
8. Returns `{ requestId }`.

## Flow: Submit request into workflow
1. [src/components/requests/request-detail-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-detail-panel.tsx) — submitter clicks `Submit for approval`.
2. [src/app/api/requests/[requestId]/submit/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/submit/route.ts) — `POST()` resolves route params and calls the service.
3. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` authenticates the submitter.
4. [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) — `submitRequest()` checks `canEditDraft()`, parses stored form/workflow config, and starts the transaction.
5. [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts) — `formDefinitionSchema.parse()` and `workflowDefinitionSchema.parse()` re-validate the frozen config.
6. [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts) — `buildWorkflowStages()` turns config plus answers into concrete stage rows.
7. [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts) — `createStages()` inserts `RequestStage` rows.
8. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `submitRequest()` updates status to `SUBMITTED`.
9. [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) — `enqueueSubmission()` writes an outbox record.
10. Returns `{ requestId, stageCount }`.

## Flow: Approver accepts the current stage
1. [src/components/approvals/approval-queue-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/approvals/approval-queue-panel.tsx) — reviewer clicks `Approve`.
2. [src/app/api/requests/[requestId]/decisions/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/decisions/route.ts) — `POST()` handles the stage decision.
3. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` authenticates the reviewer.
4. [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `decisionSchema.parse()` validates the decision payload.
5. [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) — `decideRequest()` checks queue permission, verifies `SUBMITTED` state, and enforces `canActOnStage()`.
6. [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts) — `createDecision()` stores the reviewer action and `markStageApproved()` closes the current stage.
7. [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `advanceCurrentStage()` or `finalizeRequest()` moves the request aggregate forward.
8. [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) — `enqueueDecision()` writes the follow-up notification job.
9. Returns `{ requestId, action }`.

## Flow: Unauthorized employee requests the approval queue
1. [src/app/approvals/page.tsx](/c:/Users/Owner/Desktop/zz4/src/app/approvals/page.tsx) — `requirePagePermission("VIEW_APPROVAL_QUEUE")` redirects an employee before the UI renders.
2. [src/components/approvals/approval-queue-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/approvals/approval-queue-panel.tsx) — if an employee still calls the API directly, the route path continues below.
3. [src/app/api/approvals/queue/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/approvals/queue/route.ts) — `GET()` delegates to the approval service.
4. [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `requireServerSession()` confirms the caller is authenticated.
5. [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) — `listQueue()` calls `assertPermission()` and rejects the employee role.
6. [src/lib/http/responses.ts](/c:/Users/Owner/Desktop/zz4/src/lib/http/responses.ts) — `handleRoute()` returns the structured `403`.
7. Returns `{ error: "FORBIDDEN", message }`.

## Flow: Worker processes notification outbox
1. External worker or cron hits [src/app/api/worker/notifications/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts) with `x-worker-secret`.
2. [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `processNotificationsSchema.parse()` validates the optional `limit`.
3. [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) — `processPending()` loads pending jobs and loops through them.
4. [src/repositories/notificationJobRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/notificationJobRepository.ts) — `listPending()` selects work, `markProcessing()` increments attempts, and `markSent()` or `markFailed()` records the final job state.
5. [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts) — `record()` writes `notification.sent` audit entries.
6. Returns `{ processedCount, jobs }`.
