-- V20261201_007__map_roles.sql
-- Assigns (role, module) rows in user_roles from the legacy role columns. Approved mapping:
-- ROLE_PERMISSION_MATRIX.md §3.2 (approved 2026-11-27: users.admin keeps Finance Admin, as today).
-- Additive and idempotent (INSERT IGNORE on PK user_id, role_id, module). Legacy role columns are untouched.

START TRANSACTION;

-- users.role -> TMS and FINANCE
INSERT IGNORE INTO user_roles (user_id, role_id, module)
SELECT m.central_user_id, r.id, m.module_code
FROM user_id_map m
JOIN users u ON u.id = m.old_user_id AND m.source_table = 'users'
JOIN roles r ON r.name = CASE
    WHEN m.module_code = 'tms'     AND LOWER(u.role) = 'admin'    THEN 'Admin'
    WHEN m.module_code = 'tms'     AND LOWER(u.role) = 'vendor'   THEN 'Vendor'
    WHEN m.module_code = 'tms'     AND LOWER(u.role) = 'customer' THEN 'Customer'
    WHEN m.module_code = 'finance' AND (u.role IS NULL OR LOWER(u.role) = 'admin') THEN 'Admin'  -- Finance treated NULL as admin
    WHEN m.module_code = 'finance' AND LOWER(u.role) = 'employee' THEN 'Employee'
  END;
-- Not mapped on purpose: 'employee' gets no TMS role; 'vendor'/'customer' get no Finance role (see 008 §6).

-- hrms_users.role -> HRMS
INSERT IGNORE INTO user_roles (user_id, role_id, module)
SELECT m.central_user_id, r.id, 'hrms'
FROM user_id_map m
JOIN hrms_users h ON h.id = m.old_user_id AND m.source_table = 'hrms_users' AND m.module_code = 'hrms'
JOIN roles r ON r.name = CASE h.role
    WHEN 'admin'   THEN 'Admin'
    WHEN 'hr'      THEN 'HR'
    WHEN 'manager' THEN 'Manager'
    ELSE 'Employee'
  END;

-- Super Admin for whoever already had Admin in all three modules in the original user_roles.
INSERT IGNORE INTO user_roles (user_id, role_id, module)
SELECT x.user_id, sa.id, 'suite'
FROM (
  SELECT b.user_id
  FROM user_roles_bak_20261201 b
  JOIN roles r ON r.id = b.role_id AND r.name = 'Admin'
  WHERE b.module IN ('tms', 'hrms', 'finance')
  GROUP BY b.user_id
  HAVING COUNT(DISTINCT b.module) = 3
) x
JOIN roles sa ON sa.name = 'Super Admin';

-- ---------------------------------------------------------------------------------------------------------
-- Legacy login rows for users who now hold a TMS / Finance role (or Super Admin) but have no `users` row yet
-- (e.g. accounts merged only from hrms_users). Without it the TMS/Finance adapters have no old id to pass,
-- the API answers 403 LEGACY_ACCOUNT_MISSING and the module screens bounce back.
-- Same rules as apps/api/src/suite/users/userService.ts ensureLegacyAccounts(): reuse a users row with the
-- same email, else create one (same password hash); role = admin unless only Vendor / Customer / Employee.
-- Idempotent: only touches users without a 'users' mapping; never deletes or changes existing rows.
-- ---------------------------------------------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_need_users;
CREATE TEMPORARY TABLE tmp_need_users AS
SELECT cu.id AS central_user_id, cu.email, COALESCE(cu.username, cu.full_name, SUBSTRING_INDEX(cu.email, '@', 1)) AS uname,
       cu.password_hash,
       CASE
         WHEN SUM(r.name = 'Super Admin') > 0 THEN 'admin'
         WHEN SUM(ur.module = 'tms') > 0 AND SUM(ur.module = 'tms' AND r.name <> 'Vendor') = 0 THEN 'vendor'
         WHEN SUM(ur.module = 'tms') > 0 AND SUM(ur.module = 'tms' AND r.name <> 'Customer') = 0 THEN 'customer'
         WHEN SUM(ur.module = 'tms') > 0 THEN 'admin'
         WHEN SUM(ur.module = 'finance') > 0 AND SUM(ur.module = 'finance' AND r.name <> 'Employee') = 0 THEN 'employee'
         ELSE 'admin'
       END AS legacy_role,
       SUM(r.name = 'Super Admin' OR ur.module = 'tms') > 0 AS needs_tms,
       SUM(r.name = 'Super Admin' OR ur.module = 'finance') > 0 AS needs_finance
FROM central_users cu
JOIN user_roles ur ON ur.user_id = cu.id
JOIN roles r ON r.id = ur.role_id
WHERE (ur.module IN ('tms', 'finance') OR r.name = 'Super Admin')
  AND cu.email IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM user_id_map m WHERE m.central_user_id = cu.id AND m.source_table = 'users')
GROUP BY cu.id, cu.email, cu.username, cu.full_name, cu.password_hash;

-- create users rows only where no row with that email exists
INSERT INTO users (username, email, password_hash, role)
SELECT n.uname, n.email, n.password_hash, n.legacy_role
FROM tmp_need_users n
WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.email = n.email);

-- map (existing or new) users row for TMS and Finance
INSERT IGNORE INTO user_id_map (module_code, source_table, old_user_id, central_user_id)
SELECT 'tms', 'users', (SELECT MIN(u.id) FROM users u WHERE u.email = n.email), n.central_user_id
FROM tmp_need_users n WHERE n.needs_tms;
INSERT IGNORE INTO user_id_map (module_code, source_table, old_user_id, central_user_id)
SELECT 'finance', 'users', (SELECT MIN(u.id) FROM users u WHERE u.email = n.email), n.central_user_id
FROM tmp_need_users n WHERE n.needs_finance;

SELECT COUNT(*) AS legacy_users_rows_provisioned FROM tmp_need_users;
DROP TEMPORARY TABLE IF EXISTS tmp_need_users;

COMMIT;

SELECT ur.module, r.name AS role, COUNT(*) AS users
FROM user_roles ur JOIN roles r ON r.id = ur.role_id
GROUP BY ur.module, r.name ORDER BY ur.module, r.name;
