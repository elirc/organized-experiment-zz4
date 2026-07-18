# Guided Reading Path

## Step 1 — src/app/api/requests/route.ts
**Why read this:** It shows the thinnest possible route boundary for both reads and writes.
**What to look for:** `GET()` and `POST()` call `requireServerSession()`, parse with Zod, then delegate immediately.
**What to trace:** Called by [request-list-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-list-panel.tsx) and [request-create-form.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-create-form.tsx); calls [request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) and [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts).
**What a junior would likely miss:** The route never trusts the client’s implied category; that comes from the template version in the service layer.

## Step 2 — src/lib/auth/session.ts
**Why read this:** Every authenticated request and page touches this file first.
**What to look for:** `createSignedSessionToken()`, `getServerSession()`, and the fail-closed invalid-token path.
**What to trace:** Called by [login route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/auth/login/route.ts), [guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts), and many API routes.
**What a junior would likely miss:** The absence of a token and an invalid token intentionally look the same.

## Step 3 — src/lib/auth/permissions.ts
**Why read this:** It is the source of truth for RBAC.
**What to look for:** `PERMISSIONS`, `rolePermissionMap`, and how broad admin access is isolated there instead of inline.
**What to trace:** Called by [guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts), [dashboardService.ts](/c:/Users/Owner/Desktop/zz4/src/services/dashboardService.ts), and [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts).
**What a junior would likely miss:** Changing a permission here affects both pages and APIs because the same helper is reused everywhere.

## Step 4 — src/lib/auth/guards.ts
**Why read this:** It shows how permission checks and entity-aware access checks stay centralized.
**What to look for:** `assertPermission()`, `assertRequestAccess()`, `canEditDraft()`, and `canActOnStage()`.
**What to trace:** Called by [approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), and protected pages under [src/app](/c:/Users/Owner/Desktop/zz4/src/app).
**What a junior would likely miss:** View access and edit access are not the same rule.

## Step 5 — src/lib/validation/workflow-schemas.ts
**Why read this:** It is where admin-authored JSON becomes a safe, typed configuration boundary.
**What to look for:** `fieldDefinitionSchema`, `workflowStageDefinitionSchema`, and `buildFormDataSchema()`.
**What to trace:** Called by [requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts), [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), and [dynamic-form-fields.tsx](/c:/Users/Owner/Desktop/zz4/src/components/forms/dynamic-form-fields.tsx).
**What a junior would likely miss:** Form config validation is just as important as end-user input validation.

## Step 6 — src/lib/workflows/engine.ts
**Why read this:** It contains the routing logic that turns static workflow config into actual approver stages.
**What to look for:** `buildWorkflowStages()` and how condition evaluation is kept deterministic.
**What to trace:** Called by [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts); depends on [workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts).
**What a junior would likely miss:** Stages are materialized once at submission time to preserve history.

## Step 7 — src/services/requestService.ts
**Why read this:** This is the main request aggregate service and the clearest example of service-layer thinking in the project.
**What to look for:** `createDraft()`, `updateDraft()`, `getRequestById()`, and `submitRequest()`.
**What to trace:** Called by [src/app/api/requests/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/route.ts), [src/app/api/requests/[requestId]/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/route.ts), and [submit route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/submit/route.ts); calls repositories, guard helpers, and [notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts).
**What a junior would likely miss:** The service re-validates form data at submission time instead of assuming the saved draft is still valid.

## Step 8 — src/repositories/requestRepository.ts
**Why read this:** It demonstrates where ownership scoping belongs when you care about data isolation.
**What to look for:** `listVisibleRequests()` and the OR branch for submitter vs pending approver visibility.
**What to trace:** Called by [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), and [dashboardService.ts](/c:/Users/Owner/Desktop/zz4/src/services/dashboardService.ts).
**What a junior would likely miss:** Scoping after fetching is already too late for a secure system.

## Step 9 — src/services/approvalService.ts
**Why read this:** It owns the state transition from `SUBMITTED` to either another stage or a final status.
**What to look for:** `listQueue()` and `decideRequest()`.
**What to trace:** Called by [approvals queue route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/approvals/queue/route.ts) and [decisions route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/decisions/route.ts); calls [approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts), [requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts), and [notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts).
**What a junior would likely miss:** Queue permission and stage assignment are separate checks.

## Step 10 — src/services/requestTemplateService.ts
**Why read this:** It shows how dynamic configuration stays versioned and safe.
**What to look for:** `createTemplateVersion()` and `publishVersion()`.
**What to trace:** Called by [request-templates route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/request-templates/route.ts) and [publish route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/request-templates/[templateId]/publish/route.ts); calls [requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts) and [workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts).
**What a junior would likely miss:** Publishing and creating a draft version are different operations with different failure modes.

## Step 11 — src/services/notificationService.ts
**Why read this:** It demonstrates the outbox pattern in a compact form.
**What to look for:** `enqueueSubmission()`, `enqueueDecision()`, and `processPending()`.
**What to trace:** Called by [requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), and [worker notifications route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts); calls [notificationJobRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/notificationJobRepository.ts).
**What a junior would likely miss:** Notifications are side effects, not part of the authoritative request transition.

## Step 12 — src/components/requests/request-detail-panel.tsx
**Why read this:** It is the best UI file for understanding how the frontend reflects backend state rather than inventing it.
**What to look for:** `canEditDraft`, `canActOnCurrentStage`, and the mutation calls for save, submit, and decision actions.
**What to trace:** Rendered by [src/app/requests/[requestId]/page.tsx](/c:/Users/Owner/Desktop/zz4/src/app/requests/[requestId]/page.tsx); calls [useRequestDetail.ts](/c:/Users/Owner/Desktop/zz4/src/hooks/useRequestDetail.ts), [useSession.ts](/c:/Users/Owner/Desktop/zz4/src/hooks/useSession.ts), and the request decision APIs.
**What a junior would likely miss:** The client-side checks are only affordances; the server owns the real authorization.
