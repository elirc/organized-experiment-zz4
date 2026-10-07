# Build Journal

This journal records the build stages, the major decisions, and the PR slices. The "Review notes" were added afterwards. They compare each stage with the code that exists in this repository, and they are based only on reading that code. Paths are relative to the repository root, with source under `zz4/`.

## Stage 1: Architecture lock
- **Built:** The system shape: Next.js, Prisma, PostgreSQL, and REST; a shared `Request` aggregate; versioned templates; separate services and repositories.
- **Why:** This is CRUD with a lot of workflow state. The main risks were hidden business logic and a sprawl of per-type request code.
- **Review notes:** The shared aggregate held up. All four categories go through the same services and the same engine. The repository was committed with its configs at the root and its source under `zz4/`, so the root configs point at paths that do not exist.

## Stage 2: Persistence and auth backbone
- **Built:** `zz4/prisma/schema.prisma`, `zz4/prisma/seed.ts`, `zz4/src/lib/db.ts`, `zz4/src/lib/auth/session.ts`, `zz4/src/lib/auth/permissions.ts`.
- **Decisions:** Signed cookie sessions using `jose` JWTs instead of an auth framework. Explicit role permissions from day one.
- **Review notes:**
  - The JWT approach is clear and fails closed.
  - The trade-offs are that roles go stale for up to 12 hours, logout does not revoke anything, and the secret has a default.
  - `db.ts` uses `getRequiredEnv("DATABASE_URL")`, which fails fast. `AUTH_SECRET` and `WORKER_SHARED_SECRET` use `getDevSafeEnv`, which falls back to defaults. That is inconsistent.
  - Four of the eight permissions are never enforced.

## Stage 3: Dynamic form and workflow configuration
- **Built:** `zz4/src/lib/validation/workflow-schemas.ts`, `zz4/src/lib/workflows/engine.ts`, `zz4/src/services/requestTemplateService.ts`, `zz4/src/repositories/requestTemplateRepository.ts`.
- **Decision:** Store forms and workflows as validated JSON on version rows, and materialize stages at submission.
- **Review notes:**
  - Materialization works as designed.
  - Template-save validation does not check that conditions reference real fields. That check only runs at submit.
  - `minApprovals` is accepted in the config and stored, but never enforced.

## Stage 4: Request and approval domain
- **Built:** `requestService.ts`, `approvalService.ts`, `requestRepository.ts`, `approvalRepository.ts`.
- **Decisions:** Authorization in the service layer, scoping in the repository layer, and transactions around submission and decisions.
- **Review notes:**
  - The transactions wrap the writes but not the checks.
  - There is no self-approval rule.
  - Unpublished versions can be used for new requests.
  - Rejection leaves later stages pending, so they keep appearing in queues.

## Stage 5: UI and client data flow
- **Built:** Pages, hooks, and panels, with config-driven form rendering.
- **Review notes:** The UI checks mirror the server for deciding. For editing they are stricter than the server, which lets admins edit drafts.

## Stage 6: Verification and docs
- **Built:** Four Vitest tests and the docs.
- **Review notes:**
  - The route test runs the real permission path, which is a good choice.
  - There are no positive-path tests and no transition tests beyond the DRAFT gate.
  - The original docs linked to absolute paths on one machine (`/c:/Users/Owner/Desktop/zz4/...`). This revision replaced them with repository-relative paths.

---

## Major decisions

### Shared request aggregate vs per-type tables
- **Options:**
  - Separate tables per type: tailored, but fragmented.
  - A single JSON blob: fast, but hard to validate.
  - A shared `Request` plus versioned config.
- **Choice:** Shared `Request` with `RequestTemplate` and `TemplateVersion`.
- **Junior / mid / senior:**
  - A junior optimizes the first screen.
  - A mid-level engineer notices duplicated CRUD.
  - A senior wants the tenth request type to need no new approval subsystem.
- **Review notes:** Achieved. Adding a template is just data, as the seed's four templates show.

### Prisma vs Drizzle
- **Choice:** Prisma 7 with the pg adapter.
- **Review notes:** Relations and nested includes keep `findById` readable (`zz4/src/repositories/requestRepository.ts:62-94`). The cost is over-fetching: every detail load pulls all stages, decisions, and audit logs.

### REST vs tRPC
- **Choice:** REST.
- **Review notes:**
  - Every route is short and identical in shape.
  - `handleRoute` always returns 200 on success.
  - It never logs unexpected errors.

### No multi-tenancy in v1
- **Choice:** Single organization.
- **Review notes:** The documented retrofit list is accurate. Add `User` and the globally unique keys (`email`, `key`, `requestNumber`) to it.

---

## PR Slices

### Slice 1: Auth, schema, and environment backbone
- **Files:** `zz4/prisma/schema.prisma`, `zz4/prisma/seed.ts`, `zz4/src/lib/db.ts`, `zz4/src/lib/auth/session.ts`, `zz4/src/lib/auth/permissions.ts`.
- **Reviewer focus:** Relations and enums, fail-closed token handling, and the pooled client.
- **Strong reviewer flag:**
  - Default secrets.
  - Unused enum values (`CANCELLED`, `SKIPPED`).
  - Audit-log cascade on request delete.
  - Only one seeded user has a manager.

### Slice 2: Dynamic template and workflow configuration
- **Files:** `workflow-schemas.ts`, `engine.ts`, `requestTemplateService.ts`, `requestTemplateRepository.ts`.
- **Reviewer focus:** Config refinements, materialization rules, and archive-then-publish.
- **Strong reviewer flag:**
  - Condition fields are not validated when the template is saved.
  - `minApprovals` is ignored.
  - `publishVersion` ignores template ownership and current status.

### Slice 3: Request aggregate and access scoping
- **Files:** `requestService.ts`, `requestRepository.ts`, `guards.ts`, `zz4/src/app/api/requests/route.ts`.
- **Reviewer focus:** List scoping, `assertRequestAccess`, `canEditDraft`, and template/version matching.
- **Strong reviewer flag:** A version-status check is missing, and `category` drift on `updateDraft`.

### Slice 4: Approval transitions and async notifications
- **Files:** `approvalService.ts`, `approvalRepository.ts`, `notificationService.ts`, the worker route.
- **Reviewer focus:** Only the current stage can be decided, decisions are persisted, and the worker is authenticated.
- **Strong reviewer flag:**
  - Self-approval.
  - Unguarded stage updates.
  - Downstream stages stay pending after a rejection.
  - The worker secret uses a non-constant-time compare.
  - No job leasing.

### Slice 5: UI and teaching docs
- **Files:** `request-detail-panel.tsx`, `template-admin-panel.tsx`, `docs/**`.
- **Reviewer focus:** UI actions map to APIs, and the docs point to real functions.
- **Strong reviewer flag:** Machine-specific absolute links in the docs.

---

## Senior review summary (ranked)

1. **Self-approval is possible.** `canActOnStage` does not exclude the submitter (`zz4/src/lib/auth/guards.ts:74-83`).
2. **New requests can use unpublished template versions** (`zz4/src/services/requestService.ts:91-99`). This bypasses whatever workflow the admin actually published.
3. **Concurrent approvals double-commit.** `markStageApproved` and the request updates do not guard on the current status (`zz4/src/repositories/approvalRepository.ts:62-70`, `zz4/src/repositories/requestRepository.ts:142-168`).
4. **Rejected requests stay in approvers' queues**, because downstream stages remain PENDING (`zz4/src/services/approvalService.ts:78-80`).
5. **`minApprovals` is a dead configuration field.**
6. **Auth hardening:** default JWT and worker secrets, roles stale for up to 12 hours, and silent 500s (`zz4/src/lib/http/responses.ts:6-16`).
7. **The repository layout does not run as committed.** The root configs point at `./src` and `prisma/`, which live under `zz4/`.
