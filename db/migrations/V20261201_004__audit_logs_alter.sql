-- V20261201_004__audit_logs_alter.sql
-- audit_logs exists (0 rows): id, actor_id, actor_role enum('employee','hr','admin'), action, entity, entity_id, details JSON, created_at.
-- Additive: new columns, and actor_role widened from ENUM to VARCHAR(50) (table is empty; widening loses nothing).
-- actor_id holds central_users.id for suite writes.

CALL suite_add_column('audit_logs', 'module',      'VARCHAR(20) NULL AFTER actor_role');
CALL suite_add_column('audit_logs', 'before_json', 'JSON NULL AFTER details');
CALL suite_add_column('audit_logs', 'after_json',  'JSON NULL AFTER before_json');
CALL suite_add_column('audit_logs', 'ip',          'VARCHAR(45) NULL AFTER after_json');
CALL suite_add_column('audit_logs', 'user_agent',  'VARCHAR(255) NULL AFTER ip');
CALL suite_add_column('audit_logs', 'request_id',  'VARCHAR(64) NULL AFTER user_agent');

-- Idempotent: re-running MODIFY to the same definition is a no-op.
ALTER TABLE audit_logs MODIFY COLUMN actor_role VARCHAR(50) NULL;

CALL suite_add_index('audit_logs', 'ix_audit_entity', 'INDEX ix_audit_entity (module, entity, entity_id)');
CALL suite_add_index('audit_logs', 'ix_audit_actor',  'INDEX ix_audit_actor (actor_id, created_at)');
CALL suite_add_index('audit_logs', 'ix_audit_time',   'INDEX ix_audit_time (created_at)');
