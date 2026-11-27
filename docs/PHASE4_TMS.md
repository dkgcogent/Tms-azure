# Phase 4 — TMS moved in

Date: 2026-11-27. Status: **written — typecheck ✓, 31/31 tests ✓, API load check ✓ (10/10, dummy env, no DB), build ✓, chunk guard ✓, CSS scope check ✓. Not run against a DB, not opened in a browser.**

## 1. Layout (same as HRMS / Finance, original language kept)

```
modules/tms/
  backend/    index.ts (router + pool), permissionMap.ts, legacyLoader.ts, legacy/{routes,services,utils}  <- JavaScript, unchanged
  frontend/   index.tsx, authBridge.ts, router.tsx (shim), legacy/  <- JavaScript / JSX, unchanged
```
Suite glue files are TypeScript like the other modules; all moved TMS code stays plain JS/JSX.

## 2. What moved

| From (unchanged, still in place) | To | How |
|---|---|---|
| `Tms-azure/backend/{routes,services,utils}` minus `routes/auth.js` (33 files) | `modules/tms/backend/legacy/` | byte-for-byte copy, **no file edited** |
| `Tms-azure/server.js` | `modules/tms/backend/index.ts` | same 26 route factories, same sub-paths and order, same pool options, same 404 / 500 bodies |
| `Tms-azure/src` minus `main.jsx`, `Login.*`, `Register.*` (168 files) | `modules/tms/frontend/legacy/` | copy + mechanical rewrites (§3) |
| `Tms-azure/src/App.jsx` | `modules/tms/frontend/legacy/AppRoutes.jsx` | generated: same Navbar, ProtectedRoute, 15 routes, NotificationManager; login/register removed; paths relative to `/tms` |

Not moved: `backend/scripts`, `backend/test(s)`, debug/test JS files, `backend/uploads` (642 data files), `tms1.sql`, json dumps.

## 3. Changes

**Backend**
- Pool built in `index.ts` with server.js options (`charset utf8mb4`, `insecureAuth`, SSL when host is Azure); credentials from suite env (no `root` / empty-password fallbacks).
- Dropped `/api/auth/*` (login / register / verify, `bcrypt`, `'your-secret-key-here'` JWT fallback). `bcrypt` and `jsonwebtoken` are therefore not needed.
- `permissionMap.ts` maps all **187** routes (old app: **no auth on any route**); `apps/api/test/tmsPermissionMap.test.ts` fails on any unmapped route and checks Vendor / Customer / Viewer limits.
- Public (as before, no token): `/api/tms/uploads/*` (old `/uploads`) and only `GET /api/tms/{customers,vendors,vehicles,drivers,daily-vehicle-transactions}/files/:filename` (opened with `window.open`). Everything else needs a suite login + permission.
- 50 MB body kept for `/api/tms/*` (old app: 50 MB everywhere).
- Not kept: `process.on` handlers, `app.listen`, `backend_errors.log` file writes (read-only FS on Vercel → console).
- Deps: `axios`, `exceljs`, `node-cron`, `nodemailer`, `twilio`, `xlsx`.

**Frontend**
- 40 literal API paths `'/api/x'` / `` `${base}/api/x` `` → `/api/tms/x`; axios base `'/api'` → `'/api/tms'`; uploads URL → `/api/tms/uploads/`; 3 `react-router-dom` imports → `@tms/router` (adds/strips `/tms`).
- `legacy/services/authService.js` — same methods; reads the suite session (`getUser()` → `{ UserID, id, username, email, role }`, role = admin | vendor | customer from the server adapter). Login / register are gone.
- `authBridge.ts` — the old TMS frontend never sent a token. The bridge adds the suite token to every request under `/api/tms/` (global axios, every `axios.create` instance, `fetch`) without editing TMS screens. Other modules untouched.
- **CSS:** the 42 TMS CSS files are unchanged; `postcss-prefix-selector` scopes every selector under `.mod-tms` at build time (wrapped in `:where()` → same specificity). `body` / `html` → the wrapper; `:root` variables → wrapper + body-level toasts / modals. Verified: no unscoped selector in the built CSS (only keyframe stops).
- React 18 → 19 / Router 6 → 7: no removed APIs used (checked: defaultProps, findDOMNode, string refs, ReactDOM.render). `antd` was a dependency but is never imported → not added. Deps added: `react-bootstrap`, `react-icons`; dev `postcss-prefix-selector`.

## 4. Behaviour differences (intended)

1. Every TMS API route now needs a suite login + permission (old app: none). Vendor / Customer roles only see trips + billing (read).
2. The **daily expiry email/SMS job stays OFF.** It was defined in the old app (`node-cron '0 9 * * *'`) but **never started** (`startScheduledJob()` is never called). `/api/cron/tms-expiry-check` (CRON_SECRET) runs it on demand; no Vercel `crons` entry. **Owner decision** if it should run daily (would be new behaviour: real emails/SMS).
3. Missing upload file → legacy 404 body (was 401 in the first draft; HRMS uploads fixed the same way).

## 5. Known issues kept as-is (were already broken / risky in the old app)

- `components/ReportsAnalysis.jsx` uses `http://localhost:3002/api`, `services/vehicleCodeService.js` falls back to `http://localhost:3002` → those calls fail in production today and still do.
- `routes/vehicleProjectLinking.js` and `services/ifscService.js` create their own DB pools at load with fallbacks (`'root'` / **a hard-coded password literal**) — work with the suite env names; listed in CLEANUP_PROPOSALS.
- With `STORAGE_TYPE=AZURE` the TMS code needs a valid `AZURE_STORAGE_CONNECTION_STRING` **at load time** (old app too). Note: this machine has a system env var `AZURE_STORAGE_CONNECTION_STRING` set to a non-connection-string value — HRMS fails to load with it locally.
- Old TMS Navbar is `position: fixed` 280 px wide — check it against the suite header in the browser.
- CSS keyframe names are global (not scoped) — check for clashes in the browser.

## 6. Env vars used by TMS (names only, see ENV_VARS.md)

`STORAGE_TYPE`, `AZURE_STORAGE_CONNECTION_STRING`, `AZURE_CONTAINER_NAME`, `AZURE_STORAGE_ACCOUNT_NAME`, `AZURE_STORAGE_ACCOUNT_KEY`, `AZURE_STORAGE_CONTAINER_NAME`, `UPLOADS_DIR`, `EMAIL_USER`, `EMAIL_PASS`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_WHATSAPP_NUMBER`, plus the shared `DB_*`.

## 7. Smoke test (staging DB)

As Admin: dashboard; add/edit customer, vendor, vehicle, driver, project (+ file upload, open file in new tab); customer + vendor commercials; daily vehicle entry (fixed + adhoc), export, import; billing; reports; notification settings. As Vendor / Customer: only trips + billing load. Check: TMS Navbar + layout inside the suite shell, toasts/modals styled, suite shell / HRMS / Finance look unchanged after visiting TMS.
