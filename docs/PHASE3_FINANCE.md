# Phase 3 — Finance moved in

Date: 2026-11-27. Status: **written, typecheck ✓, 26/26 tests ✓, build ✓, chunk guard ✓ — not run against a DB, not opened in a browser.**

## 1. Layout (owner decision "B")

Every module has its frontend and backend side by side, in its original language:

```
modules/finance/
  backend/    index.ts (router), permissionMap.ts, legacyLoader.ts, legacy/   (TypeScript, as before)
  frontend/   index.tsx, routes.tsx, router.tsx (shim), styles/module.css, services/, legacy/   (TypeScript/React)
```
Still ONE API (`apps/api` mounts `modules/*/backend`) and ONE web app (`apps/web` lazy-loads `@modules/<m>/frontend`).
HRMS and TMS were moved into the same shape (`modules/hrms/*`, `modules/tms/*`).

## 2. What moved

| From (unchanged, still in place) | To | How |
|---|---|---|
| `finance_backend/src/{config,middleware,features/*}` minus `features/auth` | `modules/finance/backend/legacy/` | byte-for-byte copy, then 2 files replaced |
| `finance_backend/src/app.ts` | `modules/finance/backend/index.ts` | same 6 routers, same sub-paths, same order, same error body `{ message }` |
| `finance_frontend/src` minus `main.tsx`, `app/`, `features/auth` (145 files) | `modules/finance/frontend/legacy/` | copy + 2 mechanical rewrites + 2 files edited |
| `finance_frontend/src/app/router.tsx` | `modules/finance/frontend/routes.tsx` | generated: same pages, layouts and ProtectedRoute; login route removed; paths relative to `/finance` |
| `finance_frontend/src/index.css` | `modules/finance/frontend/styles/module.css` | same theme variables; reset scoped (see §4) |

Not moved: `init_db.ts`, `test_error.ts`, `cogent-master` (only compiled JS in `dist/`, never mounted → CLEANUP_PROPOSALS).

## 3. Changed files (everything else is identical)

**Backend**
- `legacy/config/database.ts` — own pool with Finance's original mysql2 options; credentials from suite env (no `root`/`password` fallbacks).
- `legacy/middleware/auth.ts` — trusts `req.user` set by the suite adapter (`{ id = old users.id, email, role }`); same 401 body. The `supersecretkey` fallback is gone.
- Dropped `/api/auth/login`, `/api/auth/register` and the **hard-coded demo login** (`admin@finance.com` / `employee@finance.com` / `password123`).
- `permissionMap.ts` covers all **57** routes; `apps/api/test/financePermissionMap.test.ts` fails if one is unmapped.
- `apps/api/src/index.ts`: `MIGRATED.finance = true`; 50 MB body only for `POST /api/finance/invoicing` and `/invoicing/cndn/save`.
- `apps/api/tsconfig.finance.json` (original compiler settings, strict) added to `typecheck`.
- Deps: `@sparticuz/chromium`, `puppeteer-core`; `puppeteer` (dev, local PDF only).

**Frontend**
- Rewrites: 288 `'@/…'` → `'@finance/…'` (Finance's own alias = its legacy folder), 31 `react-router-dom` → `@finance/router` (shim adds/strips `/finance`). 0 left.
- `legacy/lib/api.ts` — `API_BASE_URL = '/api/finance'` (one line; every call goes through it).
- `legacy/contexts/AuthContext.tsx` — same interface, reads the suite session; adds `setRole` as a no-op (see §5).
- `apps/web`: Tailwind 3 + PostCSS (`tailwind.config.cjs`, content = Finance only, preflight off); aliases `@finance`, `@finance/router`, `@finance/legacy`; `tsconfig.finance.json` with Finance's original lenient settings (Finance's old build never type-checked); strict suite check sees Finance legacy as untyped (`src/types/finance-legacy.d.ts`).
- Deps added (Finance-only): `@base-ui/react`, `@tanstack/react-table`, `class-variance-authority`, `clsx`, `exceljs`, `html2canvas`, `html2pdf.js`, `jspdf`, `lucide-react`, `recharts`, `tailwind-merge`, `tailwindcss-animate`, `zustand`; dev `tailwindcss`, `postcss`, `autoprefixer`.
  Kept the suite's versions of `zod` (3), `@hookform/resolvers` (3), `framer-motion` (11) instead of Finance's 4/5/12 so HRMS is untouched — Finance's usage is basic and type-checks. **Verify forms + animations in the smoke test.**

## 4. Styling decision (differs from the earlier plan)

The plan said `important: '.mod-finance'`. Not used: Finance's Select opens in a portal on `<body>`, outside the wrapper, and would lose its styles. Instead utilities are global but harmless (only Finance uses Tailwind class names; suite = `s-*`, HRMS = MUI; the CSS loads only with the Finance chunk) and the **reset is scoped** to `.mod-finance` and body-level portal containers.

## 5. Behaviour differences (all intended)

1. Budget, actuals, invoicing and vendor routes had **no auth**; now they need a suite login with Finance access + the mapped permission.
2. The Navbar role dropdown called `setRole`, which never existed (changing it threw). Now a no-op; roles come from the server.
3. Old Finance tokens are not accepted (suite token only).

## 6. Open items

- **Puppeteer network lock** (invoice HTML → PDF): not added yet; could change how invoices render. Decide after a real invoice test.
- **Vercel function memory**: 1024 MB is likely too low for Chromium → suggest 2048 MB / 60 s once tested.
- `npm` blocked install scripts: `puppeteer` (local Chrome download) — local PDF won't work until `npm approve-scripts puppeteer`.
- Finance JS chunk is 3.5 MB (one chunk; old app split per page). Works, optimise later.
- 8 `npm audit` findings — review, don't `--force`.

## 7. Smoke test (staging DB, as each role)

Login → `/finance` → budget pages load + save; actuals; customer invoice create (PDF generated + blob URL); CN/DN; vendor bill + bank payment sheet; imprest raise (Employee) and approve (Approver); salary sheet approve; reports. Check: Employee only sees `/finance/imprest*`; Viewer cannot save; Select dropdowns styled; no style change on the suite shell or HRMS.
