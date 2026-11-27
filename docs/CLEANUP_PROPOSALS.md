# Cleanup proposals (NOT done — each needs approval)

Nothing here has been changed. The suite keeps legacy behaviour until an item is approved.

## Security
1. **HRMS uploads are public** (`/api/hrms/uploads/*`, was `/uploads/*`). Serve files through short-lived SAS URLs or an authenticated download endpoint and switch `<img>` sources to it.
2. **HRMS self-service routes trust the id in the URL** (`/payroll/employee/:id`, `/employees/:id`, `/assets/employee/:id`, `/*/my-letters/:id`). Add ownership checks in the controllers (`req.user.employeeId`).
3. **Rotate the shared DB password, Azure storage key and JWT secret** — committed in `Finance-azure/finance_backend/.env` and shared in chat.
4. Turn on DB certificate verification (`DB_SSL_CA`) for every pool, including HRMS's.

## Data / schema
5. Leftover tables (no code uses them): `geo_location_logs`, `manual_attendance_requests`, `regularization_requests`, `hrms_untitled_table_62`, `global_invoice_master_data` (see TABLE_OWNERSHIP §6–7). Archive, don't drop.
6. HRMS code queries tables that don't exist under those names (`birthday_reminders`, `id_cards`, `visiting_cards`, `employee_salary`, …; DB has `hrms_*`). Those features fail today.
7. Runtime DDL: Finance `invoiceService` `ALTER TABLE`, HRMS `ensureCoreTables` (not run by the suite). Move to migrations.
8. `central_users.hrms_role / finance_role / tms_role` are unused after migration 007.

## Code
9. HRMS frontend calls endpoints that never existed (`/files/upload`, `/employee/documents/upload`, `/employees/upload-photo`, `/auth/change-password`).
10. Scratch/test scripts in all three repos (`temp_query*.js`, `testquery*.js`, `scratch.ts`, `refactor_*.cjs`), committed `dist/` and `node_modules/`, committed `.sql` dumps and customer uploads in git.
11. Finance `cogent-master` exists only as compiled JS in `dist/`.

## Finance: `cogent-master` (decided 2026-11-27: not moved)

- Exists only as compiled JS in `Finance-azure/finance_backend/dist` (no TypeScript source) and was never mounted in `app.ts`, so no screen uses it today.
- Left out of the suite on purpose. If it is needed later: rebuild it as TypeScript source from the compiled JS, review it, then mount it under `/api/finance/...` with permission-map entries.
- Nothing was deleted; the old `dist` stays as-is.

## TMS (phase 4, 2026-11-27)

- **Public TMS files** — `/api/tms/uploads/*` and `GET /api/tms/<entity>/files/:filename` stay public as in the old app (opened via `window.open` / `<img>`). Proposal: short-lived SAS links, then require login.
- **Hard-coded DB fallbacks** in `modules/tms/backend/legacy/routes/vehicleProjectLinking.js` and `services/ifscService.js` (own pools, fallback user `root` and a password literal). Proposal: use the module pool; remove the literal; rotate that password if it was ever real.
- **Broken localhost URLs** in `components/ReportsAnalysis.jsx` (`http://localhost:3002/api`) and `services/vehicleCodeService.js` fallback — already failing in production. Proposal: point them at `/api/tms`.
- **Expiry alert job** (`NotificationService.startScheduledJob`) never ran. Proposal: owner decides; if yes, add Vercel cron `30 3 * * *` → `/api/cron/tms-expiry-check`.
- **Duplicate / old screens** copied but unused: `*Refactored.jsx`, `OldDailyVehicleTransactionForm.jsx`, `CustomerFormTest.jsx`.
- **Debug routes** exposed (now behind login): `/adhoc-transactions/debug/:id`, `/export/debug/vehicle-columns`, `/reports/debug-tables`, `/daily-vehicle-transactions/test*`, `/vehicles/test-reload`, `/vehicle-project-linking/test`. Proposal: remove.

## npm audit (2026-11-27) — not auto-fixed (every fix is a major upgrade)

**Production code (do first, test per module):**
- `nodemailer` 7 → 10 (high: SMTP command injection). Used only by TMS expiry alerts, which are OFF → low exposure today; upgrade before turning alerts on.
- `zod` 3 → 4 (high: memory exhaustion on oversized collections). Used by the suite API's input validation → upgrade suite + web together (API changes in v4).
- `xlsx` (high: prototype pollution / ReDoS, **no npm fix**; SheetJS ships fixed builds from its own CDN). Used by TMS / HRMS imports of uploaded files → switch to the SheetJS CDN build or to `exceljs`.
- `exceljs` → `uuid` (moderate).

**Dev tooling only (never deployed):** `vitest` / `@vitest/mocker` / `tinypool` / `vite-node` (critical, only when the Vitest UI / dev server is exposed), `vite` / `esbuild` (dev server). Upgrade vitest 2 → 5 and vite 5 → 8 together in a separate change; don't run dev servers on untrusted networks.
