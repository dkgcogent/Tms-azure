# Phase 2 — HRMS moved into the suite (for review)

Status: **installed, type-checked, tested and built (2026-11-27).** Not yet run against a database or deployed.

| Check | Result |
|---|---|
| API strict type-check (suite code) | ✓ 0 errors |
| HRMS backend type-check (original settings, `tsconfig.hrms.json`) | ✓ 0 errors |
| Web type-check (incl. all 128 HRMS files, strict) | ✓ 0 errors (after pinning one `@types/react` 19 via root `overrides`) |
| Unit tests | ✓ 20/20 — incl. every one of the HRMS routes mapped (the test caught 14 unmapped edit/delete routes, now fixed) |
| Production build | ✓ shell eager: ~135 kB gzip (index + app + vendor); `mod-hrms` 550 kB gzip loads only on `/hrms` |
| Chunk guard (`scripts/check-chunks.mjs`, runs after every build) | ✓ no module chunk loaded eagerly (a hoisting bug that preloaded HRMS on every page was found and fixed) |

## 1. What moved where

| From | To | How |
|---|---|---|
| `backend-hrms/src/{config,controllers,middleware,routes,services,utils,fonts,db.ts}` (108 files) | `apps/api/src/modules/hrms/legacy/` | byte-for-byte copy, then 2 files replaced (§2) |
| `backend-hrms/src/index.ts` (app setup + mounts) | `apps/api/src/modules/hrms/index.ts` | rewritten as a router: same routers, same sub-paths, same order |
| `frontend-hrms/src/{components,contexts,pages,routes,services,styles,theme,utils}` (128 files) | `apps/web/src/modules/hrms/legacy/` | copy + 2 mechanical rewrites + 2 files edited (§2) |
| `frontend-hrms/src/App.tsx` | `apps/web/src/modules/hrms/routes.tsx` | generated: same 71 page imports, same `MainLayout`, same 93 routes, paths relative to `/hrms` |
| `frontend-hrms/src/index.tsx`, `index.css` | `modules/hrms/index.tsx`, `modules/hrms/styles/module.css` | providers kept; CSS scoped under `.mod-hrms` |

Not moved: CRA files (`App-Clean.tsx`, `INTEGRATION_EXAMPLE.tsx`, tests, `reportWebVitals`, `logo.svg`, `App.css` — CRA template only), `pages/Auth/Login.tsx` (unused: suite login).

URLs: API `/api/<x>` → `/api/hrms/<x>`; screens `/<x>` → `/hrms/<x>`.

## 2. Every change to HRMS code

**Backend (2 files replaced, nothing else touched)**
- `legacy/db.ts` — same options that HRMS results depend on (`dateStrings: true`, `timezone: '+05:30'`), credentials from the suite's validated env. Same exports.
- `legacy/middleware/auth.ts` — `authenticateToken` no longer verifies an HRMS JWT; it checks the `req.user` set by the suite adapter (same `AuthUser` shape). `authorizeRoles` is **unchanged**.

**Frontend**
- 46 files: `from 'react-router-dom'` → `from '@hrms/router'` (shim that prefixes `/hrms` on navigation and strips it from `useLocation`, so sidebar highlighting and `navigate('/employees')` keep working).
- 250 string literals: `'/api/…'` → `'/api/hrms/…'` (0 left).
- `legacy/services/api.ts` — base URL from `VITE_API_BASE_URL`; image base `/api/hrms`; a 401 now asks the suite to end the session (was: clear `authToken` + go to `/login`).
- `legacy/contexts/AuthContext.tsx` — same interface, values from the suite session (`/api/auth/me` → `legacy.hrms`).

## 3. Suite pieces added for HRMS

- `modules/hrms/permissionMap.ts` — rules for **all 378 HRMS routes**; a test parses every route file and fails on any unmapped route. Self-service routes accept admin permission **or** the new `hrms.self.view/edit` (granted to Employee and Manager).
- `modules/hrms/legacyLoader.ts` — loads HRMS code via `require()` so the suite's strict type-check does not run on it; HRMS is checked separately by `apps/api/tsconfig.hrms.json` with its **original** compiler settings.
- `modules/hrms/employeeLoginSync.ts` — see §4.
- `/api/auth/me` now returns `legacy.hrms` (`role`, `employeeId`, `username`, …) so the HRMS context gets exactly what its old login returned.
- The suite writes the HRMS localStorage keys `authToken`, `userRole`, `userName`, `employeeId` (some screens read them directly).
- Shell: on `/hrms/*` the suite sidebar becomes a drawer (HRMS keeps its own sidebar). The HRMS drawer is moved below the suite header by one scoped CSS rule.
- React 18 → **19** and React Router 6 → **7** for the whole web app (HRMS was already on both).

## 4. Behaviour differences (deliberate) — please confirm

| # | Before | Now | Why |
|---|---|---|---|
| 1 | 17 HRMS route files had **no login check** (payroll, benefits, leave, documents, master data…) | every route needs a suite login + the mapped permission | security; required by the brief |
| 2 | HRMS issued its own JWT at `/api/auth/login` (by username) | suite login only (email **or** HRMS username) | one login |
| 3 | New employee → login with password `password123` | same `hrms_users` row is created, then the suite links it to a suite account, **replaces the known password** and forces a change; admin gives a temp password via **Users & access → Reset password** | known default password |
| 4 | `ensureCoreTables()` ran at startup (CREATE TABLE IF NOT EXISTS + demo users incl. `admin`/`admin123`) | not run | all tables exist; demo seed is a backdoor |
| 5 | Errors from the suite gate (401/403) | body has `success:false`, `message` (as before) and `error:{code,…}` | HRMS screens read `message` |
| 6 | `/uploads/*` public | `/api/hrms/uploads/*` **still public** | `<img>` cannot send the token; same exposure as before (see CLEANUP_PROPOSALS) |
| 7 | 50 MB body limit on every route | 50 MB on `/api/hrms/*` only | unchanged for HRMS |

Unchanged on purpose (legacy behaviour, flagged): an employee who knows another employee's id can call `GET /payroll/employee/:id` or `GET /employees/:id` — HRMS never checked ownership and these routes are self-service. Fixing needs controller changes → proposed, not done.

## 5. HRMS calls that already pointed at non-existent endpoints

These were 404 in the old app and are now 403 `ROUTE_NOT_MAPPED`: `/files/upload`, `DELETE /files/:name`, `/employee/documents/upload`, `/employees/upload-photo`, `/auth/change-password` (HRMS had no such endpoint; the suite's is `/api/auth/change-password`). Listed for a later fix; not changed.

## 6. Smoke test (when you say "do it")

1. `npm install`, `npm run typecheck` (suite strict + HRMS original settings), `npm test`, `npm run build`.
2. Against a **staging** DB with migrations 000–007:
   - HRMS admin (`Admin@hrms`): `/hrms` → `/hrms/tasks/admin`; open every sidebar item; create an employee → `audit_logs` has `create` + `create_login`; reset that user's password in Users & access; sign in as them → forced password change → `/hrms/tasks/my`.
   - HRMS employee: clock in/out, apply leave, My KRA save, My Payslips PDF, profile, bell notifications; admin screens show 403/redirect.
   - Compare 3 responses old vs suite byte-for-byte: `GET /api/dashboard/stats`, `GET /api/payroll/employee/:id`, `GET /api/attendance/my-records` (dates must be IST strings).
3. 375 px: suite header + HRMS drawer usable.
