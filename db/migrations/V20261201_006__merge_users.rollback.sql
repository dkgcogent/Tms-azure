-- Rollback for V20261201_006 (and 007). Restores central_users and user_roles to the snapshot taken by 006,
-- and empties user_id_map. users / hrms_users were never touched.
-- ONLY valid before go-live: users created through the suite after the snapshot would also be removed.
-- The *_bak_20261201 tables are left in place (no-drop rule).

START TRANSACTION;

DELETE FROM user_id_map;
DELETE FROM user_roles;

DELETE c FROM central_users c
LEFT JOIN central_users_bak_20261201 b ON b.id = c.id
WHERE b.id IS NULL;

UPDATE central_users c
JOIN central_users_bak_20261201 b ON b.id = c.id
SET c.email = b.email,
    c.password_hash = b.password_hash,
    c.hrms_role = b.hrms_role,
    c.finance_role = b.finance_role,
    c.tms_role = b.tms_role,
    c.username = b.username,
    c.full_name = b.full_name,
    c.mobile = b.mobile,
    c.is_active = b.is_active,
    c.must_reset_password = b.must_reset_password,
    c.password_source = b.password_source,
    c.last_login_at = b.last_login_at,
    c.updated_at = b.updated_at;

INSERT INTO user_roles SELECT * FROM user_roles_bak_20261201;

COMMIT;
