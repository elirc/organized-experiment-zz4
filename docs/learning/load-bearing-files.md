# Load-Bearing Files

## src/services/requestService.ts
- What it does: Owns request CRUD, frozen template validation, request access, and submission.
- What calls it: [src/app/api/requests/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/route.ts), [src/app/api/requests/[requestId]/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/route.ts), [src/app/api/requests/[requestId]/submit/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/submit/route.ts)
- What it calls: [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts), [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts), [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts), [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts)
- What would break or become insecure if this file were wrong: Drafts could point at mismatched template versions, submitted requests could materialize the wrong stages, and unauthorized users could read or edit requests.
- What a junior engineer would likely miswrite here: Derive category from the client body instead of the stored template version.

## src/repositories/requestRepository.ts
- What it does: Encodes request visibility and detailed request loading at the database boundary.
- What calls it: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [src/services/dashboardService.ts](/c:/Users/Owner/Desktop/zz4/src/services/dashboardService.ts)
- What it calls: [src/lib/db.ts](/c:/Users/Owner/Desktop/zz4/src/lib/db.ts)
- What would break or become insecure if this file were wrong: Cross-user data leaks or missing approval queue visibility would show up immediately.
- What a junior engineer would likely miswrite here: Filter after fetching instead of embedding ownership scoping in the Prisma query.

## src/services/approvalService.ts
- What it does: Owns queue permission checks and the approve/reject state transition.
- What calls it: [src/app/api/approvals/queue/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/approvals/queue/route.ts), [src/app/api/requests/[requestId]/decisions/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/[requestId]/decisions/route.ts)
- What it calls: [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts), [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts), [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts), [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts)
- What would break or become insecure if this file were wrong: Reviewers could approve non-current stages, approve requests outside their assignment, or leave the aggregate status inconsistent with the stage status.
- What a junior engineer would likely miswrite here: Check only the reviewer role and forget to enforce current-stage assignment.

## src/lib/workflows/engine.ts
- What it does: Converts workflow config plus request answers into materialized request stages.
- What calls it: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts)
- What it calls: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts)
- What would break or become insecure if this file were wrong: Conditional routing would silently skip or add stages, which is a business integrity bug with audit consequences.
- What a junior engineer would likely miswrite here: Recompute from the latest template on every approval instead of freezing stages once.

## src/lib/auth/guards.ts
- What it does: Holds shared auth helpers for permissions, request access, draft edit rules, and stage assignment.
- What calls it: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [src/app/admin/templates/page.tsx](/c:/Users/Owner/Desktop/zz4/src/app/admin/templates/page.tsx), [src/app/approvals/page.tsx](/c:/Users/Owner/Desktop/zz4/src/app/approvals/page.tsx)
- What it calls: [src/lib/auth/permissions.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/permissions.ts), [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts)
- What would break or become insecure if this file were wrong: Authorization logic would drift across APIs and pages, creating inconsistent access behavior.
- What a junior engineer would likely miswrite here: Treat view permission as enough for mutating draft or approval actions.

## src/lib/validation/workflow-schemas.ts
- What it does: Validates admin-authored form/workflow JSON and builds runtime form-data schemas.
- What calls it: [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts), [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts)
- What it calls: Zod only.
- What would break or become insecure if this file were wrong: Broken template JSON would reach the database and fail later during draft creation or submission.
- What a junior engineer would likely miswrite here: Accept arbitrary JSON and hope the UI always posts the same shape.

## src/services/requestTemplateService.ts
- What it does: Creates new template versions and publishes them safely.
- What calls it: [src/app/api/request-templates/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/request-templates/route.ts), [src/app/api/request-templates/[templateId]/publish/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/request-templates/[templateId]/publish/route.ts)
- What it calls: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts), [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts), [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts)
- What would break or become insecure if this file were wrong: Historical requests could become coupled to mutable config, or admins could publish malformed workflow definitions.
- What a junior engineer would likely miswrite here: Update the published version in place.

## src/services/notificationService.ts
- What it does: Enqueues and processes notification jobs as a separate asynchronous workflow.
- What calls it: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [src/app/api/worker/notifications/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts)
- What it calls: [src/repositories/notificationJobRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/notificationJobRepository.ts), [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts)
- What would break or become insecure if this file were wrong: Business actions could fail because side effects failed, or notifications could be sent twice without a visible retry trail.
- What a junior engineer would likely miswrite here: Send the email inside the request transaction.
