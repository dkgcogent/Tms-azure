# Cogent Suite — Architecture (Phase 0 plan, awaiting approval)

Status: **PLAN ONLY.** Nothing is built yet. Nothing has been run against the DB, npm, git or Vercel.

## 1. Goals and non-goals

**Goals:** one repo, one Vercel deployment, one login (`central_users`), module-scoped roles and permissions, and the three existing apps working unchanged behind one shell.

**Non-goals for this phase:**
- no redesign
- no changes to business logic, calculations, SQL or response shapes
- no new database
- no table drops or renames

## 2. Repository layout

```
cogent-suite/
├─ package.json              # npm workspaces: apps/*, packages/*
├─ vercel.json               # one build, rewrites, crons
├─ .env.example              # see docs/ENV_VARS.md
├─ apps/
│  ├─ web/                   # React 18/19 + Vite + TS shell
│  │  ├─ src/shell/          # Header, ModuleSwitcher, Sidebar, UserMenu, Toasts, AuthProvider
│  │  ├─ src/routes.tsx      # /login, /dashboard, /tms/*, /hrms/*, /finance/*
│  │  └─ src/modules/
│  │     ├─ tms/             # moved from Tms-azure/src (antd + react-bootstrap)
│  │     ├─ hrms/            # moved from frontend-hrms (CRA → Vite, MUI 7)
│  │     └─ finance/         # moved from finance_frontend (Tailwind + shadcn)
│  └─ api/
│     ├─ src/index.ts        # Express app; exported for Vercel serverless
│     ├─ src/suite/          # auth, RBAC, audit, permission cache, req.user adapters
│     ├─ src/modules/tms/    # moved from Tms-azure/server.js + backend/
│     ├─ src/modules/hrms/   # moved from backend-hrms/src
│     └─ src/modules/finance/# moved from finance_backend/src
├─ api/index.ts              # Vercel entry → apps/api/src/index.ts
├─ packages/shared/          # permission constants, auth types, common UI bits
├─ db/migrations/            # V<yyyymmdd>_<nnn>__<desc>.sql (+ .rollback.sql)
└─ docs/
```

## 3. Backend (apps/api)

### 3.1 Mount points

| Prefix | Source | Notes |
|---|---|---|
| `/api/auth` | new suite auth | login, me, logout, change-password |
| `/api/suite` | new | modules, users, roles, permissions admin, audit log reader |
| `/api/tms/*` | TMS routers, unchanged | the 27 routers from `server.js` (customers, vendors, vehicles…) |
| `/api/hrms/*` | HRMS routers, unchanged | the 27 routers from `backend-hrms/src/index.ts` |
| `/api/finance/*` | Finance routers, unchanged | budget, actuals, invoicing, vendors, imprests, salaries |
| `/api/cron/*` | new | Vercel Cron targets, protected by `CRON_SECRET` |

**DB pools:** one shared `mysql2` pool, injected into each module. TMS routers take `pool` as a factory argument. HRMS and Finance import their `db.ts` / `config/database.ts`, which get re-pointed to the shared pool. SQL text doesn't change.

### 3.2 Legacy `/api/*` aliases (transition only)

The old paths **clash**: `/api/auth` exists in all three apps, `/api/vendors` in TMS and Finance, and `/api/employees` in TMS and HRMS. So one global alias table can't work.

The alias middleware picks the module like this:
1. Uses the `X-Cogent-Module: tms|hrms|finance` header, if present.
2. Otherwise uses the request `Host` (the old Vercel hostnames point at the suite during the transition).
3. Otherwise uses the shell's `Referer` path prefix (`/tms`, `/hrms`, `/finance`).

It then rewrites `/api/x` → `/api/<module>/x`. It logs a deprecation line, and it gets removed after the 2-week window.

### 3.3 Auth and RBAC middleware

The request pipeline is: `authenticate` → `attachModuleUser(module)` → `requirePermission(code)` → the old controller.

- **`authenticate`:** checks the suite JWT `{userId, name, modules[], roles[]}` against one `JWT_SECRET`, with no fallback value. If the env var is missing, the server refuses to start.
- **`requirePermission('tms.vehicle.edit')`:** loads the user's effective permissions from the DB (`user_roles` → `role_permissions` → `permissions`) through an in-memory LRU cache with a 60 s TTL. The cache is cleared when roles change. Permissions are never read from the JWT body or the request. `SUPER_ADMIN` passes every check.
- **Adapters (`attachModuleUser`):** these build the `req.user` shape each old module expects, using `user_id_map`:
  - TMS: `{ userId, email, role }`. `userId` is the old `users.id`.
  - HRMS: `{ id, username, role: 'employee'|'hr'|'admin', departmentId, employeeId }`. `id` is the old `hrms_users.id`, and the role comes from the user's HRMS module role.
  - Finance: `{ id, email, role: 'admin'|'employee' }`. `id` is the old `users.id`.

  Existing `authorizeRoles()` calls in HRMS and the imprest role check keep working unchanged.
- **Permission map:** a route → permission table lives in `apps/api/src/suite/permissionMap.ts`, generated from the route list in ROLE_PERMISSION_MATRIX.md. It's applied at mount time with a wrapper, so the router files don't change.
- **Audit:** an `auditMiddleware` on POST/PUT/PATCH/DELETE writes to `audit_logs (actor_id = central_users.id, actor_role, module, action, entity, entity_id, before_json, after_json, ip, details, created_at)`. The existing columns are kept, and the new ones are added in migration `004`. `after` is the request body. `before` is captured for the routes that have a `:id` through a per-entity loader, starting with the high-value entities: invoices, payment sheets, payroll and users. See USER_MERGE_PLAN.md §3.

### 3.4 Uploads

The local-disk uploads (TMS `UPLOADS_DIR`, HRMS `UPLOAD_BASE_DIR`) don't persist on Vercel. Every module uses the existing Azure Blob service (`STORAGE_TYPE=AZURE`). The `/uploads/*` and `/api/uploads/*` URLs keep working through a redirect handler that issues a short-lived SAS URL. Moving the existing local files into Blob is a separate, manual step.

### 3.5 Cron

| Job | Source | Old schedule | Vercel Cron |
|---|---|---|---|
| TMS expiry check (documents/insurance, email + WhatsApp) | `backend/services/notificationService.js` `startScheduledJob` | `0 9 * * *`, server local time | `GET /api/cron/tms-expiry-check`, `30 3 * * *` UTC (= 09:00 IST) |

HRMS has no cron. Its birthday reminders run when triggered, and I'll check that during the HRMS phase. Finance has none either.

### 3.6 PDF generation

Finance uses Puppeteer with `@sparticuz/chromium` on Vercel. The function needs `memory: 1024+` and `maxDuration: 60` in `vercel.json`. HRMS uses pdfkit with bundled fonts (`src/fonts`), which must be included in the function bundle.

## 4. Frontend (apps/web)

- **Shell:** Vite + React + TS, react-router. The shell uses a small design system scoped to `.suite-shell` (plain CSS modules, so it doesn't depend on any one module's UI library).
- **Lazy modules:** `React.lazy(() => import('./modules/tms'))` and the same for hrms and finance. Each module mounts under its own wrapper:
  - TMS: `<div class="mod-tms">` plus the antd `ConfigProvider` with `prefixCls` left as default. The react-bootstrap CSS is imported only inside the module chunk and scoped with `postcss-prefix-selector` under `.mod-tms`.
  - HRMS: `<div class="mod-hrms">` plus the MUI `ThemeProvider` and `StyledEngineProvider injectFirst`. The CSS-in-JS styles are already scoped.
  - Finance: `<div class="mod-finance">`. Tailwind uses `important: '.mod-finance'` and `corePlugins.preflight: false` globally. Preflight is re-applied only under `.mod-finance`.
- **HRMS CRA → Vite:**
  - rename `REACT_APP_*` → `VITE_*`, through a `src/modules/hrms/env.ts` shim, so no other file changes
  - change `process.env.X` → `import.meta.env.X`
  - move `public/index.html` assets
  - handle SVG imports with `vite-plugin-svgr`
- **Routing:** each old app's routes become children of `/tms/*`, `/hrms/*` and `/finance/*`. The old `navigate('/x')` calls are resolved relative to the module through a basename (`<Routes>` nested under the module route).
- **Auth in the browser:** the shell's `AuthProvider` owns the token and writes the localStorage keys each module currently reads (`jwt_token`/`user_role` for TMS, `token`/`user` for Finance and HRMS), so the old services keep working. Later these collapse into one key.
- **API base:** each module's `services/` reads `VITE_API_BASE_URL` and prefixes its module path (`/api/tms`, …). That's the only change in each module's services layer.
- **Dashboard:** shows tiles from `GET /api/suite/me` → `modules[]`. The sidebar is filtered by permission codes, with menu items keyed by codes from `packages/shared/permissions.ts`.
- **Responsive:** the shell header and sidebar collapse to a drawer at < 768 px and are tested at 375 px. The module screens stay as they are now.

## 5. Build order (stop for review after each)

1. Monorepo, API skeleton, suite auth and RBAC, shell, migrations (written, not run)
2. HRMS (backend mount and adapter; frontend CRA → Vite)
3. Finance
4. TMS (including the cron move)

## 6. Risks and open questions

1. **Login fails on currently open routes.** Many routes have no auth today (all of TMS, 17 HRMS route files, Finance invoicing and vendors). Adding `requirePermission` will break any caller that doesn't send a token, such as scripts, links and other services.
2. **Missing `cogent-master` source.** It exists only in `finance_backend/dist/` and isn't mounted in `src/app.ts`. Decide whether it gets rebuilt from the compiled JS or dropped.
3. **Clashing legacy paths** (§3.2) need the old hostnames to stay reachable during the transition.
4. **Schemas confirmed** by a read-only probe (2026-11-27). The existing role model `user_roles(user_id, role_id, module)` is reused; see USER_MERGE_PLAN.md §1 and §4.
5. **Runtime schema changes.** Finance's `invoiceService` runs `ALTER TABLE` while handling requests. That stays as-is (identical behaviour) but is listed in the cleanup doc.
6. **Node versions** differ between the apps. The suite should target Node 20 LTS.
