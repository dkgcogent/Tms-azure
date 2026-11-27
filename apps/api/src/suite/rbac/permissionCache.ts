import { forcePasswordChange } from '../auth/passwords';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../../config/db';
import { env } from '../../config/env';
import { APP_MODULES, roleCode, type ModuleCode, type ModuleRole } from '../../shared';
import type { SuiteAccess } from '../types';

const cache = new Map<number, SuiteAccess>();
const MAX_ENTRIES = 5000;

/** Loads a user's identity, roles, permissions and legacy ids from the DB. Never from the request. */
export async function loadAccessFromDb(userId: number): Promise<SuiteAccess | null> {
  const [users] = await pool.query<RowDataPacket[]>(
    `SELECT id, email, username, full_name, is_active, must_reset_password
       FROM central_users WHERE id = ? LIMIT 1`,
    [userId],
  );
  const u = users[0];
  if (!u) return null;

  const [roleRows] = await pool.query<RowDataPacket[]>(
    `SELECT ur.module, r.name
       FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = ?`,
    [userId],
  );
  const roles: ModuleRole[] = roleRows.map((r) => ({ module: r.module as ModuleCode, role: r.name as string }));
  const superAdmin = roles.some((r) => r.module === 'suite' && r.role === 'Super Admin');

  const [permRows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT p.code
       FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.role_id AND rp.module = ur.module
       JOIN permissions p ON p.id = rp.permission_id
      WHERE ur.user_id = ?`,
    [userId],
  );

  const [mapRows] = await pool.query<RowDataPacket[]>(
    `SELECT module_code, source_table, old_user_id FROM user_id_map WHERE central_user_id = ?`,
    [userId],
  );
  const legacy: SuiteAccess['legacy'] = {};
  for (const m of mapRows) {
    const mod = m.module_code as ModuleCode;
    legacy[mod] = { ...legacy[mod], [m.source_table as 'users' | 'hrms_users']: Number(m.old_user_id) };
  }

  const modules = new Set<ModuleCode>();
  for (const r of roles) modules.add(r.module);
  if (superAdmin) ['suite', ...APP_MODULES].forEach((m) => modules.add(m as ModuleCode));

  return {
    id: Number(u.id),
    email: u.email,
    username: u.username ?? null,
    name: u.full_name || u.username || u.email,
    isActive: !!u.is_active,
    mustResetPassword: forcePasswordChange() && !!u.must_reset_password,
    superAdmin,
    roles,
    roleCodes: [...new Set(roles.map((r) => roleCode(r.module, r.role)))],
    modules: [...modules],
    permissions: new Set(permRows.map((p) => p.code as string)),
    legacy,
    loadedAt: Date.now(),
  };
}

/** Cached access with a short TTL (PERMISSION_CACHE_TTL_SECONDS, default 60s). */
export async function getAccess(userId: number): Promise<SuiteAccess | null> {
  const hit = cache.get(userId);
  if (hit && Date.now() - hit.loadedAt < env.PERMISSION_CACHE_TTL_SECONDS * 1000) return hit;
  const fresh = await loadAccessFromDb(userId);
  if (fresh) {
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as number);
    cache.set(userId, fresh);
  } else {
    cache.delete(userId);
  }
  return fresh;
}

/** Call after any role/permission/user change. No argument clears everything (e.g. role_permissions edits). */
export function invalidateAccess(userId?: number) {
  if (userId === undefined) cache.clear();
  else cache.delete(userId);
}

export function hasPermission(access: SuiteAccess, code: string): boolean {
  return access.superAdmin || access.permissions.has(code);
}
