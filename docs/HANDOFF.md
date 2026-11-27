# Cogent Suite — Handoff (read this first)

Last updated: 2026-11-27. Written so a new Claude session (or person) can continue without the old chat.
**No secrets are in this file or anywhere in the repo.** Real values live only in `.env` files that are never committed.

---

## 0. Latest status (2026-11-27, end of day): read this first

- **Local test environment works end to end (owner confirmed).**
  - Portable MySQL 8.0.46 at `D:\Cogent\local-mysql`, localhost only. Start it with `mysqld --defaults-file=D:\Cogent\local-mysql\my.ini`.
  - Restored from the owner's backup `C:\Users\HP\Documents\dumps\congent.sql`.
  - Migrations **000–007 have been run locally**. 007 now also creates missing `users` rows.
  - Web app: http://localhost:5176 (ports 5173–5175 are taken on this PC).
  - `.env` points at the local DB. The live values are commented out in it.
- **Not run on live yet.** Order for live:
  1. Review the 008 conflict report (duplicate people: Raghav, Ujjawal, Gaurav, Suraj, and the admin test accounts).
  2. Fill `user_merge_overrides`.
  3. Run 000→007 on `tmsdatabase`.
- **Owner decisions since phase 4:**
  - Login page uses the TMS look: a card on the truck photo.
  - `SUITE_TEMP_PASSWORD` sets a fixed temporary password.
  - `SUITE_FORCE_PASSWORD_CHANGE=false`.
  - **Old logic only, no data isolation.** The HRMS guard was reverted in 4c7b46f; it can be restored from 7c82bff.
  - Unused files removed.
  - One `.env` at the repo root.
- **Test-only changes in the local DB** (not in the migrations):
  - Six test accounts share one local-only test password (ask the owner; never used on live).
  - `Admin` was restored to its original HRMS password.
- **Still open:**
  - Rotate the leaked secrets.
  - Set the Vercel env vars, deploy and cut over.
  - The old apps' env files: keep until cutover.
  - The TMS daily expiry job: off, as in the old app.
  - Fix or remove the invalid system env var `AZURE_STORAGE_CONNECTION_STRING` on this PC.

---

## 1. The goal (owner's brief, condensed)

Merge three existing apps in `D:\Cogent` into ONE **Cogent Suite**:
- one repo (`D:\Cogent\cogent-suite`), one Vercel deployment, **one login**, suite-level roles per module
- all three apps ALREADY share ONE MySQL database: **`tmsdatabase` on Azure** — do NOT create a new DB, do NOT move data
- **one frontend app**, but each module's code stays in its **own folder** (TMS separate, HRMS separate, Finance separate)
- business logic, calculations, SQL results and API response shapes stay **identical** — only move code and rewire auth/routing

| App | Old location | Stack |
|---|---|---|
| TMS | `D:\Cogent\Tms-azure` | React 18 + Vite + antd/react-bootstrap; Express (`server.js` + `backend/routes`, JS) |
| HRMS | `D:\Cogent\HRMS-azure\hrms-main\hrms-main` | `frontend-hrms` React 19 CRA + MUI 7; `backend-hrms` Express + TS |
| Finance | `D:\Cogent\Finance-azure` | `finance_frontend` React 19 + Vite + Tailwind/shadcn; `finance_backend` Express + TS |

`D:\Cogent\Finance-azure\Tms-azure` is an **empty folder**, unused. Leave it.

## 2. Hard rules from the owner (must follow)

1. **Plan first, then stop for approval.** Build in order: (1) foundation ✅ → (2) HRMS ✅ → (3) Finance → (4) TMS. **Stop for review after each phase.**
2. **Never run npm, builds, migrations, deployments or git commands, and never connect to the DB, without the owner's explicit "do it"** (approval is per action, not standing).
3. **Never drop, rename or delete tables or files** in the old apps or DB. Cleanup ideas go to `docs/CLEANUP_PROPOSALS.md` only.
4. **No secrets in code or docs.** DB, JWT, Azure Blob, Twilio, SMTP values → env only.
5. Every create/update/delete is written to `audit_logs`.
6. Never run migrations on the live `tmsdatabase` before they've been tested on a staging copy.

## 3. Status

| Phase | State | Verified |
|---|---|---|
| 0 Discovery + planning docs | ✅ done, approved | read-only DB probe on live DB |
| 1 Monorepo, API, suite login/RBAC, shell, admin, migrations | ✅ written | typecheck ✓, tests ✓, build ✓ — **not run against a DB** |
| Frontend restructure (one app, module folders) | ✅ done | typecheck ✓, build ✓ |
| 2 HRMS moved in | ✅ written | typecheck ✓ (suite strict + HRMS original settings), 20/20 tests ✓, build ✓, chunk guard ✓ — **not run against a DB, not opened in a browser** |
| Staging DB test of phases 1–2 | ⏳ **blocked: no staging DB exists** | — |
| 3 Finance moved in (`modules/finance/{backend,frontend}`) | ✅ written — see PHASE3_FINANCE.md | typecheck ✓, 26/26 tests ✓, build ✓, chunk guard ✓ — **not run against a DB, not opened in a browser** |
| 4 TMS moved in (`modules/tms/{backend,frontend}`, JS kept) | ✅ written — see PHASE4_TMS.md | typecheck ✓, 31/31 tests ✓, API load check ✓, build ✓, chunk guard ✓, CSS scope ✓ — **not run against a DB, not opened in a browser** |
| Cutover | ⏳ checklist written (`USER_MERGE_PLAN.md` §8) | — |

**Migrations 000–008 have NOT been run anywhere.**

## 4. Decisions already made (don't re-ask)

- Role mapping approved (`ROLE_PERMISSION_MATRIX.md` §3). In particular:
  - `users.role = admin` (13 rows) → **TMS Admin + Finance Admin** (keeps today's behaviour)
  - `vendor` / `customer` → TMS portal roles only (⚠ they lose Finance access they accidentally had)
  - whoever had Admin in all 3 modules in the original `user_roles` → **Super Admin**
- Reuse existing tables: `central_users` (extend with ALTERs), `roles`, `user_roles(user_id, role_id, module)`. A suite role = (role name, module), e.g. HRMS_ADMIN = (Admin, hrms). No `suite_*` tables.
- Module codes are lowercase: `suite`, `tms`, `hrms`, `finance` (match existing `user_roles.module`).
- Login = email **or** username (HRMS staff use employee codes like `EMP001`, `CLPL/2026/001`).
- HRMS's own login is retired; new employees no longer get `password123` (suite hook replaces it, admin resets via Users & access).
- HRMS uploads stay public (as before) because `<img>` can't send a token — listed in CLEANUP_PROPOSALS.
- One frontend, modules in separate folders; modules never import each other.
- Whole web app on React 19 + React Router 7 (HRMS needed it).

## 5. Key facts about the database (from read-only probe, 2026-11-27)

- `users` 22 rows (TMS + Finance login, same rows), `hrms_users` 12 rows (login by **username**, `email` NULL in all rows → identity email comes from `hrms_employees.email`), `central_users` **2 rows** (not empty), `roles` 10, `user_roles` 4 (already FK to `central_users`).
- `modules`, `permissions`, `role_permissions`, `user_id_map` did not exist → created by migrations 002/003.
- Only 2 automatic email matches between `users` and HRMS; other probable duplicates go to the conflict report for manual linking (`user_merge_overrides`).
- Old FKs: `employee_imprests.user_id → users`; several `hrms_*` tables → `hrms_users`. The suite keeps passing **old ids** to old code via `user_id_map`.
- HRMS needs its own pool options: `dateStrings: true`, `timezone: '+05:30'` (results depend on it).
- Some code references tables that don't exist (e.g. HRMS `birthday_reminders`, `id_cards`; TMS `hub`, `purchaseorder` + 5 views) — these features fail today; behaviour kept, listed in TABLE_OWNERSHIP §7.

## 6. Repo map (`D:\Cogent\cogent-suite`)

> **Layout change 2026-11-27 (owner decision "B"):** each module now lives in ONE folder with its frontend and
> backend side by side, in its ORIGINAL language (TMS backend stays JS, no conversions):
> ```
> modules/hrms/{backend,frontend}      was apps/api/src/modules/hrms + apps/web/src/modules/hrms
> modules/finance/{backend,frontend}   was apps/api/src/modules/finance + apps/web/src/modules/finance
> modules/tms/{backend,frontend}       was apps/api/src/modules/tms + apps/web/src/modules/tms
> ```
> Still one API (`apps/api` mounts `modules/*/backend`), one web app (`apps/web` lazy-loads `@modules/<m>/frontend`),
> one login, one deployment. Shared helpers stay in the apps: `apps/api/src/modules/placeholder.ts`,
> `apps/web/src/modules/_shared`. Vite: `@modules` alias, `server.fs.allow`, `resolve.dedupe` for React (root
> node_modules holds a different React). Paths below marked `src/modules/<m>` now mean `modules/<m>/{backend|frontend}`.
>
> **Phase 3 progress:** Finance backend moved to `modules/finance/backend` (legacy copy minus app.ts/init_db/test_error/
> auth feature; replaced `legacy/config/database.ts` + `legacy/middleware/auth.ts`; `permissionMap.ts` for all 57 routes +
> `apps/api/test/financePermissionMap.test.ts`; `tsconfig.finance.json`; MIGRATED.finance = true; invoicing large-body
> routes; deps added). Finance frontend done too (see PHASE3_FINANCE.md). Open: Puppeteer network lock, Vercel memory for Chromium.
> `cogent-master`: not moved (CLEANUP_PROPOSALS). **Layout verified: typecheck ✓, tests ✓, build ✓.**

```
api/index.ts                       Vercel serverless entry → apps/api
apps/api/                          ONE backend (Express + TS)
  src/index.ts                     app: helmet, CORS, body limits, aliases, mounts; MIGRATED flags per module
  src/config/{env,db}.ts           validated env (no fallback secrets), suite pool
  src/suite/                       auth, rbac (authenticate, requirePermission, permissionMap, cache),
                                   adapters (legacy req.user), audit, users (provisioning), legacyAliases, errors
  src/modules/hrms/                ✅ index.ts (router), permissionMap.ts (378 routes), legacyLoader.ts,
                                   employeeLoginSync.ts, legacy/ (moved HRMS backend)
  src/modules/{finance,tms}/       placeholders (501 NOT_MIGRATED)
  src/cron/                        /api/cron/* (CRON_SECRET); tms-expiry-check placeholder
  tsconfig.json / tsconfig.hrms.json   strict suite check / HRMS with its original settings
  test/                            vitest: permission maps, adapters, seed consistency, security
apps/web/                          ONE frontend (Vite + React 19 + TS)
  src/app, shell, features/        suite: providers, router, layout, auth, dashboard, users, audit, errors
  src/modules/hrms/                ✅ index.tsx, routes.tsx (from HRMS App.tsx), router.tsx (@hrms/router shim),
                                   styles/module.css (scoped), legacy/ (moved HRMS frontend)
  src/modules/{finance,tms}/       skeletons: index, routes, paths, services/<m>Api.ts, styles, README
  src/modules/_shared/             createModuleClient, ModulePlaceholder
  src/components/ui, hooks, lib, styles
  scripts/check-chunks.mjs         post-build guard: shell must never load a module chunk eagerly
packages/shared/                   module codes, role names, PERMISSIONS catalogue + ROLE_GRANTS, auth types
db/migrations/                     V20261201_000…008 (+ .rollback.sql). NOT RUN.
docs/                              see §9
```

## 7. How to run (only with the owner's "do it")

```powershell
cd D:\Cogent\cogent-suite
npm install
npm run typecheck      # API strict + HRMS original settings + web
npm test               # 20 tests
npm run build          # web build + chunk guard
copy .env.example .env # owner fills values locally; API refuses to start without JWT_SECRET (>=32 chars)
npm run dev:api        # http://localhost:5000/health
npm run dev:web        # http://localhost:5173 (proxies /api to :5000)
```
Migrations: mysql CLI (000 uses DELIMITER), MySQL 8.0.19+, **staging copy first**: 000→006, review 008, fill `user_merge_overrides`, re-run 006, then 007.

## 8. What to do next (in order)

1. **Owner:** rotate DB password, Azure storage key and JWT secret (they are committed in `Finance-azure/finance_backend/.env` and were shared in chat).
2. **Owner:** provide a **staging copy** of `tmsdatabase` (restore/clone in Azure) and put its connection in `cogent-suite\.env` (not in chat). Then: run migrations there, review conflict report, smoke-test per `docs/PHASE2_HRMS.md` §6.
3. **Phase 3 — Finance** (can start before staging). Same recipe as HRMS (§10). Finance specifics:
   - backend `finance_backend/src` → `apps/api/src/modules/finance/legacy`; routes: budget, actuals, invoicing, vendors, imprests, salaries
   - its `middleware/auth.ts` + `authController` (hard-coded demo login `admin@finance.com`/`employee@finance.com` — **drop**, they're real `users` rows anyway)
   - invoicing + vendor routes had **no auth**; invoicing renders client HTML in Puppeteer (`@sparticuz/chromium` on Vercel) → needs `LARGE_BODY_ROUTES` for `/api/finance/invoicing` + `/cndn/save`, function memory/maxDuration, and lock Puppeteer network to `data:` + own blob host
   - `invoiceService` runs `ALTER TABLE` at runtime — keep (identical behaviour), already in CLEANUP_PROPOSALS
   - `cogent-master` feature exists **only in `dist/`** (no source) and isn't mounted — ask owner: rebuild from compiled JS or drop
   - Finance reads TMS tables (customer, vendor, project, vehicle, trips) and HRMS tables (hrms_employees…) — read-only, keep
   - frontend `finance_frontend/src` → `apps/web/src/modules/finance/legacy`; Tailwind scoped: `important: '.mod-finance'`, preflight only inside wrapper; adapter role: Employee → `employee`, else `admin`; localStorage keys `token`, `user`
4. **Phase 4 — TMS.** Backend is JS (`server.js` + 27 route factories taking `pool`), **no auth on any route**, `node-cron` daily expiry job (`0 9 * * *` IST → Vercel Cron `30 3 * * *` UTC at `/api/cron/tms-expiry-check`; disable old cron first), nodemailer + Twilio, local `UPLOADS_DIR` → Azure Blob. Frontend antd + react-bootstrap scoped under `.mod-tms`; localStorage `jwt_token`, `user_role`; roles admin/vendor/customer.
5. **Cutover** per `USER_MERGE_PLAN.md` §8 (deploy, domain, 301s from 3 old URLs to /tms /hrms /finance, keep old deployments 2 weeks, rollback steps).

## 9. Docs index (`cogent-suite/docs`)

| File | What |
|---|---|
| SUITE_ARCHITECTURE.md | target architecture, mounts, aliases, cron, risks |
| TABLE_OWNERSHIP.md | every table → module, shared tables, leftovers, code-vs-DB mismatches |
| ROLE_PERMISSION_MATRIX.md | roles, permission codes, **approved** legacy mapping |
| USER_MERGE_PLAN.md | real schema, migrations, merge algorithm, conflict report, **cutover checklist** |
| ENV_VARS.md | all env var names (no values), old → new mapping |
| FRONTEND_RULES.md / BACKEND_RULES.md | coding + folder rules (🔒 always, 🆕 new code) |
| PHASE2_HRMS.md | exactly what moved/changed for HRMS, behaviour differences, smoke test |
| PHASE3_FINANCE.md | same for Finance (+ styling decision, open items) |
| PHASE4_TMS.md | same for TMS (+ auth bridge, CSS scoping, cron decision, known issues) |
| CLEANUP_PROPOSALS.md | things NOT done that need approval |
| HANDOFF.md | this file |

## 10. Recipe for moving a module (what worked for HRMS)

**Backend**
1. Copy the module's backend `src` (minus its server entry) byte-for-byte into `apps/api/src/modules/<m>/legacy/`.
2. Replace only: its DB module (re-point to suite env, keep any pool options results depend on) and its auth middleware (trust `req.user` set by the suite adapter; keep role checks unchanged).
3. Write `modules/<m>/index.ts` mounting the same routers at the same sub-paths (`/api/x` → `/api/<m>/x`); keep legacy 404/error bodies.
4. Load legacy code via `require()` in `legacyLoader.ts` (keeps suite strict typecheck out); add `tsconfig.<m>.json` with the module's original compiler settings; add it to the `typecheck` script.
5. Write `modules/<m>/permissionMap.ts` for **every** route + a test that parses the route files and fails on unmapped routes (it caught 14 for HRMS).
6. In `apps/api/src/index.ts`: set `MIGRATED.<m> = true`, add large-body routes if needed, add any public routes (before the mount).
7. Add deps to `apps/api/package.json`.

**Frontend**
1. Copy the module's `src` (minus entry/App/tests) into `apps/web/src/modules/<m>/legacy/`.
2. Mechanical rewrites, verify counts: router import → module router shim (prefix `/<m>` on navigate/Link, strip it in `useLocation`); `'/api/…'` → `'/api/<m>/…'`.
3. Replace its auth context with one that reads the suite session (`/api/auth/me` → `legacy.<m>`); the suite `AuthProvider` writes the module's legacy localStorage keys.
4. Generate `modules/<m>/routes.tsx` from its `App.tsx` (relative paths, no login route).
5. Scope all CSS under `.mod-<m>`; no global resets.
6. Add deps to `apps/web/package.json`; add module-only libraries' chunking if needed.
7. `npm run build` — **the chunk guard must pass** (shell must not load the module eagerly).

## 11. Gotchas found so far

- **Rollup hoisting**: code shared by shell + a module gets hoisted into the module chunk → shell loads the whole module. Fixed with `APP_CHUNK` / `SHELL_VENDOR` in `vite.config.ts`; `scripts/check-chunks.mjs` now fails the build if it happens again.
- **Duplicate `@types/react`** (18 hoisted at root vs 19 in web) broke MUI types → root `package.json` `overrides` pins 19.
- **Windows `dist` lock**: `vite build` fails with `emptyDir` if the shell's working directory is inside `apps/web/dist`. Run builds from the repo root.
- Tokens from the old apps are not accepted by the suite (different payload/secret by design).
- Vercel freezes functions after the response → audit rows are written before `res.end` (see `auditMiddleware`). Check any legacy "work after res.send" per module.
- The suite's error responses include a top-level `message` because legacy screens read `response.data.message`.
