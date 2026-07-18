# Build Journal

## Stage 1 — Architecture lock
- Built: the core shape of the system before scaffolding.
- Decisions made: use Next.js, Prisma, PostgreSQL, REST, a shared `Request` aggregate, versioned template definitions, and explicit service/repository boundaries.
- Why: the app is backend-heavy CRUD with workflow state, so the main risk was hidden business logic and brittle request-type sprawl.

## Stage 2 — Persistence and auth backbone
- Built: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma), [prisma/seed.ts](/c:/Users/Owner/Desktop/zz4/prisma/seed.ts), [src/lib/db.ts](/c:/Users/Owner/Desktop/zz4/src/lib/db.ts), [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts), and [src/lib/auth/permissions.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/permissions.ts).
- Decisions made: cookie-backed signed sessions instead of bringing in a larger auth framework; explicit role permissions from day one.
- Why: the teaching goal is to show the auth/session boundary directly in code, not hide it in framework defaults.

## Stage 3 — Dynamic form and workflow config
- Built: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts), [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts), [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts), and [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts).
- Decisions made: store forms and workflows as validated JSON on version rows, then materialize stages at submission time.
- Why: it keeps admin tooling flexible without making historical requests dependent on the latest config.

## Stage 4 — Request and approval domain
- Built: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts), and [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts).
- Decisions made: service-layer authorization, repository-layer scoping, and transaction boundaries around submission and stage decisions.
- Why: this is where enterprise CRUD systems usually decay into “just update a row,” so the boundaries had to stay explicit.

## Stage 5 — UI and client data flow
- Built: pages under [src/app](/c:/Users/Owner/Desktop/zz4/src/app), hooks in [src/hooks](/c:/Users/Owner/Desktop/zz4/src/hooks), and major panels in [src/components](/c:/Users/Owner/Desktop/zz4/src/components).
- Decisions made: React Query over thin REST routes; config-driven form rendering rather than template-specific React forms.
- Why: the frontend should reveal the backend model instead of obscuring it with duplicated state or hidden business rules.

## Stage 6 — Verification and docs
- Built: tests in [src/test](/c:/Users/Owner/Desktop/zz4/src/test) and the architecture/learning docs under [docs](/c:/Users/Owner/Desktop/zz4/docs).
- Decisions made: light but load-bearing tests plus flow-first docs tied to real files and functions.
- Why: the project is meant to teach how stronger engineers read systems through code paths, not just how they ship screens.

## Major Decisions

### Decision: Shared request aggregate vs per-request-type tables
- Why this matters: It determines how much code gets duplicated across access, purchase, onboarding, and policy-exception flows.
- Options considered:
- Separate tables per request type. Pro: each table can be tailored. Con: approval logic, audit logic, and reporting fragment quickly.
- One giant JSON blob with minimal structure. Pro: fastest to start. Con: validation and queryability collapse under growth.
- Shared `Request` aggregate plus versioned form/workflow config. Pro: common lifecycle, common reporting, common audit path. Con: requires a stronger validation layer.
- Choice: shared `Request` aggregate with `RequestTemplate` and `TemplateVersion`.
- Why chosen: it preserves a consistent workflow engine and API surface while still allowing each request type to vary through configuration.
- Junior/mid/senior lens: a junior often optimizes for the easiest first screen; a mid-level engineer notices duplicate CRUD paths; a senior cares that the tenth request type should not require a new approval subsystem.

### Decision: Prisma vs Drizzle
- Why this matters: the database layer is central in a workflow app with transactions, enums, and rich relation graphs.
- Options considered:
- Prisma. Pro: readable schema, relation ergonomics, straightforward client generation. Con: more abstraction and runtime weight.
- Drizzle. Pro: SQL-like control. Con: more manual work for this many relation-heavy teaching examples.
- Choice: Prisma.
- Why chosen: the schema and repository layers are easier for a junior-to-mid engineer to read and extend in this project shape.
- Junior/mid/senior lens: a junior sees “fewer lines”; a mid-level engineer notices migration and relation ergonomics; a senior notices how fast the team can review risky data-boundary changes.

### Decision: REST APIs vs tRPC
- Why this matters: it shapes how clearly the boundary between route, validation, service, and repository is exposed.
- Options considered:
- REST. Pro: explicit HTTP surface, easy to trace, works well with React Query. Con: more DTO wiring.
- tRPC. Pro: tight client/server typing. Con: hides some HTTP boundary decisions that are worth teaching in this project.
- Choice: REST.
- Why chosen: the learning goal benefits from visible route files, explicit request schemas, and traceable API flows.
- Junior/mid/senior lens: a junior notices the extra boilerplate, a mid-level engineer notices the clearer separation, and a senior notices how much easier incidents are to debug with explicit boundaries.

### Decision: No multi-tenancy in v1
- Why this matters: tenant scoping changes every data access boundary if included.
- Options considered:
- Add tenants now. Pro: future-proof for SaaS. Con: complexity not justified by the stated internal-product scope.
- Single-organization app with tenant-ready boundaries. Pro: simpler v1 and still extensible later. Con: requires disciplined ownership scoping.
- Choice: single-organization app without `tenantId`.
- Why chosen: the requirement describes an enterprise internal workflow app, not a multi-org SaaS platform.
- Junior/mid/senior lens: a junior may ignore future expansion entirely, a mid-level engineer thinks about adding `tenantId` later, and a senior designs repository/session boundaries so that future change stays bounded.

## PR Slices

### Slice 1 — Auth, schema, and environment backbone
- Purpose in one sentence: establish persistence, auth, and environment wiring before feature code lands.
- Novel logic files: [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma), [prisma/seed.ts](/c:/Users/Owner/Desktop/zz4/prisma/seed.ts), [src/lib/db.ts](/c:/Users/Owner/Desktop/zz4/src/lib/db.ts), [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts), [src/lib/auth/permissions.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/permissions.ts)
- Reviewer focus: verify model relationships and enums in [prisma/schema.prisma](/c:/Users/Owner/Desktop/zz4/prisma/schema.prisma); verify fail-closed token handling in [src/lib/auth/session.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/session.ts); verify the Prisma adapter and pooled client in [src/lib/db.ts](/c:/Users/Owner/Desktop/zz4/src/lib/db.ts).
- Strong reviewer flag: a junior may approve default auth secrets or connection handling without asking how invalid tokens fail.

### Slice 2 — Dynamic template and workflow configuration
- Purpose in one sentence: make request types configurable without making historical requests mutable.
- Novel logic files: [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts), [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts), [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts), [src/repositories/requestTemplateRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestTemplateRepository.ts)
- Reviewer focus: verify config validation refinements in [src/lib/validation/workflow-schemas.ts](/c:/Users/Owner/Desktop/zz4/src/lib/validation/workflow-schemas.ts); verify stage materialization rules in [src/lib/workflows/engine.ts](/c:/Users/Owner/Desktop/zz4/src/lib/workflows/engine.ts); verify archive-then-publish behavior in [src/services/requestTemplateService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestTemplateService.ts).
- Strong reviewer flag: a junior may approve “publish” logic that updates the old version in place.

### Slice 3 — Request aggregate and access scoping
- Purpose in one sentence: implement request CRUD with explicit ownership and approver visibility rules.
- Novel logic files: [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts), [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts), [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts), [src/app/api/requests/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/requests/route.ts)
- Reviewer focus: verify the list-scoping query in [src/repositories/requestRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/requestRepository.ts); verify `assertRequestAccess()` and `canEditDraft()` in [src/lib/auth/guards.ts](/c:/Users/Owner/Desktop/zz4/src/lib/auth/guards.ts); verify template-version matching in [src/services/requestService.ts](/c:/Users/Owner/Desktop/zz4/src/services/requestService.ts).
- Strong reviewer flag: a junior may approve an access check that covers submitters but forgets pending approvers.

### Slice 4 — Approval transitions and async notifications
- Purpose in one sentence: add reviewer decisions, request finalization, and outbox-backed notifications.
- Novel logic files: [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts), [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts), [src/services/notificationService.ts](/c:/Users/Owner/Desktop/zz4/src/services/notificationService.ts), [src/app/api/worker/notifications/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts)
- Reviewer focus: verify current-stage-only decisions in [src/services/approvalService.ts](/c:/Users/Owner/Desktop/zz4/src/services/approvalService.ts); verify decision persistence in [src/repositories/approvalRepository.ts](/c:/Users/Owner/Desktop/zz4/src/repositories/approvalRepository.ts); verify worker authentication and retry handling in [src/app/api/worker/notifications/route.ts](/c:/Users/Owner/Desktop/zz4/src/app/api/worker/notifications/route.ts).
- Strong reviewer flag: a junior may approve a decision path that checks role but not the specific stage assignment.

### Slice 5 — UI and teaching docs
- Purpose in one sentence: expose the backend model through a usable frontend and finish the code-anchored docs.
- Novel logic files: [src/components/requests/request-detail-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-detail-panel.tsx), [src/components/admin/template-admin-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/admin/template-admin-panel.tsx), [docs/architecture/request-lifecycle.md](/c:/Users/Owner/Desktop/zz4/docs/architecture/request-lifecycle.md), [docs/learning/flow-traces.md](/c:/Users/Owner/Desktop/zz4/docs/learning/flow-traces.md)
- Reviewer focus: verify UI actions map cleanly to the API routes in [src/components/requests/request-detail-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/requests/request-detail-panel.tsx); verify template admin only creates new versions in [src/components/admin/template-admin-panel.tsx](/c:/Users/Owner/Desktop/zz4/src/components/admin/template-admin-panel.tsx); verify docs point to real functions and paths in [docs/learning/flow-traces.md](/c:/Users/Owner/Desktop/zz4/docs/learning/flow-traces.md).
- Strong reviewer flag: a junior may approve docs that sound right but are not actually traceable to the code.
