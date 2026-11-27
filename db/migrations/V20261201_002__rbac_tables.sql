-- V20261201_002__rbac_tables.sql
-- Creates the RBAC tables that do not exist yet (confirmed by read-only probe 2026-11-27).
-- roles (10 rows) and user_roles(user_id, role_id, module) already exist and are reused as-is.

CREATE TABLE IF NOT EXISTS modules (
  code        VARCHAR(20)  NOT NULL PRIMARY KEY,   -- 'suite' | 'tms' | 'hrms' | 'finance' (matches user_roles.module)
  name        VARCHAR(100) NOT NULL,
  sort_order  INT          NOT NULL DEFAULT 0,
  is_active   TINYINT(1)   NOT NULL DEFAULT 1,
  created_at  TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS permissions (
  id           INT          NOT NULL AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(100) NOT NULL,
  module_code  VARCHAR(20)  NOT NULL,
  description  VARCHAR(255) NULL,
  created_at   TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_permissions_code (code),
  KEY ix_permissions_module (module_code),
  CONSTRAINT fk_permissions_module FOREIGN KEY (module_code) REFERENCES modules (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id        INT         NOT NULL,
  module         VARCHAR(20) NOT NULL,
  permission_id  INT         NOT NULL,
  created_at     TIMESTAMP   NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (role_id, module, permission_id),
  KEY ix_role_permissions_perm (permission_id),
  CONSTRAINT fk_rp_role       FOREIGN KEY (role_id)       REFERENCES roles (id),
  CONSTRAINT fk_rp_module     FOREIGN KEY (module)        REFERENCES modules (code),
  CONSTRAINT fk_rp_permission FOREIGN KEY (permission_id) REFERENCES permissions (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Lookup speed for permission loading (user_roles PK is (user_id, role_id, module) already).
CALL suite_add_index('user_roles', 'ix_user_roles_role_module', 'INDEX ix_user_roles_role_module (role_id, module)');
