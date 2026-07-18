# Domain Model

```mermaid
erDiagram
  User ||--o{ User : manages
  User ||--o{ Request : submits
  User ||--o{ Request : subject_of
  User ||--o{ ApprovalDecision : records
  User ||--o{ RequestStage : assigned_to
  User ||--o{ RequestTemplate : creates
  User ||--o{ TemplateVersion : versions

  RequestTemplate ||--o{ TemplateVersion : has
  RequestTemplate ||--o{ Request : instantiated_as
  TemplateVersion ||--o{ Request : freezes

  Request ||--o{ RequestStage : materializes
  RequestStage ||--o{ ApprovalDecision : contains
  Request ||--o{ AuditLog : audited_by
  Request ||--o{ NotificationJob : queues
```

## User

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/authService.ts](/c:/Users/Owner/Desktop/zz4/src/services/authService.ts) via `authService.login()`
- Notes: `User.managerId` drives manager-based approvals in [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts).

## RequestTemplate

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts) via `listTemplates()`, `createTemplateVersion()`, and `publishVersion()`
- Notes: Templates are stable business entities; versions hold mutable form/workflow definitions.

## TemplateVersion

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts) via `createTemplateVersion()` and `publishVersion()`
- Notes: Each request stores `templateVersionId`, so later publications do not rewrite past approvals.

## Request

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts) via `createDraft()`, `updateDraft()`, `getRequestById()`, and `submitRequest()`
- Notes: This is the shared aggregate for access, purchase, onboarding, and policy exception flows.

## RequestStage

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) via `decideRequest()`
- Notes: Stage rows are materialized snapshots of the workflow config and are not re-derived after submission.

## ApprovalDecision

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts) via `decideRequest()`
- Notes: Comments are stored on the decision row so reviewer rationale stays attached to the transition itself.

## AuditLog

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/auditLogService.ts](/c:/Users/Owner/Desktop/zz4/src/services/auditLogService.ts) via `record()`
- Notes: Audit events cover session creation, draft lifecycle, template publication, stage decisions, and notification processing.

## NotificationJob

- Schema/model file: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma)
- Primary service owner: [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts) via `enqueueSubmission()`, `enqueueDecision()`, and `processPending()`
- Notes: This is an outbox-style async boundary; request transactions enqueue jobs instead of delivering notifications inline.
