-- V20261201_001__central_users_alter.sql
-- Extends the existing central_users (2 rows) into the suite user master. Additive only.
-- Existing columns (email, password_hash, hrms_role, finance_role, tms_role, created_at, updated_at) are kept.
-- hrms_role / finance_role / tms_role are DEPRECATED (roles live in user_roles) but not dropped.
-- DDL auto-commits in MySQL; idempotency comes from the helper procedures.

CALL suite_add_column('central_users', 'username',            'VARCHAR(100) NULL AFTER email');
CALL suite_add_column('central_users', 'full_name',           'VARCHAR(255) NULL AFTER username');
CALL suite_add_column('central_users', 'mobile',              'VARCHAR(20) NULL AFTER full_name');
CALL suite_add_column('central_users', 'is_active',           'TINYINT(1) NOT NULL DEFAULT 1 AFTER password_hash');
CALL suite_add_column('central_users', 'must_reset_password', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER is_active');
CALL suite_add_column('central_users', 'password_source',     'VARCHAR(30) NULL AFTER must_reset_password');
CALL suite_add_column('central_users', 'last_login_at',       'DATETIME NULL AFTER password_source');

CALL suite_add_index('central_users', 'uq_central_users_username', 'UNIQUE INDEX uq_central_users_username (username)');
CALL suite_add_index('central_users', 'ix_central_users_mobile',   'INDEX ix_central_users_mobile (mobile)');
