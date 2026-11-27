# User Merge Plan — users + hrms_users → central_users

Status: **PLAN, updated with the real schema (read-only probe, 2026-11-27).** The migration SQL gets written in build phase 1 under `db/migrations/`. None of it will run without your explicit "do it".

## 1. What is actually in the DB

The real row counts differ from the brief.

| Table | Rows (COUNT) | Brief said | Key columns |
|---|---|---|---|
| `users` | **22** | 19 | id, username, email (UNIQUE, NOT NULL), password_hash, role (default `employee`), created_at, updated_at |
| `hrms_users` | **12** | 13 | id, username (UNIQUE), full_name, email (**NULL in all 12 rows**), role `enum('employee','hr','manager','admin')`, password_hash, employee_id → hrms_employees.id, department_id, created_at, updated_at |
| `central_users` | **2** | 0 (empty) | id, email (UNIQUE, NOT NULL), password_hash, hrms_role, finance_role, tms_role, created_at, updated_at |
| `roles` | 10 | 10 | id, name (UNIQUE): Admin, CEO, GM Ops, Driver, HR, Supervisor, Accounts, Billing, Employee, Ops Head |
| `user_roles` | 4 | 4 | (user_id → **central_users.id** FK, role_id → roles.id FK, **module** varchar). PK covers all three. |
| `audit_logs` | 0 | 0 | id, actor_id, actor_role `enum('employee','hr','admin')`, action, entity, entity_id, details JSON, created_at |
| `modules`, `permissions`, `role_permissions`, `user_id_map` | — | — | **do not exist** |

**Already in place from the earlier start:**
- `user_roles` already has a `module` column, and it already points at `central_users`.
- `central_users` id 1 is an admin user with Admin in finance, hrms and tms.
- `central_users` id 2 is an Employee in hrms.

Both `central_users` rows are kept. Nothing in the code uses them yet.

**Password hashes:** all of them are bcrypt (`$2b$`, plus `$2a$` for the two Finance seed accounts). `bcrypt` and `bcryptjs` can verify each other's hashes, so no password changes.

**Foreign keys on the legacy tables:**
- `employee_imprests.user_id` → `users`
- `hrms_tasks.assigned_to` and `created_by`, `hrms_task_comments`, `hrms_task_files`, `hrms_task_activity_log`, `hrms_notifications.user_id`, `hrms_asset_history.action_by` and `hrms_asset_photos.uploaded_by` → `hrms_users`

These stay as they are. The adapters keep handing each module its **old** ids.

## 2. How identities match (real data)

- **HRMS users have no email in `hrms_users`.** Their identity email comes from `hrms_employees.email` (all 12 have one), joined through `hrms_users.employee_id = hrms_employees.id`. Mobile also comes from `hrms_employees.mobile`.
- **`users` has no mobile column,** so matching by mobile only works between HRMS records. It can't link a TMS/Finance user to an HRMS user.
- **Automatic email matches:** 2.
  - `hrms_users` id 1 ↔ `central_users` id 1
  - `hrms_users` id 10 ↔ `users` id 23 (matched case-insensitively)
- **Probable same people that email can't match** (different or mistyped addresses): several names appear in both `users` and `hrms_employees`, and some appear 2–3 times within `users` itself. One example is an address ending `.con`, a typo of an existing `.com` address. These go to the conflict report for **manual** linking. I won't merge them automatically.
- **Test accounts:** at least 7 `users` rows look like test accounts (tester, test, admin1, admin7, admin12, dev…). They get migrated with `is_active = 1` and are listed for you to deactivate. Nothing is deleted.
- **The Finance hardcoded login accounts** (`admin@finance.com`, `employee@finance.com`) **exist as real `users` rows** (ids 30 and 32). Removing the hardcoded fallback in `authController` therefore locks no one out.

**Result after the merge:** about 34 source rows plus the 2 existing ones become about **33 central users**, before any manual links.

## 3. Migrations (file plan)

MySQL caveat: DDL commits on its own, so the DDL files are idempotent. They check `information_schema` through a helper procedure before each change, and each one has a `.rollback.sql`. The DML files run inside `START TRANSACTION … COMMIT`.

| File | Kind | Content |
|---|---|---|
| `V20261201_001__central_users_alter.sql` | DDL | **ADD** `username VARCHAR(100) NULL UNIQUE`, `full_name VARCHAR(255)`, `mobile VARCHAR(20)`, `is_active TINYINT(1) DEFAULT 1`, `must_reset_password TINYINT(1) DEFAULT 0`, `password_source VARCHAR(30)`, `last_login_at DATETIME NULL`. **Email stays NOT NULL UNIQUE:** every identity has an email after the `hrms_employees` lookup. If one doesn't, it gets a placeholder `<username>@hrms.local` and is flagged. `hrms_role`, `finance_role` and `tms_role` are **kept** and marked deprecated, with no drop. |
| `V20261201_002__rbac_tables.sql` | DDL | CREATE `modules(code PK, name, sort_order)`, `permissions(id, code UNIQUE, module_code, description)` and `role_permissions(role_id → roles.id, module VARCHAR(50), permission_id → permissions.id, PK(role_id, module, permission_id))`. Each one is created only if missing. |
| `V20261201_003__user_id_map.sql` | DDL | `user_id_map(module_code, source_table, old_user_id, central_user_id → central_users.id, PK(module_code, source_table, old_user_id), INDEX(central_user_id))` |
| `V20261201_004__audit_logs_alter.sql` | DDL | **ADD** `module VARCHAR(20)`, `before_json JSON`, `after_json JSON`, `ip VARCHAR(45)`. **MODIFY** `actor_role` from the enum to `VARCHAR(50)`. That only widens the column, and the table is empty. `actor_id` holds `central_users.id`. |
| `V20261201_005__seed_rbac.sql` | DML | The modules SUITE/TMS/HRMS/FINANCE, 5 new `roles` rows (§4.1) and the permission catalogue, with `INSERT … ON DUPLICATE KEY UPDATE`. |
| `V20261201_006__merge_users.sql` | DML | §5 |
| `V20261201_007__map_roles.sql` | DML | ROLE_PERMISSION_MATRIX.md §3, run **after** you approve it |
| `V20261201_008__conflict_report.sql` | SELECT only | §6 |

## 4. Using the existing role model

The earlier design already used `user_roles(user_id, role_id, module)`, and the suite **reuses** it as-is. A "module role" is the pair *(role, module)*:
- HRMS_ADMIN = (`Admin`, `hrms`)
- FINANCE_VIEWER = (`Viewer`, `finance`)
- SUPER_ADMIN = (`Super Admin`, `suite`)

The permissions for each pair live in `role_permissions(role_id, module, permission_id)`. No `suite_*` tables are created.

### 4.1 New `roles` rows to insert (the 10 existing rows are kept)

`Super Admin`, `Viewer`, `Approver`, `Vendor`, `Customer`, `Manager`. HRMS already has a `manager` enum value.

## 5. Merge algorithm (`006`)

1. **Stage the people.** Build `tmp_people` from:
   - `users`: email from `users.email`, name from `username`
   - `hrms_users` joined to `hrms_employees`: email from `COALESCE(NULLIF(e.email,''), NULLIF(e.work_email,''))`, name from `full_name`, `mobile_norm` = the last 10 digits of `e.mobile`
   - `central_users`: the 2 existing rows

   For every row, `email_norm = LOWER(TRIM(email))`.
2. **Find matches.** Group by `email_norm`. Then, among HRMS rows only, group by `mobile_norm` (excluding `0000000000`). Pairs listed in `db/manual_links.csv` get linked too. That file is filled from the conflict report and needs your approval.
3. **Upsert `central_users`.** Existing rows are matched on `email_norm` and updated **only where a column is NULL**. Otherwise a new row is inserted.
   - `username` = `hrms_users.username` if present, else `users.username`. Clashes such as two `admin` usernames get a `.tms` suffix and are flagged.
   - `password_hash` comes from the source row with the latest `updated_at`. `password_source` records where it came from.
   - `must_reset_password = 1` only if the identity was built from **two or more source rows**. That's 2 identities, plus any manual links.
4. **Write `user_id_map`:**
   - `users` rows: `('TMS','users',id)` and `('FINANCE','users',id)`
   - `hrms_users` rows: `('HRMS','hrms_users',id)`
5. **Idempotency:** the inserts use `ON DUPLICATE KEY UPDATE` on email/username, and `INSERT IGNORE` on `user_id_map`.

**Login:** `POST /api/auth/login {login, password}`. `login` matches `email` or `username`, because HRMS staff log in with codes like `EMP001` / `CLPL/2026/001`.

## 6. Conflict report (`008`)

The report lists:
1. the same email with different names
2. HRMS users whose employee has no email
3. duplicate mobiles across employees
4. **possible duplicates by normalized name** across `users` and `hrms_employees`, and within `users`
5. emails with likely typos (`.con`, `gairav` vs `gaurav` and similar, by edit distance ≤ 2)
6. users with no `user_roles` row after `007`
7. `must_reset_password = 1`
8. username clashes
9. test-looking accounts

## 7. Rollback

- **`006`, `007` and `005`:** these delete only the rows they created. Those rows are tagged by `user_id_map`, `password_source IS NOT NULL` or the seeded codes. The 2 original `central_users` rows and the 4 original `user_roles` rows are restored from a `_bak` snapshot (`CREATE TABLE … AS SELECT`) taken at the start of `006`.
- **DDL rollbacks:** these are written but marked `-- MANUAL, REQUIRES APPROVAL`. Per the no-drop rule, they're never run automatically.
- **`users`, `hrms_users` and `hrms_employees` are never written to.**

## 8. Cutover checklist (to execute later, not now)

1. **Rotate credentials:** rotate the DB password and Azure storage key, and generate a new 64-byte `JWT_SECRET`. Set them in the suite's Vercel env. Stop tracking `.env` in all repos.
2. **Back up the database:** take a full backup or snapshot of `tmsdatabase`.
3. **Run the migrations** `001`–`006` on a staging copy first. Review the `008` report with you, then fill in `manual_links.csv` and re-run `006`.
4. **Get approval** for the role mapping, then run `007`.
5. **Smoke-test each module per role:**
   - roles to test: Super Admin, an Admin per module, HR, an HRMS Employee, a FINANCE Employee, a TMS Vendor and Customer, and a Viewer
   - for each: log in, open every sidebar item, do one create/edit (it must appear in `audit_logs`), and run the cron endpoint by hand
6. **Deploy the suite** to a Vercel preview, then promote it to production.
7. **Point the domain** at the suite.
8. **Add the 301 redirects:** the old TMS URL → `/tms`, the old HRMS URL → `/hrms`, the old Finance URL → `/finance`. The legacy `/api/*` aliases stay active.
9. **Keep the old deployments** for 2 weeks. Turn off the old TMS cron **before** turning on Vercel Cron.
10. **Rollback:** point the domain back at the old deployments and remove the 301s. The old logins still work, because `users` and `hrms_users` haven't changed. Run the `006`/`007` rollback files.
