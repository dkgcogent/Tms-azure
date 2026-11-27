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

COMMIT;

SELECT ur.module, r.name AS role, COUNT(*) AS users
FROM user_roles ur JOIN roles r ON r.id = ur.role_id
GROUP BY ur.module, r.name ORDER BY ur.module, r.name;
