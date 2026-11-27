-- V20261201_008__conflict_report.sql
-- READ-ONLY. Run after 006/007 (sections 1-4 also work before). Review with the business owner;
-- approved manual links go into user_merge_overrides, then re-run 006 and 007.

-- 1. Same email, different names across sources
SELECT 'same_email_diff_name' AS issue, LOWER(TRIM(x.email)) AS email,
       GROUP_CONCAT(DISTINCT CONCAT(x.src, '#', x.id, ':', x.name) SEPARATOR ' | ') AS rows_found
FROM (
  SELECT 'users' src, u.id, u.email, TRIM(u.username) name FROM users u
  UNION ALL
  SELECT 'hrms_users', h.id, COALESCE(NULLIF(e.email, ''), e.work_email), TRIM(h.full_name)
  FROM hrms_users h LEFT JOIN hrms_employees e ON e.id = h.employee_id
) x
WHERE COALESCE(TRIM(x.email), '') <> ''
GROUP BY LOWER(TRIM(x.email))
HAVING COUNT(*) > 1 AND COUNT(DISTINCT LOWER(x.name)) > 1;

-- 2. HRMS logins whose employee has no email (they get a placeholder)
SELECT 'hrms_missing_email' AS issue, h.id AS hrms_user_id, h.username, h.full_name, h.employee_id
FROM hrms_users h LEFT JOIN hrms_employees e ON e.id = h.employee_id
WHERE COALESCE(NULLIF(TRIM(e.email), ''), NULLIF(TRIM(e.work_email), '')) IS NULL;

-- 3. Duplicate mobiles across different employees
SELECT 'duplicate_mobile' AS issue, RIGHT(REGEXP_REPLACE(e.mobile, '[^0-9]', ''), 10) AS mobile_last10,
       GROUP_CONCAT(e.id ORDER BY e.id) AS employee_ids
FROM hrms_employees e
WHERE REGEXP_REPLACE(COALESCE(e.mobile, ''), '[^0-9]', '') NOT REGEXP '^0*$'
GROUP BY mobile_last10 HAVING COUNT(*) > 1;

-- 4. Possible same person by normalised name (manual decision; not auto-merged)
SELECT 'possible_same_person' AS issue, x.name_norm,
       GROUP_CONCAT(CONCAT(x.src, '#', x.id, ' <', COALESCE(x.email, '-'), '>') SEPARATOR ' | ') AS candidates
FROM (
  SELECT 'users' src, u.id, u.email, LOWER(REGEXP_REPLACE(TRIM(u.username), '[^A-Za-z]', '')) name_norm FROM users u
  UNION ALL
  SELECT 'hrms_users', h.id, COALESCE(NULLIF(e.email, ''), e.work_email),
         LOWER(REGEXP_REPLACE(TRIM(SUBSTRING_INDEX(h.full_name, ' ', 1)), '[^A-Za-z]', ''))
  FROM hrms_users h LEFT JOIN hrms_employees e ON e.id = h.employee_id
) x
WHERE x.name_norm <> ''
GROUP BY x.name_norm HAVING COUNT(DISTINCT LOWER(COALESCE(x.email, CONCAT(x.src, x.id)))) > 1;

-- 5. Likely email typos
SELECT 'email_typo' AS issue, u.id, u.email
FROM users u
WHERE u.email REGEXP '\\.(con|cmo|ocm|co)$' OR u.email REGEXP '@(gmial|gamil|gmai|gmal)\\.';

-- 6. Central users with no role after 007
SELECT 'no_role' AS issue, c.id, c.email, c.username
FROM central_users c LEFT JOIN user_roles ur ON ur.user_id = c.id
WHERE ur.user_id IS NULL;

-- 7. Users who must reset their password
SELECT 'must_reset' AS issue, c.id, c.email, c.username, c.password_source
FROM central_users c WHERE c.must_reset_password = 1;

-- 8. Username clashes resolved with a suffix, and placeholder emails
SELECT 'username_suffixed' AS issue, c.id, c.email, c.username
FROM central_users c WHERE c.username REGEXP '\\.[0-9]+$';
SELECT 'placeholder_email' AS issue, c.id, c.email, c.username
FROM central_users c WHERE c.email LIKE '%@hrms.local';

-- 9. Test-looking accounts (to deactivate after review; never deleted)
SELECT 'test_account' AS issue, c.id, c.email, c.username
FROM central_users c
WHERE c.email REGEXP '(^|[^a-z])(test|tester|dev|demo|dummy)[^a-z]*@'
   OR c.username REGEXP '^(admin[0-9]+|test.*|tester|dev)$';
