# Load-Bearing Files

These are the files where a small mistake causes a data leak, an unauthorized approval, or a corrupted workflow. Paths are relative to the repository root. For each file: who calls it, what breaks, a likely junior mistake, and a current weakness with a line reference.

## `zz4/src/services/requestService.ts` (294 lines)
- **What it does:** It lists requests, enforces detail access, creates and updates drafts with frozen-version validation, and submits with stage materialization.
- **What calls it:** `zz4/src/app/api/requests/route.ts`, `[requestId]/route.ts`, `[requestId]/submit/route.ts`, and `zz4/src/test/request-isolation.test.ts`.
- **What it calls:** `guards.ts`, `workflow-schemas.ts`, `engine.ts`, the request, approval, template, and user repositories, `auditLogService`, and `notificationService`.
- **What breaks if wrong:** Drafts bound to the wrong version, wrong approvers, or cross-user reads.
- **Likely junior mistake:** Taking `category` from the client. This file takes it from the template (`:171`).
- **Current weakness:**
  - version status is unchecked (`:91-99`);
  - `updateDraft` does not refresh `category`;
  - draft writes and audit writes are not in one transaction.

## `zz4/src/repositories/requestRepository.ts` (199 lines)
- **What it does:** Visibility-scoped listing, detail loading, and status writes.
- **What calls it:** `requestService`, `approvalService`, `dashboardService`.
- **What breaks if wrong:** A missing `OR` branch in `listVisibleRequests` (`:31-46`) either leaks every request or hides approvers' work.
- **Likely junior mistake:** Filtering after fetching.
- **Current weakness:** The status writes do not guard on the current status (`:142-168`). Dashboard "awaiting my approval" counts include rejected requests that still have PENDING stages (`:181-190`).

## `zz4/src/services/approvalService.ts` (115 lines)
- **What it does:** It holds the queue permission and the decision transition.
- **What calls it:** The queue and decisions routes, plus two tests.
- **What breaks if wrong:** Off-stage or unassigned approvals, or a stage status that disagrees with the request status.
- **Likely junior mistake:** Checking only the role and not the stage assignment. This file checks both.
- **Current weakness:**
  - no self-approval guard;
  - `minApprovals` is ignored;
  - concurrent double-approve is possible;
  - downstream stages stay PENDING after a rejection.

## `zz4/src/lib/workflows/engine.ts` (105 lines)
- **What it does:** Turns a workflow and form answers into materialized stages.
- **What calls it:** `requestService.submitRequest` only.
- **What breaks if wrong:** Mandatory reviewers get skipped. For example, a purchase of 10,000 or more that never reaches Compliance.
- **Likely junior mistake:** Re-evaluating against the latest template at decision time.
- **Current weakness:** Conditions on optional fields evaluate against `undefined`, so a `gte` threshold silently fails to apply (`:46-49`).

## `zz4/src/lib/auth/guards.ts` (103 lines)
- **What it does:** Shared permission, view, edit, and decide predicates, plus page guards.
- **What calls it:** Three services (`requestService`, `approvalService`, `requestTemplateService`) and all six signed-in pages, through `requirePageSession` and `requirePagePermission`.
- **What breaks if wrong:** Every authorization decision in the app.
- **Current weakness:** `canActOnStage` does not exclude the submitter (`:74-83`).

## `zz4/src/lib/auth/session.ts` (88 lines)
- **What it does:** JWT session issue and verify.
- **What calls it:** The login and logout routes, `guards.ts`, and every API route.
- **What breaks if wrong:** Forged identities.
- **Current weakness:** It falls back to a default secret, roles stay stale for up to 12 hours, and nothing can be revoked.

## `zz4/src/lib/validation/workflow-schemas.ts` (175 lines)
- **What it does:** Validates admin JSON and builds the runtime form schemas.
- **What calls it:** `requestTemplateService`, `requestService`, `engine.ts` (types), and the workflow-validation test.
- **What breaks if wrong:** A broken template blocks every draft and submit for its request type.
- **Current weakness:** It does not check conditions against field keys, or compatibility between operators and field types (for example `gte` on a SHORT_TEXT field), when the template is saved.

## `zz4/src/services/requestTemplateService.ts` (159 lines)
- **What it does:** Version creation and publication.
- **What calls it:** The request-templates route, the publish route, and the admin page.
- **What breaks if wrong:** Historical requests would be rebound to new config, or malformed workflows would reach production.
- **Current weakness:** `publishVersion` ignores the route's `templateId` and the version's current status. `max + 1` versioning can race.

## `zz4/src/services/notificationService.ts` (97 lines)
- **What it does:** Outbox enqueue (transactional) and drain (not transactional).
- **What calls it:** `requestService`, `approvalService`, the worker route.
- **What breaks if wrong:** Notifications sent twice, or business writes failing because notification delivery failed.
- **Current weakness:** No lease or lock, no retry of FAILED jobs, and stuck PROCESSING jobs are never reclaimed.

## Exercises
1. **Goal:** Confirm that `engine.ts` has exactly one caller.
   **Check:** Search for `buildWorkflowStages` under `zz4/src/`. The only call site is `requestService.ts:258`.
2. **Goal:** Pick the single-line fix with the highest payoff.
   **Check:** Compare three candidates:
   - adding `request.submitterId !== session.userId` to `decideRequest`, which closes self-approval;
   - adding `version.status === "PUBLISHED"` to `loadTemplateVersionForDraft`, which blocks unpublished configs;
   - changing `markStageApproved` to a guarded `updateMany`, which prevents double approval.
