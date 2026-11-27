# Cogent Suite

One app for **TMS** (transport), **HRMS** (people) and **Finance**, with one login and one deployment. It runs on the existing **`tmsdatabase`** (Azure MySQL). There is no new database and no data was moved.

| | |
|---|---|
| **Status** | All 4 phases written. Typecheck ✓, 31 tests ✓, build ✓, API load check ✓. **Not yet run against a database or opened in a browser.** Migrations have **not** been run anywhere. |
| **Old apps** | `D:\Cogent\Tms-azure`, `D:\Cogent\HRMS-azure\…`, `D:\Cogent\Finance-azure` are untouched and still work on their own. |
| **Start here** | [docs/HANDOFF.md](docs/HANDOFF.md): status, decisions, what to do next. |

---

## 1. What it contains

```
cogent-suite/
├─ apps/
│  ├─ api/                  ONE backend (Express + TypeScript). Login, roles, audit, admin API, cron.
│  │  └─ src/suite/         auth · RBAC (permissions from DB) · audit_logs · users & roles admin · adapters
│  └─ web/                  ONE frontend (Vite + React 19). Login page, shell, dashboard, Users & access, Audit log.
├─ modules/                 Each business module: its frontend + backend side by side, original language.
│  ├─ hrms/    backend/ (TS)   frontend/ (TSX, MUI)          → /hrms     /api/hrms/*
│  ├─ finance/ backend/ (TS)   frontend/ (TSX, Tailwind)     → /finance  /api/finance/*
│  └─ tms/     backend/ (JS)   frontend/ (JSX)               → /tms      /api/tms/*
├─ packages/shared/         Module codes, role names, permission catalogue + role grants, auth types
├─ db/migrations/           V20261201_000 … 008 (+ rollbacks). NOT RUN yet.
├─ api/index.ts             Vercel serverless entry → apps/api
├─ vercel.json              One deployment: web build + /api function (2048 MB, 60 s)
└─ docs/                    Plans, rules and a record of every phase (see §6)
```

**Inside each module**

| Folder | What |
|---|---|
| `backend/legacy/` | The old app's backend code, copied unchanged (only the DB file and the login check were replaced) |
| `backend/index.ts` | Mounts the old routers at the same sub-paths (`/api/customers` → `/api/tms/customers`) |
| `backend/permissionMap.ts` | Permission for **every** route. A test fails if one is missing; an unmapped route is denied |
| `frontend/legacy/` | The old app's screens, copied (mechanical import/URL rewrites only) |
| `frontend/index.tsx` | Module entry: connects the old screens to the suite login, scopes their CSS |
| `frontend/router.tsx` | Router shim: old code navigates to `/x`, which becomes `/tms/x` (etc.) |

**How the pieces fit together**

- **One login** (`/login`): email **or** username (HRMS employee codes work). One JWT; roles are per module (e.g. HRMS Employee + Finance Viewer).
- **Permissions come from the database** (`user_roles → role_permissions → permissions`). Every module API route is checked against its permission map before the old code runs.
- **Old code still gets the user it expects.** Adapters build each old app's `req.user`. `user_id_map` keeps old ids, so existing foreign keys keep working.
- **Audit.** Every create, update or delete is written to `audit_logs`.
- **Modules are isolated.** Each module is lazy-loaded (the shell never downloads module code up front, and the build fails if it does). Its CSS only applies inside `.mod-tms` / `.mod-hrms` / `.mod-finance`. Modules never import each other.

## 2. Requirements

- Node.js **20+**, npm 10+
- MySQL **8.0.19+** (the existing Azure `tmsdatabase`; use a **staging copy** for testing)
- `mysql` CLI for migrations (migration 000 uses `DELIMITER`)

## 3. How to run (local)

```powershell
cd D:\Cogent\cogent-suite
npm install

copy .env.example .env
#   Fill in .env locally (never commit it). Minimum: DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, DB_SSL,
#   JWT_SECRET (>= 32 chars). The API refuses to start without them. Point DB_* at a STAGING copy.
#   File uploads: STORAGE_TYPE=AZURE needs a valid AZURE_STORAGE_CONNECTION_STRING; or use STORAGE_TYPE=LOCAL.

npm run dev:api        # API  → http://localhost:5000/health
npm run dev:web        # Web  → http://localhost:5173   (proxies /api to :5000)
```

Open http://localhost:5173 and sign in. The dashboard shows a tile for each module you have access to.

| Command | Does |
|---|---|
| `npm run typecheck` | Suite code (strict) + HRMS and Finance with their **original** compiler settings + web |
| `npm test` | 31 tests: permission maps of all 3 modules (every route mapped), adapters, seed consistency, security |
| `npm run build` | Web production build + chunk guard (fails if the shell would load a module eagerly) |
| `npm run dev:api` / `dev:web` | Local servers |

> Run builds from the repo root. On Windows `vite build` fails if a terminal's working directory is inside `apps/web/dist`.

## 4. Database migrations

**Staging copy first. Never run on the live `tmsdatabase` before staging has been tested.** Nothing is dropped or renamed. Migrations only add columns and tables, and copy users across.

```powershell
mysql --ssl-mode=REQUIRED -h <staging-host> -u <user> -p <staging-db> < db\migrations\V20261201_000__helpers.sql
#   then 001 → 006 in order
#   run 008 (conflict report) → review → fill user_merge_overrides → re-run 006 → run 007
```

| File | Effect |
|---|---|
| 000 | Helper procedures for idempotent DDL |
| 001 | `central_users` + username, full_name, mobile, is_active, must_reset_password, … |
| 002 | `modules`, `permissions`, `role_permissions` (reuses `roles`, `user_roles`) |
| 003 | `user_id_map`, `user_merge_overrides` |
| 004 | `audit_logs` + module, before/after JSON, ip, user agent, request id |
| 005 | Seed: modules, roles, permissions, role grants |
| 006 | Merge `users` + `hrms_users` into `central_users` + `user_id_map` (with snapshots) |
| 007 | Map old roles to suite roles (approved mapping) |
| 008 | Conflict report (SELECT only) |

Rollbacks: 005–007 have `.rollback.sql`. DDL rollbacks are comments marked **MANUAL, REQUIRES APPROVAL**.

## 5. Deploy (Vercel)

One project, configured by `vercel.json`. The web build is served as static files, and `/api/*` runs `api/index.ts`, a single serverless function (2048 MB memory for invoice PDFs with Chromium, 60 s timeout).

1. Set **all** env vars from `.env.example` in Vercel (names and meanings: [docs/ENV_VARS.md](docs/ENV_VARS.md), TMS extras: [docs/PHASE4_TMS.md §6](docs/PHASE4_TMS.md)).
2. Deploy. Check `GET /health`: it should report `{ hrms: true, finance: true, tms: true }`.
3. Cutover (domain, 301 redirects from the 3 old URLs to `/tms`, `/hrms`, `/finance`, rollback): [docs/USER_MERGE_PLAN.md §8](docs/USER_MERGE_PLAN.md).

Cron: `/api/cron/tms-expiry-check` (needs `CRON_SECRET`) runs the TMS expiry alerts on demand. It is **not scheduled**, because the old app never ran it. Scheduling it is the owner's decision.

## 6. Docs

| Doc | What |
|---|---|
| [HANDOFF.md](docs/HANDOFF.md) | **Read first.** Status, rules, decisions, next steps, gotchas |
| [SUITE_ARCHITECTURE.md](docs/SUITE_ARCHITECTURE.md) | Architecture, mounts, auth flow, risks |
| [TABLE_OWNERSHIP.md](docs/TABLE_OWNERSHIP.md) | Every table → module, shared tables |
| [ROLE_PERMISSION_MATRIX.md](docs/ROLE_PERMISSION_MATRIX.md) | Roles, permission codes, approved legacy mapping |
| [USER_MERGE_PLAN.md](docs/USER_MERGE_PLAN.md) | User merge, migrations, **cutover checklist** |
| [ENV_VARS.md](docs/ENV_VARS.md) | Environment variables (names only, never values) |
| [FRONTEND_RULES.md](docs/FRONTEND_RULES.md) / [BACKEND_RULES.md](docs/BACKEND_RULES.md) | Coding and folder rules |
| [PHASE2_HRMS.md](docs/PHASE2_HRMS.md) · [PHASE3_FINANCE.md](docs/PHASE3_FINANCE.md) · [PHASE4_TMS.md](docs/PHASE4_TMS.md) | What moved and changed per module, behaviour differences, **smoke tests** |
| [CLEANUP_PROPOSALS.md](docs/CLEANUP_PROPOSALS.md) | Things deliberately **not** done that need approval (incl. npm audit) |

## 7. Rules for working in this repo

- **No secrets in code or docs.** Real values only go in `.env` (git-ignored) or in Vercel.
- **Don't change module behaviour.** Business logic, SQL and API response shapes stay identical to the old apps.
- **Keep each module's original language** (TMS = JavaScript). Modules never import each other.
- **Never drop, rename or delete** tables or files in the old apps or the DB. Put proposals in `CLEANUP_PROPOSALS.md`.
- **Every new route needs a permission-map entry.** The tests enforce this.
