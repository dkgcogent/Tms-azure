-- V20261201_003__user_id_map.sql
-- user_id_map: links each legacy login row to its central user. Old FKs keep pointing at users / hrms_users.
-- user_merge_overrides: manual identity links approved from the conflict report (replaces "manual_links.csv").

CREATE TABLE IF NOT EXISTS user_id_map (
  module_code      VARCHAR(20) NOT NULL,          -- 'tms' | 'hrms' | 'finance'
  source_table     VARCHAR(30) NOT NULL,          -- 'users' | 'hrms_users'
  old_user_id      INT         NOT NULL,
  central_user_id  INT         NOT NULL,
  created_at       TIMESTAMP   NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (module_code, source_table, old_user_id),
  KEY ix_user_id_map_central (central_user_id),
  CONSTRAINT fk_uim_central FOREIGN KEY (central_user_id) REFERENCES central_users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_merge_overrides (
  source_table   VARCHAR(30)  NOT NULL,           -- 'users' | 'hrms_users'
  old_user_id    INT          NOT NULL,
  link_email     VARCHAR(255) NOT NULL,           -- identity email this row must merge into
  approved_by    VARCHAR(100) NOT NULL,
  note           VARCHAR(255) NULL,
  created_at     TIMESTAMP    NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (source_table, old_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
