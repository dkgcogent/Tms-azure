import type { Conn } from '../../config/db';

/**
 * Keeps legacy login rows on the same password hash as central_users, so the old deployments keep
 * accepting the same password during the 2-week transition. Both bcrypt libraries read $2a$/$2b$ hashes.
 */
export async function syncLegacyPasswords(conn: Conn, centralUserId: number, hash: string) {
  await conn.query(
    `UPDATE users u JOIN user_id_map m ON m.source_table = 'users' AND m.old_user_id = u.id
        SET u.password_hash = ? WHERE m.central_user_id = ?`,
    [hash, centralUserId],
  );
  await conn.query(
    `UPDATE hrms_users h JOIN user_id_map m ON m.source_table = 'hrms_users' AND m.old_user_id = h.id
        SET h.password_hash = ? WHERE m.central_user_id = ?`,
    [hash, centralUserId],
  );
}
