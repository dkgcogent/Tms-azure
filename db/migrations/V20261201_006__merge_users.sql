-- V20261201_006__merge_users.sql
-- Merges users (22) + hrms_users (12) + the 2 existing central_users rows into central_users,
-- and fills user_id_map. NEVER writes to users, hrms_users or hrms_employees.
--
-- Identity key = LOWER(TRIM(email)):
--   users       -> users.email
--   hrms_users  -> hrms_employees.email, else hrms_employees.work_email (hrms_users.email is NULL in every row)
--   overrides   -> user_merge_overrides.link_email (manual links approved from the 008 report)
--   still none  -> same hrms_employees mobile as an identity that has an email
--   still none  -> placeholder '<username>@hrms.local' (flagged in 008)
-- Password: hash from the most recently updated source row. must_reset_password = 1 when 2+ source rows merged.
-- Idempotent: re-running converges to the same result (upserts keyed on email / map PK).
-- Requires MySQL 8.0.19+.

-- Snapshots for rollback. CREATE ... IF NOT EXISTS ... SELECT copies only on the FIRST run.
-- (DDL: auto-commits, which is why it sits outside the transaction.)
CREATE TABLE IF NOT EXISTS central_users_bak_20261201 AS SELECT * FROM central_users;
CREATE TABLE IF NOT EXISTS user_roles_bak_20261201   AS SELECT * FROM user_roles;

START TRANSACTION;

DROP TEMPORARY TABLE IF EXISTS tmp_people;
CREATE TEMPORARY TABLE tmp_people (
  src            VARCHAR(30)  NOT NULL,
  old_id         INT          NOT NULL,
  email_norm     VARCHAR(255) NULL,
  username       VARCHAR(100) NULL,
  full_name      VARCHAR(255) NULL,
  mobile_norm    VARCHAR(20)  NULL,
  password_hash  VARCHAR(255) NOT NULL,
  updated_at     DATETIME     NULL,
  placeholder    TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (src, old_id)
);

-- 1. Stage the people.
INSERT INTO tmp_people (src, old_id, email_norm, username, full_name, password_hash, updated_at)
SELECT 'central_users', b.id, NULLIF(LOWER(TRIM(b.email)), ''), NULL, NULL, b.password_hash, COALESCE(b.updated_at, b.created_at)
FROM central_users_bak_20261201 b;

INSERT INTO tmp_people (src, old_id, email_norm, username, full_name, password_hash, updated_at)
SELECT 'users', u.id, NULLIF(LOWER(TRIM(u.email)), ''), LEFT(TRIM(u.username), 100), TRIM(u.username), u.password_hash,
       COALESCE(u.updated_at, u.created_at)
FROM users u;

INSERT INTO tmp_people (src, old_id, email_norm, username, full_name, mobile_norm, password_hash, updated_at)
SELECT 'hrms_users', h.id,
       LOWER(COALESCE(NULLIF(TRIM(e.email), ''), NULLIF(TRIM(e.work_email), ''))),
       TRIM(h.username),
       TRIM(REGEXP_REPLACE(h.full_name, '\\s+', ' ')),
       NULLIF(RIGHT(REGEXP_REPLACE(COALESCE(e.mobile, ''), '[^0-9]', ''), 10), ''),
       h.password_hash,
       COALESCE(h.updated_at, h.created_at)
FROM hrms_users h
LEFT JOIN hrms_employees e ON e.id = h.employee_id;

UPDATE tmp_people SET mobile_norm = NULL
WHERE mobile_norm IS NOT NULL AND (mobile_norm REGEXP '^0+$' OR CHAR_LENGTH(mobile_norm) < 10);

-- 2a. Manual links (approved overrides win over the computed email).
UPDATE tmp_people t
JOIN user_merge_overrides o ON o.source_table = t.src AND o.old_user_id = t.old_id
SET t.email_norm = LOWER(TRIM(o.link_email));

-- 2b. Missing email -> borrow the email of an identity with the same mobile.
DROP TEMPORARY TABLE IF EXISTS tmp_mobile;
CREATE TEMPORARY TABLE tmp_mobile AS
SELECT mobile_norm, MIN(email_norm) AS email_norm
FROM tmp_people WHERE mobile_norm IS NOT NULL AND email_norm IS NOT NULL
GROUP BY mobile_norm;

UPDATE tmp_people t JOIN tmp_mobile m ON m.mobile_norm = t.mobile_norm
SET t.email_norm = m.email_norm
WHERE t.email_norm IS NULL;

-- 2c. Still missing -> placeholder.
UPDATE tmp_people
SET email_norm = LOWER(CONCAT(REGEXP_REPLACE(COALESCE(username, CONCAT(src, old_id)), '[^A-Za-z0-9._-]', '-'), '@hrms.local')),
    placeholder = 1
WHERE email_norm IS NULL;

-- 3. One row per identity.
DROP TEMPORARY TABLE IF EXISTS tmp_identity;
CREATE TEMPORARY TABLE tmp_identity AS
SELECT email_norm,
       MAX(CASE WHEN rn_pwd = 1  THEN password_hash END) AS password_hash,
       MAX(CASE WHEN rn_pwd = 1  THEN src END)           AS password_source,
       MAX(CASE WHEN rn_name = 1 THEN username END)      AS username_pref,
       MAX(CASE WHEN rn_name = 1 THEN full_name END)     AS full_name,
       MAX(mobile_norm)                                  AS mobile,
       COUNT(*)                                          AS n_src,
       MAX(src = 'hrms_users')                           AS has_hrms,
       MAX(placeholder)                                  AS placeholder
FROM (
  SELECT t.*,
         ROW_NUMBER() OVER (PARTITION BY email_norm ORDER BY updated_at DESC, (src = 'hrms_users') DESC, old_id) AS rn_pwd,
         ROW_NUMBER() OVER (PARTITION BY email_norm
                            ORDER BY (src = 'hrms_users') DESC, (src = 'users') DESC, old_id)               AS rn_name
  FROM tmp_people t
) ranked
GROUP BY email_norm;

-- Unique usernames: HRMS logins keep theirs; clashes get '.2', '.3' ... (listed in 008).
DROP TEMPORARY TABLE IF EXISTS tmp_identity_final;
CREATE TEMPORARY TABLE tmp_identity_final AS
SELECT i.*,
       CASE WHEN i.username_pref IS NULL THEN NULL
            WHEN i.rn_user = 1 THEN i.username_pref
            ELSE LEFT(CONCAT(i.username_pref, '.', i.rn_user), 100) END AS username_final
FROM (
  SELECT x.*, ROW_NUMBER() OVER (PARTITION BY LOWER(x.username_pref) ORDER BY x.has_hrms DESC, x.email_norm) AS rn_user
  FROM tmp_identity x
) i;

-- 4. Upsert central_users. Existing values for username/name/mobile are kept if already set.
INSERT INTO central_users (email, username, full_name, mobile, password_hash, password_source, must_reset_password, is_active)
SELECT * FROM (
  SELECT f.email_norm AS email, f.username_final AS username, f.full_name, f.mobile, f.password_hash, f.password_source,
         (f.n_src >= 2) AS must_reset_password, 1 AS is_active
  FROM tmp_identity_final f
) AS n
ON DUPLICATE KEY UPDATE
  username            = COALESCE(central_users.username,  n.username),
  full_name           = COALESCE(central_users.full_name, n.full_name),
  mobile              = COALESCE(central_users.mobile,    n.mobile),
  password_hash       = n.password_hash,
  password_source     = n.password_source,
  must_reset_password = GREATEST(central_users.must_reset_password, n.must_reset_password);

-- 5. user_id_map. users rows serve both TMS and Finance; hrms_users rows serve HRMS.
INSERT INTO user_id_map (module_code, source_table, old_user_id, central_user_id)
SELECT * FROM (
  SELECT m.module_code, 'users' AS source_table, t.old_id AS old_user_id, c.id AS central_user_id
  FROM tmp_people t
  JOIN central_users c ON c.email = t.email_norm
  JOIN (SELECT 'tms' AS module_code UNION ALL SELECT 'finance') m
  WHERE t.src = 'users'
) AS n
ON DUPLICATE KEY UPDATE central_user_id = n.central_user_id;

INSERT INTO user_id_map (module_code, source_table, old_user_id, central_user_id)
SELECT * FROM (
  SELECT 'hrms' AS module_code, 'hrms_users' AS source_table, t.old_id AS old_user_id, c.id AS central_user_id
  FROM tmp_people t
  JOIN central_users c ON c.email = t.email_norm
  WHERE t.src = 'hrms_users'
) AS n
ON DUPLICATE KEY UPDATE central_user_id = n.central_user_id;

COMMIT;

DROP TEMPORARY TABLE IF EXISTS tmp_identity_final;
DROP TEMPORARY TABLE IF EXISTS tmp_identity;
DROP TEMPORARY TABLE IF EXISTS tmp_mobile;
DROP TEMPORARY TABLE IF EXISTS tmp_people;

-- Quick check (read-only)
SELECT (SELECT COUNT(*) FROM central_users) AS central_users,
       (SELECT COUNT(*) FROM user_id_map)   AS map_rows,
       (SELECT COUNT(*) FROM central_users WHERE must_reset_password = 1) AS must_reset;
