# Internal Request & Approval Platform

An internal workflow app for a single organization. It handles four request categories: access, purchase, onboarding, and policy exception. Admins author **versioned templates**, each with a dynamic form definition and an approval workflow definition stored as JSON. When an employee submits a request, the workflow is evaluated against their answers and **materialized** into concrete approval stages. Approvers act on one stage at a time. Every change writes an audit row, and submissions and decisions enqueue notification jobs into an outbox table that a separate worker endpoint drains.

## Repository layout (read this first)

The application source lives in the **`zz4/` subfolder**: `zz4/src/`, `zz4/prisma/`, `zz4/public/`. The tool configuration files sit at the **repository root**: `package.json`, `tsconfig.json`, `vitest.config.ts`, `prisma.config.ts`, `next.config.ts`, `eslint.config.mjs`. Those root configs refer to `./src` and `prisma/...`:
- `vitest.config.ts` uses `include: ["src/test/**/*.test.ts"]`, `setupFiles: ["./src/test/setup.ts"]`, and the `@` alias to `./src`;
- `tsconfig.json` maps `@/*` to `./src/*`;
- `prisma.config.ts` uses `schema: "prisma/schema.prisma"`.

As committed, none of those paths exist at the root. Before any script can work, the configs and the source need to share a directory: either move `zz4/*` up a level, or copy the configs into `zz4/`. Every path in these docs is written relative to the repository root, with the `zz4/` prefix included.

## Stack (from `package.json`)

Next.js App Router with React 19, TypeScript, PostgreSQL through Prisma 7 with `@prisma/adapter-pg` (`zz4/src/lib/db.ts`), Zod, TanStack Query, `jose` for JWT sessions, bcryptjs, Tailwind, and Vitest with jsdom.

## Setup

1. Provide environment variables. There is **no `.env.example`** in the repo. Variables:
   - `DATABASE_URL`: **required**. `getRequiredEnv` throws without it (`zz4/src/lib/utils/env.ts:1-9`, used at `zz4/src/lib/db.ts:27`). `prisma.config.ts` also reads it through `dotenv/config`.
   - `AUTH_SECRET`: the JWT signing key. It falls back to `"dev-only-secret-change-me"` (`zz4/src/lib/auth/session.ts:27-30`).
   - `WORKER_SHARED_SECRET`: the notification worker header secret. It falls back to `"dev-worker-secret-change-me"` (`zz4/src/app/api/worker/notifications/route.ts:21`).
2. `npm run db:generate`, then `npm run db:push`. There are no migrations, so the schema is pushed directly.
3. `npm run db:seed`. The seed **deletes all rows** first (`zz4/prisma/seed.ts:136-143`).
4. `npm run dev`

## Demo credentials

All seeded users share the password `Password123!` (`zz4/prisma/seed.ts:6`). There are eight users, one per role (`:16-23`):

| Email | Role | Manager |
| --- | --- | --- |
| `alice.employee@corp.local` | EMPLOYEE | Mary |
| `mary.manager@corp.local` | MANAGER | none |
| `sam.security@corp.local` | SECURITY | none |
| `paula.procurement@corp.local` | PROCUREMENT | none |
| `harper.hr@corp.local` | HR | none |
| `cameron.compliance@corp.local` | COMPLIANCE | none |
| `ivan.it@corp.local` | IT | none |
| `admin.platform@corp.local` | ADMIN | none |

Only Alice has a manager. Every seeded workflow starts with a `MANAGER` stage, and `buildWorkflowStages` refuses to materialize a manager stage when the submitter has no manager (`zz4/src/lib/workflows/engine.ts:83-85`). So **only Alice can successfully submit a request** with the seed data. Everyone else's submit returns 409.

## Seeded templates (`zz4/prisma/seed.ts:26-130`)

- `access-standard`: Manager approval, then Security only if `requiresPrivilegedAccess == true`.
- `purchase-standard`: Manager, then Procurement if `amount >= 1000`, then Compliance if `amount >= 10000`.
- `onboarding-standard`: Manager, then HR, then IT.
- `policy-exception-standard`: Manager, then Compliance, then Security if `sensitivity == "HIGH"`.

## Commands

`npm run lint`, `npm test` (`vitest run`), `npm run build`. These docs do not report their results. Run them yourself after fixing the layout.

## Learn the codebase

Start with `docs/architecture/README.md`, then `docs/learning/guided-reading-path.md`. Earlier versions of these docs linked to absolute paths on one machine (`/c:/Users/Owner/Desktop/zz4/...`). Those links have been replaced with repository-relative paths.
