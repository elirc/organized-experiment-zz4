# Internal Request & Approval Platform

A production-style enterprise workflow app for access requests, purchase requests, onboarding requests, and policy exceptions. The app uses versioned dynamic forms, configurable approval chains, explicit RBAC, audit logs, and an async notification outbox.

## Stack

- Next.js App Router + React 19
- TypeScript
- PostgreSQL
- Prisma 7 with `@prisma/adapter-pg`
- Tailwind CSS
- Zod
- TanStack Query
- REST APIs
- Vitest

## Local Setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL`, `AUTH_SECRET`, and `WORKER_SHARED_SECRET`.
3. Run `npm run db:generate`.
4. Run `npm run db:push`.
5. Run `npm run db:seed`.
6. Run `npm run dev`.

## Demo Credentials

All seeded users in [prisma/seed.ts](/c:/Users/Owner/Desktop/zz4/prisma/seed.ts) use the password `Password123!`.

- Employee: `alice.employee@corp.local`
- Manager: `mary.manager@corp.local`
- Admin: `admin.platform@corp.local`

## Verification

- `npm run lint`
- `npm test`
- `npm run build`

## Learn The Codebase

Start with [docs/architecture/README.md](/c:/Users/Owner/Desktop/zz4/docs/architecture/README.md) and then follow [docs/learning/guided-reading-path.md](/c:/Users/Owner/Desktop/zz4/docs/learning/guided-reading-path.md).
