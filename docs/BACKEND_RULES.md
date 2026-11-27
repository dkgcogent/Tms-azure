# Backend Design Rules — apps/api

These rules apply to everything inside `apps/api`. "Legacy code" is the routers, controllers and services moved from TMS, HRMS and Finance. "Suite code" is `src/suite/**` and anything new.

**Phase rule:** legacy code moves **as it is**. Its business logic, calculations, SQL and response shapes stay identical. The rules marked 🆕 apply to suite code and new endpoints. The rules marked 🔒 apply to everything, from day one.

## 1. Structure

```
apps/api/src/
├─ index.ts                 # build the app, mount modules; exported for Vercel
├─ config/                  # env.ts (validated), db.ts (one pool)
├─ suite/
│  ├─ auth/                 # login, me, change-password
│  ├─ rbac/                 # authenticate, requirePermission, permissionCache, permissionMap
│  ├─ adapters/             # tmsUser.ts, hrmsUser.ts, financeUser.ts (build req.user)
│  ├─ audit/                # auditMiddleware, auditService
│  ├─ users/                # suite user admin and provisioning
│  ├─ legacyAliases.ts
│  └─ errors.ts             # AppError and the error handler
├─ modules/
│  ├─ tms/    (index.ts → router)
│  ├─ hrms/   (index.ts → router)
│  └─ finance/(index.ts → router)
└─ cron/                    # Vercel Cron handlers
```

- 🔒 Each module exports **one** router from `modules/<m>/index.ts`, mounted at `/api/<m>`.
- 🔒 Modules **never import each other's code.** Cross-module data (Finance reading `hrms_employees` or `customer`) stays as the existing SQL, read-only, and is listed in TABLE_OWNERSHIP.md.
- 🆕 Layering in new code goes routes → controllers (HTTP only) → services (logic and SQL) → db. Controllers don't contain SQL.

## 2. Configuration and secrets

- 🔒 All config comes from `config/env.ts`, which validates `process.env` with zod at startup. If a required variable is missing, the server exits. **No fallback values for secrets** (`|| 'dev-secret'` is forbidden).
- 🔒 No secrets in code, docs, logs or error messages. That covers the DB, JWT, Azure, Twilio and SMTP values.
- 🔒 `.env` is never committed. Only `.env.example` is, with names and no values.
- 🔒 Legacy aliases for variable names (`DB_DATABASE`, `AZURE_CONTAINER_NAME`, …) are handled **only** in `env.ts`.

## 3. Database

- 🔒 There's **one** `mysql2` pool (`config/db.ts`), with `connectionLimit` from env (5 on serverless). Legacy `db.ts` and `config/database.ts` files re-export it.
- 🔒 **Every query is parameterised** (`?`). No string concatenation or template interpolation of values. Identifiers such as column names may only come from a hardcoded allow-list.
- 🔒 **No DDL at runtime in new code.** Schema changes go only through `db/migrations/V<yyyymmdd>_<nnn>__<desc>.sql`, which are idempotent and come with a rollback. The existing runtime `ALTER`s in legacy code stay until cleanup is approved.
- 🔒 **No DROP, RENAME or TRUNCATE, ever,** without a separately approved cleanup doc.
- 🔒 Writes that touch more than one table use a transaction: `conn.beginTransaction()` → commit or rollback, with `finally { conn.release() }`.
- 🔒 A module writes **only to tables it owns** (TABLE_OWNERSHIP.md). New cross-module writes need approval.
- 🆕 `SELECT *` isn't allowed in new code. List the columns, and never return `password_hash`.
- 🆕 Lists are paginated with `?page=&pageSize=` (default 50, max 500) and return `{ data, page, pageSize, total }`.

## 4. Auth and RBAC

- 🔒 The request pipeline for every protected route is `authenticate` → `attachModuleUser(module)` → `requirePermission(code)` → handler.
- 🔒 **No route without a permission.** `permissionMap.ts` maps `METHOD /path` → a permission code for every legacy route. A route missing from the map returns **403** and logs a warning. It's never left open.
- 🔒 The only public routes: `POST /api/auth/login`, `GET /health`, and `/api/cron/*` (which needs `CRON_SECRET` instead).
- 🔒 Permissions are loaded from the DB (`user_roles` → `role_permissions` → `permissions`) with a 60 s cache. They're **never** read from the request body, query string or JWT claims. The cache is cleared on any role change.
- 🔒 One `JWT_SECRET`, HS256, with expiry from `JWT_TTL`. The payload is `{ userId, name, modules[], roles[] }`. No permissions and no personal data beyond the name.
- 🔒 Passwords are hashed with bcrypt, cost ≥ 10. Login returns one generic message for a wrong user or a wrong password. Login is rate-limited (5 attempts per minute per IP plus login).
- 🔒 The adapters are the **only** place that builds the legacy `req.user` shapes. Legacy controllers keep their `authorizeRoles()` and role checks unchanged.
- 🆕 Data scoping: an employee or self-service role only gets its own rows. That filter is applied in the service from `req.suiteUser`, never from a client-supplied id.

## 5. API conventions (🆕 new endpoints; legacy shapes stay as they are)

- **URLs:** `/api/<module>/<resource>` in plural kebab-case, e.g. `/api/suite/users/:id/roles`.
- **Methods:** GET reads, POST creates, PUT/PATCH updates, DELETE soft-deletes (`is_active = 0`) unless it's approved as a hard delete.
- **Success response:** `{ success: true, data, meta? }`.
- **Error response:** `{ success: false, error: { code, message, details? } }`.
- **Status codes:** 400 validation, 401 no or invalid token, 403 no permission, 404 not found, 409 conflict, 422 business rule, 500 unexpected.
- **Validation:** every new endpoint validates `params`, `query` and `body` with zod (`validate(schema)` middleware). Unknown fields are stripped.
- **Formats:**
  - dates are ISO-8601 in UTC in the API; the frontend displays IST
  - money is a decimal string or a number with 2 dp, never floats used in further calculation
  - IDs are numbers

## 6. Errors and logging

- 🔒 One global error handler. Clients get `message` and `code` only. Stack traces and SQL errors never reach the client in production.
- 🔒 Async handlers are wrapped with `asyncHandler`, so a rejected promise reaches the error handler.
- 🔒 Logs are structured JSON (`level, msg, requestId, userId, module, route, ms`). They never contain passwords, tokens, hashes, bank details or full request bodies on auth or payroll routes.
- 🔒 No writing log files to disk. Vercel's filesystem is read-only, and `backend_errors.log`-style logging is removed.
- 🆕 Every request gets an `X-Request-Id`, which is returned in the response and included in the logs.

## 7. Audit

- 🔒 Every POST, PUT, PATCH and DELETE writes one `audit_logs` row: `actor_id` (central user), `actor_role`, `module`, `action` (`create`/`update`/`delete`/`approve`/`login`…), `entity`, `entity_id`, `before_json`, `after_json`, `ip`.
- 🔒 Secrets and password hashes are removed from `before_json` and `after_json`.
- 🔒 Audit failures are logged but never fail the user's request. Approvals and payment sheets are the exception: there the audit write is part of the same transaction.
- 🔒 Logins, failed logins, role changes and password resets are always audited.

## 8. Security

- 🔒 `helmet()`, and CORS restricted to the `CORS_ALLOWED_ORIGINS` allow-list (no `cors()` with defaults).
- 🔒 Body limit: 1 MB by default. 50 MB only on the specific PDF and upload routes that need it today.
- 🔒 Uploads:
  - multer in memory, then straight to Azure Blob
  - MIME type and extension allow-list
  - size limit per route
  - generated file names, never the original name used as a path
- 🔒 Downloads go through short-lived SAS URLs (≤ 15 min). The container is never public.
- 🔒 DB TLS is on. Certificate checking (`DB_SSL_CA`) is turned on once the Azure CA is configured.
- 🔒 Puppeteer PDF rendering: block network requests to anything but `data:` and `https://<own blob host>`, and set a 30 s timeout.
- 🆕 No `eval` or `Function()`, and no `child_process` with user input.

## 9. Serverless and cron

- 🔒 No `app.listen` on Vercel (guard it with `!process.env.VERCEL`). No in-memory state that must persist between requests, apart from caches. No `node-cron`.
- 🔒 Cron jobs are HTTP handlers under `/api/cron/<job>`. They check `Authorization: Bearer ${CRON_SECRET}`, can safely run twice, and log their start, end and count.
- 🔒 Heavy functions (Puppeteer PDF) get their own `vercel.json` `functions` config (memory and maxDuration).

## 10. Code quality

- 🔒 TypeScript with `strict: true` for suite code. Legacy TMS JS is allowed until phase 4, and new files are `.ts`.
- 🆕 No `any` in new code. Types for DB rows live in `types.ts` next to the service.
- 🆕 Files stay under about 400 lines. Duplicated helpers (Puppeteer launch, blob upload, date math) move to `src/lib/` **only when** behaviour stays identical.
- 🆕 Naming:
  - files `camelCase.ts`
  - classes and types `PascalCase`
  - DB columns `snake_case`
  - JSON fields keep whatever shape the endpoint already has; new endpoints use `camelCase`
- 🔒 No scratch or test scripts in `src/` (`temp_query.js`, `scratch.ts`). One-off scripts go in `scripts/` and are read-only by default.

## 11. Testing

- 🆕 Suite auth and RBAC: unit tests for `requirePermission`, the adapters, the permission cache and login. There's an integration test that every route in each module router is present in `permissionMap`.
- 🆕 Legacy modules: **characterisation tests** before moving each module. These record current responses for key endpoints (budget summary, invoice totals, payroll, billing) and must match exactly after the move.
- 🔒 Tests never run against the production DB. They use a local or staging MySQL with test data.

## 12. Definition of done (per endpoint or module move)

- [ ] It's covered by `requirePermission`, and the code is in `permissionMap`.
- [ ] Inputs are validated (new) or unchanged (legacy).
- [ ] The SQL is parameterised, and there's no runtime DDL in new code.
- [ ] Writes are audited.
- [ ] The response shape is identical to the old app (legacy), or uses the envelope (new).
- [ ] There are no secrets in code or logs, and the env vars are documented in ENV_VARS.md.
- [ ] Characterisation tests pass (legacy moves).
