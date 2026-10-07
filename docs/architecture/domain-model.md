# Domain Model

The source of truth is `zz4/prisma/schema.prisma`: 8 models and 9 enums. Line references below are into that file.

```mermaid
erDiagram
  User ||--o{ User : manages
  User ||--o{ Request : submits
  User ||--o{ Request : "subject of"
  User ||--o{ ApprovalDecision : records
  User ||--o{ RequestStage : "resolved approver"
  User ||--o{ RequestTemplate : creates
  User ||--o{ TemplateVersion : creates

  RequestTemplate ||--o{ TemplateVersion : has
  RequestTemplate ||--o{ Request : "instantiated as"
  TemplateVersion ||--o{ Request : "pinned by"

  Request ||--o{ RequestStage : materializes
  RequestStage ||--o{ ApprovalDecision : contains
  Request ||--o{ AuditLog : "audited by"
  Request ||--o{ NotificationJob : queues
```

## Enums (`:9-71`)

- `Role` has 8 values: EMPLOYEE, MANAGER, SECURITY, PROCUREMENT, HR, COMPLIANCE, IT, ADMIN.
- `RequestCategory` has 4 values.
- `RequestStatus`: DRAFT, SUBMITTED, APPROVED, REJECTED, **CANCELLED**. Nothing ever writes CANCELLED. `finalizeRequest` accepts it (`zz4/src/repositories/requestRepository.ts:153`), but no service passes it.
- `TemplateVersionStatus`: DRAFT, PUBLISHED, ARCHIVED.
- `ApprovalActorKind`: MANAGER, ROLE.
- `RequestStageStatus`: PENDING, APPROVED, REJECTED, **SKIPPED**. Nothing writes SKIPPED. Non-applicable stages are simply not materialized.
- `ApprovalAction`: APPROVE, REJECT.
- `AuditEntityType`: REQUEST, REQUEST_STAGE, TEMPLATE, SESSION, NOTIFICATION_JOB.
- `NotificationJobStatus`: PENDING, PROCESSING, SENT, FAILED.

## Models

### User (`:73-91`)
- `email @unique`, `role`, `passwordHash`.
- `managerId` is a self-relation (`ManagerReports`). It decides who approves `MANAGER` stages (`zz4/src/lib/workflows/engine.ts:92`).
- Written only by the seed. Only Alice has a manager (`zz4/prisma/seed.ts:16`).

### RequestTemplate (`:93-106`)
- `key @unique` (global), `category`, `isActive`.
- `isActive` only filters the template list for non-admins (`zz4/src/services/requestTemplateService.ts:47`). `createDraft` does not check it, so an inactive template can still be used by id.
- Created by `createTemplateVersion` when the request has no `templateId`.

### TemplateVersion (`:108-123`)
- `@@unique([templateId, versionNumber])`.
- `formDefinition Json` and `workflowDefinition Json`, both validated by Zod on write (`requestTemplateService.ts:64-65`).
- `status` defaults to DRAFT. Versions are never edited after creation. Only `status` and `publishedAt` change, through `publishVersion` and `archivePublishedVersions` (`zz4/src/repositories/requestTemplateRepository.ts:95-119`).
- **The next version number is computed as `max + 1` inside the transaction** (`requestTemplateService.ts:79`). Two concurrent saves would collide on the unique index, and the loser gets a 500.

### Request (`:125-152`)
- `requestNumber Int @unique @default(autoincrement())`, a human-friendly sequence.
- `category` is copied from the template at draft creation (`zz4/src/services/requestService.ts:171`).
- `templateVersionId` pins the version. `formData Json` is normalized through the version's runtime schema.
- `currentStageIndex` is set to 0 on submit and advanced on approval. **No code reads it.** The pending stage is always found by scanning `stages` for `status === "PENDING"`.
- `finalizedAt` is set by `finalizeRequest`.

### RequestStage (`:154-174`)
- `@@unique([requestId, sequence])`.
- `actorKind`; `requiredRole` for ROLE stages; `resolvedApproverId` for MANAGER stages.
- `minApprovals` (default 1) is **stored but never enforced**. The first APPROVE decision closes the stage (`zz4/src/services/approvalService.ts:82`).
- `conditionSummary` is a human-readable form of the conditions that applied (`engine.ts:55-63`).

### ApprovalDecision (`:176-185`)
- One row per decision, with an optional `comment` (at most 500 characters per `decisionSchema`).
- There is no unique constraint per (stage, actor).

### AuditLog (`:187-201`)
- `entityType`, `entityId`, free-text `action`, `actorId?`, `requestId?`, `metadata Json?`.
- `request` uses `onDelete: Cascade` (`:195`), so **deleting a request deletes its audit trail**.

### NotificationJob (`:203-217`)
- `kind`, `payload`, `status`, `attempts`, `lastError`, `processedAt`.
- Enqueued inside request transactions. Drained by the worker endpoint.

## Lifecycle as implemented

```
Request:  DRAFT --submit--> SUBMITTED --approve last stage--> APPROVED
                                       --reject any stage----> REJECTED
Stage:    PENDING --APPROVE--> APPROVED | --REJECT--> REJECTED   (later stages stay PENDING forever on reject)
Version:  DRAFT --publish--> PUBLISHED --(another publish)--> ARCHIVED
Job:      PENDING --> PROCESSING --> SENT | FAILED
```

When a request is rejected, the later stages are **left `PENDING`**. `finalizeRequest(..., "REJECTED")` does not touch them (`approvalService.ts:78-80`). The queue query (`zz4/src/repositories/approvalRepository.ts:45-60`) filters only on stage status, so **later-stage approvers still see rejected requests in their queue**. The same is true of `listVisibleRequests` and `canAccessRequest`. Trying to act on such a request fails with "Only submitted requests can be decided."

## Invariants: where each lives

| Invariant | DB | Code |
| --- | --- | --- |
| One stage per (request, sequence) | `@@unique` | `createMany` in the submit transaction |
| Version numbers unique per template | `@@unique` | `max + 1` (racy) |
| Only published versions used for new requests | none | **not enforced** (`requestService.ts:91-99`) |
| Form data matches the version | none | runtime Zod schema (`zz4/src/lib/validation/workflow-schemas.ts:115-175`) |
| Workflow conditions reference real fields | none | checked at **submit** (`engine.ts:70-78`), not when the template is saved |
| Stage approved by an assigned person | none | `canActOnStage` |
| `minApprovals` approvals per stage | none | **not enforced** |
| One published version per template | none | `archivePublishedVersions`, then `publishVersion`, in one transaction |

## Senior review findings

1. **Rejected requests linger in approval queues**, because downstream stages stay `PENDING` after a rejection.
2. **`minApprovals` is a dead field**, which will mislead anyone who configures `minApprovals: 2`.
3. **Workflow conditions that name unknown fields are accepted when the template is saved** and only fail at submit time with a 409 (`engine.ts:74-76`). Users discover broken templates; admins do not.
4. **`category` can drift.** `updateDraft` can switch `templateId` and `templateVersionId` (`zz4/src/repositories/requestRepository.ts:119-140`) but never updates `category`, so a draft moved from an access template to a purchase template keeps `category: ACCESS`.

## Exercises

1. **Goal:** Confirm that `currentStageIndex` is write-only.
   **Check:** Search `zz4/src/` for `currentStageIndex`. It is written in `requestRepository.ts:148`, `:166`, and `requestService.ts:269` (via `submitRequest(request.id, 0, tx)`), and nothing reads it.
2. **Goal:** Predict the stages for a purchase with `amount: 999`.
   **Check:** `gte 1000` fails, so Procurement is skipped. `gte 10000` fails, so Compliance is skipped. Only "Manager approval" remains, at sequence 0 (`engine.ts:80-96`). Note that `sequence` is the index *after filtering*.
3. **Goal:** Find what happens with a condition on an optional field that was left blank.
   **Check:** `evaluateCondition` reads `formData[field]`, which is `undefined`. `neq` returns `true`, while `eq`, `gte`, `lte`, and `contains` return `false` (`engine.ts:38-53`). A stage conditioned on `amount gte 1000` would therefore be skipped silently if `amount` were optional. In the seed, every conditioned field is `required: true`.
