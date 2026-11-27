-- Rollback for V20261201_005: removes seeded grants, permissions, modules and the 6 new roles.
-- Run AFTER the 007 rollback (user_roles must not reference the new roles).
START TRANSACTION;

DELETE FROM role_permissions;
DELETE FROM permissions;
DELETE FROM modules;

-- Only the roles this migration added, and only if nothing references them.
DELETE r FROM roles r
LEFT JOIN user_roles ur ON ur.role_id = r.id
WHERE r.name IN ('Super Admin','Viewer','Approver','Vendor','Customer','Manager') AND ur.role_id IS NULL;

COMMIT;
