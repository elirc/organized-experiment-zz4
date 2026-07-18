# Concepts Demonstrated

## Service layer
Where to look: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) — `submitRequest()` owns business rules, transactions, and cross-repository orchestration.
Also see: [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) for a second service-layer example around state transitions.
Risk if wrong: Business rules leak into routes or UI and become inconsistent across entry points.

## Repository pattern
Where to look: [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) — `listVisibleRequests()` and `findById()` isolate query shape and ownership scoping.
Also see: [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts) for versioned config persistence.
Risk if wrong: Query logic gets duplicated in services, making security fixes easy to miss.

## Zod validation boundary
Where to look: [src/lib/validation/request-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/request-schemas.ts) — `draftRequestSchema`, `decisionSchema`, and `createTemplateSchema` define external API contracts.
Also see: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts) for admin-authored JSON config validation.
Risk if wrong: Invalid payloads enter the service layer and fail deeper in less controlled ways.

## Auth/session flow
Where to look: [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts) — `persistSessionCookie()` and `getServerSession()` handle session creation and lookup.
Also see: [src/app/api/auth/login/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/auth/login/route.ts) for the route that authenticates and persists the session.
Risk if wrong: Cookie tampering or invalid tokens could become a privilege-escalation path.

## Role-based access control
Where to look: [src/lib/auth/permissions.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/permissions.ts) — `rolePermissionMap` defines the reusable RBAC model.
Also see: [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts) for how those permissions are enforced.
Risk if wrong: Pages and APIs diverge on who can approve, administer templates, or see all requests.

## Entity-aware authorization
Where to look: [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts) — `assertRequestAccess()` and `canActOnStage()` combine ownership and stage assignment.
Also see: [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) for the database-side mirror of the same visibility rule.
Risk if wrong: Users gain access to request details just by guessing ids.

## Status and state transitions
Where to look: [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) — `decideRequest()` moves a request from `SUBMITTED` to the next pending stage or a final status.
Also see: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) for the draft-to-submitted transition in `submitRequest()`.
Risk if wrong: Drafts could be approved, or stage rows could disagree with aggregate request status.

## Dynamic form schema
Where to look: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts) — `buildFormDataSchema()` derives runtime validation from stored field definitions.
Also see: [src/components/forms/dynamic-form-fields.tsx](/c:/Users/Owner/Desktop/zz4/src/components/forms/dynamic-form-fields.tsx) for the matching UI renderer.
Risk if wrong: The UI and API drift, so saved drafts can no longer be submitted.

## Workflow routing logic
Where to look: [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts) — `buildWorkflowStages()` evaluates conditions and resolves manager vs role actors.
Also see: [prisma/seed.ts](/c:/Users/Owner/Desktop/zz4/prisma/seed.ts) for example workflow definitions that exercise conditional review stages.
Risk if wrong: High-value purchase or sensitive access requests skip mandatory reviewers.

## Audit logging
Where to look: [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts) — `record()` is the shared audit entry point.
Also see: [src/repositories/auditLogRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/auditLogRepository.ts) for the structured persistence boundary.
Risk if wrong: Security review loses the ability to reconstruct who changed workflow state and when.

## Background job design
Where to look: [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) — `enqueueSubmission()`, `enqueueDecision()`, and `processPending()` show an outbox-style async boundary.
Also see: [src/app/api/worker/notifications/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts) for the worker-facing entry point.
Risk if wrong: Business transactions become coupled to notification delivery or duplicate sends appear without retries being visible.

## Multi-tenancy readiness
Where to look: [docs/architecture/auth-and-permissions.md](/c:/Users/Owner/Desktop/zz4/docs/architecture/auth-and-permissions.md) — the “Multi-tenancy is intentionally not included” section explains the future changes.
Also see: [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) for the current single-org ownership scoping that would become tenant-aware later.
Risk if wrong: A future tenant retrofit becomes a cross-cutting rewrite instead of a bounded schema/session/repository change.
