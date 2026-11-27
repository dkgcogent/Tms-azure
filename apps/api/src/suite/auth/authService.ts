import type { RowDataPacket } from 'mysql2';
import { pool, withTransaction } from '../../config/db';
import type { LoginResponse } from '../../shared';
import { writeAudit, type AuditEntry } from '../audit/auditService';
import { AppError, badRequest, unauthorized } from '../errors';
import { getAccess, invalidateAccess } from '../rbac/permissionCache';
import { syncLegacyPasswords } from '../users/legacySync';
import { getSuiteUser } from '../users/userService';
import { burnTime, hashPassword, verifyPassword } from './passwords';
import { signToken } from './tokens';

type Ctx = Pick<AuditEntry, 'ip' | 'userAgent' | 'requestId'>;

const INVALID = 'Invalid email/username or password';

/** One login for the whole suite, against central_users. `login` is an email or a username. */
export async function login(loginId: string, password: string, ctx: Ctx): Promise<LoginResponse> {
  const login = loginId.trim();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, email, password_hash, is_active
       FROM central_users
      WHERE email = ? OR username = ?
      ORDER BY (email = ?) DESC
      LIMIT 1`,
    [login.toLowerCase(), login, login.toLowerCase()],
  );
  const row = rows[0];

  if (!row) {
    await burnTime(password);
    await writeAudit({ ...ctx, actorId: null, module: 'suite', action: 'login_failed', entity: 'auth', details: { login, reason: 'unknown_login' } });
    throw unauthorized(INVALID);
  }

  let ok = await verifyPassword(password, row.password_hash);
  let viaLegacy = false;
  if (!ok) {
    // Same credentials as before the merge: someone who had BOTH a TMS/Finance and an HRMS account with different
    // passwords was merged into one login carrying only one of them. Also accept the password of any old account
    // linked to THIS person (user_id_map). After a password change in the suite all linked rows share one hash.
    const [legacy] = await pool.query<RowDataPacket[]>(
      `SELECT u.password_hash FROM user_id_map m JOIN users u ON u.id = m.old_user_id
        WHERE m.central_user_id = ? AND m.source_table = 'users'
       UNION
       SELECT h.password_hash FROM user_id_map m JOIN hrms_users h ON h.id = m.old_user_id
        WHERE m.central_user_id = ? AND m.source_table = 'hrms_users'`,
      [row.id, row.id],
    );
    for (const l of legacy) {
      if (l.password_hash && l.password_hash !== row.password_hash && (await verifyPassword(password, l.password_hash))) {
        ok = true;
        viaLegacy = true;
        break;
      }
    }
  }
  if (!ok) {
    await writeAudit({ ...ctx, actorId: row.id, module: 'suite', action: 'login_failed', entity: 'auth', entityId: row.id, details: { reason: 'bad_password' } });
    throw unauthorized(INVALID);
  }
  if (!row.is_active) {
    await writeAudit({ ...ctx, actorId: row.id, module: 'suite', action: 'login_failed', entity: 'auth', entityId: row.id, details: { reason: 'inactive' } });
    throw new AppError(403, 'ACCOUNT_DISABLED', 'Your account is disabled. Please contact an administrator.');
  }

  await pool.query('UPDATE central_users SET last_login_at = NOW() WHERE id = ?', [row.id]);
  invalidateAccess(row.id);
  const access = await getAccess(row.id);
  if (!access) throw unauthorized(INVALID);

  await writeAudit({
    ...ctx,
    actorId: access.id,
    actorRole: access.roleCodes.join(',').slice(0, 50),
    module: 'suite',
    action: 'login',
    entity: 'auth',
    entityId: access.id,
    details: viaLegacy ? { via: 'linked_legacy_password' } : undefined,
  });

  const user = await getSuiteUser(access.id);
  return { token: signToken(access), user };
}

/**
 * Changes the suite password and keeps the legacy rows (users / hrms_users) in sync, so the old
 * deployments keep accepting the same password during the 2-week transition.
 */
export async function changePassword(userId: number, currentPassword: string, newPassword: string, ctx: Ctx) {
  if (currentPassword === newPassword) throw badRequest('The new password must be different from the current one');
  const [rows] = await pool.query<RowDataPacket[]>('SELECT password_hash FROM central_users WHERE id = ?', [userId]);
  if (!rows[0] || !(await verifyPassword(currentPassword, rows[0].password_hash))) {
    throw new AppError(400, 'WRONG_PASSWORD', 'Current password is incorrect');
  }
  const hash = await hashPassword(newPassword);

  await withTransaction(async (conn) => {
    await conn.query(
      `UPDATE central_users SET password_hash = ?, must_reset_password = 0, password_source = 'suite' WHERE id = ?`,
      [hash, userId],
    );
    await syncLegacyPasswords(conn, userId, hash);
    await writeAudit({ ...ctx, actorId: userId, module: 'suite', action: 'password_change', entity: 'central_users', entityId: userId }, conn);
  });
  invalidateAccess(userId);
}
