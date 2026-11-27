-- MANUAL, REQUIRES APPROVAL. Never run automatically (no-drop rule).
-- Removes ONLY the columns/indexes added by V20261201_001. Run the 006 rollback first.
-- ALTER TABLE central_users DROP INDEX uq_central_users_username;
-- ALTER TABLE central_users DROP INDEX ix_central_users_mobile;
-- ALTER TABLE central_users DROP COLUMN username, DROP COLUMN full_name, DROP COLUMN mobile,
--   DROP COLUMN is_active, DROP COLUMN must_reset_password, DROP COLUMN password_source, DROP COLUMN last_login_at;
SELECT 'Manual rollback: see comments in this file' AS note;
