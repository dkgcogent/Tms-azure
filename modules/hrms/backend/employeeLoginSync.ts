import type { RequestHandler } from 'express';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { withTransaction } from '../../../apps/api/src/config/db';
import { invalidateHrmsProfile } from '../../../apps/api/src/suite/adapters';
import { auditContext, writeAudit } from '../../../apps/api/src/suite/audit/auditService';
import { generateTempPassword, hashPassword } from '../../../apps/api/src/suite/auth/passwords';
import { logger } from '../../../apps/api/src/suite/logger';
import { invalidateAccess } from '../../../apps/api/src/suite/rbac/permissionCache';

/**
 * SUITE ADDITION (phase 2). HRMS's createEmployee auto-creates an hrms_users login with the hard-coded password
 * 'password123'. HRMS code and its response are unchanged; this hook runs right after HRMS answers 201 and:
 *   1. finds the new hrms_users row for the employee (employee_id = response.id)
 *   2. links it to an existing central user (same email) or creates one  [role: (Employee, hrms)]
 *   3. replaces the known password with a random hash on BOTH rows and sets must_reset_password = 1
 * The employee gets a usable password when an admin uses "Reset password" in Users & access.
 * Failures are logged and audited but never change the HRMS response.
 */
export const employeeLoginSync: RequestHandler = (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = ((body: unknown) => {
    const id = (body as { id?: unknown } | null)?.id;
    if (res.statusCode !== 201 || typeof id !== 'number') return originalJson(body);
    void syncEmployeeLogin(id, auditContext(req))
      .catch((err) => logger.error('hrms_employee_login_sync_failed', { employeeId: id, err: String(err?.message ?? err) }))
      .finally(() => originalJson(body));
    return res;
  }) as typeof res.json;
  next();
};

async function syncEmployeeLogin(employeeId: number, ctx: ReturnType<typeof auditContext>) {
  const unusable = await hashPassword(generateTempPassword());

  const centralId = await withTransaction(async (conn) => {
    const [hu] = await conn.query<RowDataPacket[]>(
      `SELECT h.id, h.username, h.full_name, COALESCE(NULLIF(TRIM(e.email), ''), NULLIF(TRIM(e.work_email), '')) AS email,
              RIGHT(REGEXP_REPLACE(COALESCE(e.mobile, ''), '[^0-9]', ''), 10) AS mobile
         FROM hrms_users h JOIN hrms_employees e ON e.id = h.employee_id
        WHERE h.employee_id = ? ORDER BY h.id DESC LIMIT 1 FOR UPDATE`,
      [employeeId],
    );
    const h = hu[0];
    if (!h) return null; // HRMS did not create a login (it swallows that error itself)

    const [mapped] = await conn.query<RowDataPacket[]>(
      `SELECT central_user_id FROM user_id_map WHERE source_table = 'hrms_users' AND old_user_id = ?`,
      [h.id],
    );
    if (mapped[0]) return null; // already linked: never touch an existing account's password

    const email = (h.email as string | null)?.toLowerCase() || `${String(h.username).replace(/[^A-Za-z0-9._-]/g, '-').toLowerCase()}@hrms.local`;
    const [existing] = await conn.query<RowDataPacket[]>('SELECT id FROM central_users WHERE email = ? LIMIT 1', [email]);

    let cid: number;
    if (existing[0]) {
      cid = Number(existing[0].id);
    } else {
      const [taken] = await conn.query<RowDataPacket[]>('SELECT id FROM central_users WHERE username = ? LIMIT 1', [h.username]);
      const [ins] = await conn.query<ResultSetHeader>(
        `INSERT INTO central_users (email, username, full_name, mobile, password_hash, is_active, must_reset_password, password_source)
         VALUES (?, ?, ?, ?, ?, 1, 1, 'hrms_employee_create')`,
        [email, taken[0] ? null : h.username, h.full_name, h.mobile || null, unusable],
      );
      cid = ins.insertId;
    }

    // Replace HRMS's known default password; the suite account gets a reset from an admin.
    await conn.query('UPDATE hrms_users SET password_hash = ? WHERE id = ?', [unusable, h.id]);
    await conn.query(
      `INSERT IGNORE INTO user_id_map (module_code, source_table, old_user_id, central_user_id) VALUES ('hrms', 'hrms_users', ?, ?)`,
      [h.id, cid],
    );
    await conn.query(
      `INSERT IGNORE INTO user_roles (user_id, role_id, module)
       SELECT ?, r.id, 'hrms' FROM roles r WHERE r.name = 'Employee'`,
      [cid],
    );
    await writeAudit(
      {
        ...ctx,
        module: 'hrms',
        action: existing[0] ? 'link_login' : 'create_login',
        entity: 'central_users',
        entityId: cid,
        after: { hrmsUserId: h.id, employeeId, email, linkedExisting: !!existing[0], defaultPasswordReplaced: true },
      },
      conn,
    );
    invalidateHrmsProfile(Number(h.id));
    return cid;
  });

  if (centralId) invalidateAccess(centralId);
}
