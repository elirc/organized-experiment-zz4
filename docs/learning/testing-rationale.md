# Testing Rationale

## `GET /api/approvals/queue` rejects employees
- Test file: [src/test/approvals-route.test.ts](/c:/Users/Owner/Desktop/zz4/src/test/approvals-route.test.ts)
- Why this matters in production: hidden admin or reviewer pages are not a security boundary. If an employee can still call the approval queue endpoint directly, they can discover in-flight approvals that were never meant for them.
- What a fuller suite would add: integration coverage against the actual route plus service stack for every role in [src/lib/auth/permissions.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/permissions.ts), not just the employee rejection case.

## `formDefinitionSchema` rejects a broken `SELECT` field
- Test file: [src/test/workflow-validation.test.ts](/c:/Users/Owner/Desktop/zz4/src/test/workflow-validation.test.ts)
- Why this matters in production: admin-authored configuration is just another untrusted input stream. A broken template definition can brick request creation or submission for an entire request type.
- What a fuller suite would add: tests for duplicate field keys, invalid workflow references, and condition operators against missing fields in [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts).

## `approvalService.decideRequest()` rejects a draft
- Test file: [src/test/approval-service.test.ts](/c:/Users/Owner/Desktop/zz4/src/test/approval-service.test.ts)
- Why this matters in production: state-machine bugs tend to appear after retries, partial UI refreshes, or new action buttons. If the approval path accepts drafts, the audit trail stops representing reality.
- What a fuller suite would add: transactional tests covering approve-to-next-stage and approve-to-final-state transitions in [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts).

## `requestService.getRequestById()` enforces ownership isolation
- Test file: [src/test/request-isolation.test.ts](/c:/Users/Owner/Desktop/zz4/src/test/request-isolation.test.ts)
- Why this matters in production: cross-user request visibility is a high-severity incident in an enterprise workflow system because requests often contain security, finance, or HR data.
- What a fuller suite would add: repository-level integration tests for `listVisibleRequests()` in [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts) against a real test database, including approver visibility and admin visibility.
