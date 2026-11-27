-- Rollback for V20261201_007: restores user_roles to the 4 original rows snapshotted by 006.
START TRANSACTION;
DELETE FROM user_roles;
INSERT INTO user_roles SELECT * FROM user_roles_bak_20261201;
COMMIT;
