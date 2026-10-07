# Auth And Permissions

Paths are relative to the repository root. The source lives under `zz4/`.

## 1. Sessions are stateless JWTs

- **Login.** `POST /api/auth/login` (`zz4/src/app/api/auth/login/route.ts:16-24`) parses `loginSchema`, then calls `authService.login(email, password)` (`zz4/src/services/authService.ts:18-47`):
  - `userRepository.findByEmail`, then `bcrypt.compare`, with the same "Invalid email or password." message for both failures;
  - a `session.login` audit row (`:33-39`);
  - it returns `{ userId, email, name, role }`.
- **Cookie.** `persistSessionCookie` (`zz4/src/lib/auth/session.ts:45-56`) signs that object as an HS256 JWT with `iat` and a 12-hour `exp` (`:32-38`). It stores the JWT in the `irp_session` cookie: `httpOnly`, `sameSite: "lax"`, `secure` in production, `maxAge` 12h.
- **Verification.** `getServerSession()` (`:63-78`) reads the cookie and runs `jwtVerify`. Any failure (bad signature, expired, malformed) returns `null`, the same result as a missing cookie (`:71-77`). `requireServerSession()` (`:80-88`) turns `null` into a 401.
- **Secret.** `AUTH_SECRET`, falling back to `"dev-only-secret-change-me"` (`:27-30`; `getDevSafeEnv`, `zz4/src/lib/utils/env.ts:11-13`).

Consequences of stateless sessions:
- **Role changes do not apply until the token expires.** The role is read from the JWT payload, not the database, so a demoted admin keeps admin rights for up to 12 hours.
- **Logout cannot revoke anything.** `POST /api/auth/logout` deletes the cookie (`session.ts:58-61`). A copied token stays valid until `exp`.
- **Deleted users keep working.** Nothing re-checks that `userId` still exists.

## 2. Permissions

`rolePermissionMap` (`zz4/src/lib/auth/permissions.ts:26-74`) maps 8 roles to 8 permissions:

| Permission | EMPLOYEE | MANAGER / SECURITY / PROCUREMENT / HR / COMPLIANCE / IT | ADMIN |
| --- | --- | --- | --- |
| `CREATE_REQUEST` | yes | yes | yes |
| `VIEW_OWN_REQUESTS` | yes | yes | yes |
| `VIEW_APPROVAL_QUEUE` | - | yes | yes |
| `DECIDE_ASSIGNED_APPROVALS` | - | yes | yes |
| `VIEW_ADMIN_SURFACES` | - | - | yes |
| `MANAGE_TEMPLATES` | - | - | yes |
| `VIEW_ALL_REQUESTS` | - | - | yes |
| `PROCESS_NOTIFICATION_JOBS` | - | - | yes |

Four permissions are **declared but never checked** outside `permissions.ts`: `CREATE_REQUEST`, `VIEW_OWN_REQUESTS`, `VIEW_ADMIN_SURFACES`, and `PROCESS_NOTIFICATION_JOBS`. The worker endpoint uses a shared secret instead (section 5). `isOperationalRole` (`:80-82`) is never called either.

## 3. Where permission checks happen

| Check | Location |
| --- | --- |
| `VIEW_APPROVAL_QUEUE` | `approvalService.listQueue` (`zz4/src/services/approvalService.ts:24`); page `zz4/src/app/approvals/page.tsx:6` |
| `DECIDE_ASSIGNED_APPROVALS` | `approvalService.decideRequest` (`:45`) |
| `MANAGE_TEMPLATES` | `requestTemplateService.createTemplateVersion` (`zz4/src/services/requestTemplateService.ts:62`), `publishVersion` (`:129`); page `zz4/src/app/admin/templates/page.tsx:6` |
| `VIEW_ALL_REQUESTS` | `canAccessRequest`, `canEditDraft` (`zz4/src/lib/auth/guards.ts:41`, `:71`); `requestService.listRequests` (`zz4/src/services/requestService.ts:128`) |
| admin template visibility | `listTemplates` checks `session.role === "ADMIN"` directly (`requestTemplateService.ts:45`), **not** a permission |

Routes only authenticate. Authorization lives in services, so a new route that calls a repository directly would skip it.

Page guards (`guards.ts:85-103`) redirect to `/login` or `/dashboard`. They are navigation affordances, and the API stays authoritative.

## 4. Entity-aware access

**Viewing a request.** `canAccessRequest` (`guards.ts:40-62`) returns true when any of these hold:
- the caller has `VIEW_ALL_REQUESTS` (admin);
- the caller is the submitter;
- the request has a **pending** stage that is either a `MANAGER` stage resolved to the caller, or a `ROLE` stage whose `requiredRole` equals the caller's role.

After a stage is decided, its approver loses read access, unless they also have a later pending stage. `requestService.getRequestById` applies it after `findById` (`requestService.ts:134-152`). That is a fetch-then-check pattern, which is acceptable here because the row is never returned before the check.

**Listing requests.** `listVisibleRequests` (`zz4/src/repositories/requestRepository.ts:17-60`) expresses the same rule as a Prisma `where` (`:31-46`). The rule is applied in the query, not after it.

**Editing drafts.** `canEditDraft(session, submitterId, status)` (`guards.ts:70-72`) requires status `DRAFT`, and that the caller is the submitter **or an admin**. So admins can edit and submit other people's drafts. The UI only offers this to the submitter (`zz4/src/components/requests/request-detail-panel.tsx:35`).

**Deciding a stage.** `canActOnStage` (`guards.ts:74-83`) passes when a `MANAGER` stage is resolved to the caller, or when a `ROLE` stage's role equals the caller's role. It never checks that the caller is **not the submitter**. If a `SECURITY` user who has a manager submits a privileged access request, they can approve its Security stage themselves. With the seed this cannot happen yet, because only Alice has a manager, but nothing in the code prevents it.

## 5. The worker endpoint

`POST /api/worker/notifications` (`zz4/src/app/api/worker/notifications/route.ts:17-28`) compares the `x-worker-secret` header with `WORKER_SHARED_SECRET`, using `!==` (`:21`). That comparison is not constant-time, and the secret has a public default. A mismatch throws `AuthorizationError` (403). No session is involved.

## Multi-tenancy

There is none. Isolation is by submitter and stage assignment. A `tenantId` retrofit would touch:
- the tenant-owned models: `RequestTemplate`, `TemplateVersion`, `Request`, `RequestStage`, `AuditLog`, `NotificationJob`, and `User`;
- the JWT payload (`SessionUser`, `session.ts:20-25`);
- every repository `where`, including the queue query (`zz4/src/repositories/approvalRepository.ts:45-60`) and dashboard counts (`requestRepository.ts:170-198`);
- `RequestTemplate.key @unique`, which is global today.

## Senior review findings

1. **Self-approval is possible.** `canActOnStage` has no `submitterId !== session.userId` check (`guards.ts:74-83`).
2. **Unpublished template versions can be used.** `loadTemplateVersionForDraft` checks only that `version.templateId` matches (`requestService.ts:91-99`). It never checks `status === "PUBLISHED"`. A draft or archived version, perhaps one with a weaker workflow, can be named in `templateVersionId`. `findPublishedTemplateVersion` exists (`zz4/src/repositories/requestTemplateRepository.ts:47-58`) but has no callers.
3. **Stale JWT roles for 12 hours**, no revocation, and a default secret.
4. **The worker secret comparison is not constant-time**, and its default is public.
5. **Errors are swallowed.** `handleRoute` never logs unexpected errors (`zz4/src/lib/http/responses.ts:6-16`). Every 500 is invisible on the server.

## Exercises

1. **Goal:** Confirm that past approvers lose access.
   **Check:** In `canAccessRequest`, stages with `status !== "PENDING"` return false (`guards.ts:50-52`). Mary approves Alice's onboarding request. The next pending stage is HR, so Mary's next `GET /api/requests/:id` returns 403 "You cannot view this request."
2. **Goal:** Find the response code when Ivan (IT) tries to decide a stage assigned to HR.
   **Check:** He passes `DECIDE_ASSIGNED_APPROVALS`. Then `canActOnStage` fails, and `approvalService.ts:63-65` throws `ConflictError`, so the response is **409**, not 403.
3. **Goal:** Show that `listQueue` and `canAccessRequest` agree.
   **Check:** Compare `findQueueForActor`'s `where` (`approvalRepository.ts:47-50`: pending, and `resolvedApproverId == user` OR `requiredRole == role`) with `guards.ts:49-61`. One small difference: the queue query does not check `actorKind`, so a `MANAGER` stage with a non-null `requiredRole` would match by role. The engine always sets `requiredRole: null` for manager stages (`zz4/src/lib/workflows/engine.ts:91`), so this cannot happen today.
