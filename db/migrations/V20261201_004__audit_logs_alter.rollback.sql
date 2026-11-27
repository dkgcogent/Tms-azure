-- MANUAL, REQUIRES APPROVAL. Never run automatically (no-drop rule).
-- Narrowing actor_role back to the ENUM fails if suite roles were written; inspect first:
--   SELECT DISTINCT actor_role FROM audit_logs;
-- ALTER TABLE audit_logs DROP INDEX ix_audit_entity, DROP INDEX ix_audit_actor, DROP INDEX ix_audit_time;
-- ALTER TABLE audit_logs DROP COLUMN module, DROP COLUMN before_json, DROP COLUMN after_json,
--   DROP COLUMN ip, DROP COLUMN user_agent, DROP COLUMN request_id;
-- ALTER TABLE audit_logs MODIFY COLUMN actor_role ENUM('employee','hr','admin') NULL;
SELECT 'Manual rollback: see comments in this file' AS note;
