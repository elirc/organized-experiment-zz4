# Testing Rationale

The root `vitest.config.ts` runs in a jsdom environment, uses `setupFiles: ["./src/test/setup.ts"]` (which imports `@testing-library/jest-dom/vitest`), includes `src/test/**/*.test.ts`, and aliases `@` to `./src`. In this repository the tests live at `zz4/src/test/`, so the root config only finds them once the layout is fixed (see the README). There are four test files with one test each. All of them mock Prisma or the session, so none needs a database. This document does not report run results.

## 1. `zz4/src/test/approvals-route.test.ts`: "rejects employees from the protected approval queue endpoint"

**How it works:**
- mocks `@/lib/db` to `{ prisma: {} }` and `@/lib/auth/session`'s `requireServerSession` (`:3-9`);
- returns an EMPLOYEE session (`:20-25`);
- imports the **real** route, `GET` (`:27-28`);
- asserts status 403 and `body.error === "FORBIDDEN"` (`:31-32`).

**What it proves:** The full route path runs: the route, then `approvalService.listQueue`, then the real `assertPermission` against the real `rolePermissionMap`, then `handleRoute`'s error mapping. It is a good boundary test.

**What it does not prove:** That a MANAGER is allowed. It also does not test the 401 path (`requireServerSession` throwing), or the queue query's scoping.

## 2. `zz4/src/test/workflow-validation.test.ts`: "rejects a SELECT field that has no options"

**How it works:** It calls `formDefinitionSchema.parse` on a SELECT field without `options` and expects the specific message (`:9-20`).

**What it proves:** The `superRefine` at `zz4/src/lib/validation/workflow-schemas.ts:43-51`.

**What it does not prove:**
- duplicate field keys (`:85-103`);
- the ROLE/MANAGER role rules (`:67-83`);
- conditions that reference unknown fields, which are not validated when a template is saved at all;
- `buildFormDataSchema` behavior.

## 3. `zz4/src/test/approval-service.test.ts`: "rejects deciding a request that is still in DRAFT status"

**How it works:** It mocks `requestRepository.findById` to return a DRAFT request (`:26-49`). It calls the real `decideRequest` as a MANAGER and expects `/only submitted requests/i` (`:51-62`).

**What it proves:** The status gate (`zz4/src/services/approvalService.ts:53-55`) runs before any write. `prisma.$transaction` is a mock, and the test never reaches it.

**What it does not prove:**
- `canActOnStage` rejection;
- the approve-to-next-stage path;
- the approve-to-final path;
- the reject path that leaves downstream stages pending;
- concurrency.

## 4. `zz4/src/test/request-isolation.test.ts`: "does not return another employee's request without an ownership or approval path"

**How it works:** It mocks `findById` with a SUBMITTED request whose pending MANAGER stage belongs to `manager_1` (`:26-67`). It calls `getRequestById` as `other_employee` and expects `/cannot view this request/i` (`:69-79`).

**What it proves:** `canAccessRequest` denies an unrelated employee.

**What it does not prove:**
- the positive paths (submitter, assigned manager, role holder, admin);
- that a past approver loses access;
- `listVisibleRequests`, which is the list-side mirror of this rule.

## Defects described in these docs that no test would catch

| Defect | Location | Test that would catch it |
| --- | --- | --- |
| Self-approval | `zz4/src/lib/auth/guards.ts:74-83` | Service test: the submitter has the stage's role and decides; expect a rejection |
| Unpublished version used for a draft | `zz4/src/services/requestService.ts:91-99` | Service test with a DRAFT-status version; expect 400/409 |
| `minApprovals` ignored | `approvalService.ts:82` | Service test with `minApprovals: 2`; expect the stage to remain PENDING after one approval |
| Downstream stages left PENDING after reject | `approvalService.ts:78-80` | Service test asserting no PENDING stages remain after a REJECT |
| Concurrent double-approve | `zz4/src/repositories/approvalRepository.ts:62-70` | Integration test with two parallel decisions |
| Condition on an optional field skips its stage | `zz4/src/lib/workflows/engine.ts:46-49` | Pure engine test, no mocks needed |
| Worker secret default and timing | `zz4/src/app/api/worker/notifications/route.ts:21` | Route test, and a config check that fails startup without a secret |

## Exercises

1. **Goal:** Write the cheapest valuable test on paper.
   **Check:** A pure test of `buildWorkflowStages`, because the engine has no I/O. Give the purchase workflow `amount: 15000` and expect three stages, with sequences 0, 1, and 2.
2. **Goal:** Explain why test 1 is stronger than a typical route test.
   **Check:** It mocks only the session and Prisma. The permission map, `assertPermission`, the service, and `handleRoute` all run for real.
