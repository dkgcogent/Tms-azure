-- MANUAL, REQUIRES APPROVAL. Never run automatically (no-drop rule).
-- Removes ONLY the tables created by V20261201_002. Run the 005 rollback first.
-- DROP TABLE role_permissions;
-- DROP TABLE permissions;
-- DROP TABLE modules;
-- ALTER TABLE user_roles DROP INDEX ix_user_roles_role_module;
SELECT 'Manual rollback: see comments in this file' AS note;
