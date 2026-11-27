import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool, withTransaction, type Conn } from '../../config/db';
import {
  APP_MODULES,
  ASSIGNABLE_ROLES,
  type MeResponse,
  type ModuleCode,
  type ModuleRole,
  type SuiteUser,
} from '../../shared';
import { buildLegacyUser, invalidateHrmsProfile } from '../adapters';
import { writeAudit, type AuditEntry } from '../audit/auditService';
import { syncLegacyPasswords } from './legacySync';
import { forcePasswordChange, hashPassword, issueTempPassword } from '../auth/passwords';
import { badRequest, conflict, forbidden, notFound } from '../errors';
import { invalidateAccess } from '../rbac/permissionCache';
import type { SuiteAccess } from '../types';

type Ctx = Pick<AuditEntry, 'actorId' | 'actorRole' | 'ip' | 'userAgent' | 'requestId'>;

// ---------------------------------------------------------------- reads

const USER_COLS = `c.id, c.email, c.username, c.full_name, c.mobile, c.is_active, c.must_reset_password, c.last_login_at`;

async function rolesFor(ids: number[], db: Pick<Conn, 'query'> = pool): Promise<Map<number, ModuleRole[]>> {
  const out = new Map<number, ModuleRole[]>();
  if (!ids.length) return out;
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT ur.user_id, ur.module, r.name FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id IN (?) ORDER BY ur.module, r.name`,
    [ids],
  );
  for (const r of rows) {
    const list = out.get(r.user_id) ?? [];
    list.push({ module: r.module, role: r.name });
    out.set(r.user_id, list);
  }
  return out;
}

function toSuiteUser(row: RowDataPacket, roles: ModuleRole[]): SuiteUser {
  const superAdmin = roles.some((r) => r.module === 'suite' && r.role === 'Super Admin');
  const modules = new Set<ModuleCode>(roles.map((r) => r.module));
  if (superAdmin) (['suite', ...APP_MODULES] as ModuleCode[]).forEach((m) => modules.add(m));
  return {
    id: Number(row.id),
    email: row.email,
    username: row.username ?? null,
    name: row.full_name || row.username || row.email,
    mobile: row.mobile ?? null,
    isActive: !!row.is_active,
    mustResetPassword: forcePasswordChange() && !!row.must_reset_password,
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
    modules: [...modules],
    roles,
  };
}

export async function getSuiteUser(id: number, db: Pick<Conn, 'query'> = pool): Promise<SuiteUser> {
  const [rows] = await db.query<RowDataPacket[]>(`SELECT ${USER_COLS} FROM central_users c WHERE c.id = ?`, [id]);
  if (!rows[0]) throw notFound('User not found');
  const roles = await rolesFor([id], db);
  return toSuiteUser(rows[0], roles.get(id) ?? []);
}

export async function meResponse(a: SuiteAccess): Promise<MeResponse> {
  const legacy: MeResponse['legacy'] = {};
  for (const m of APP_MODULES) {
    if (!a.modules.includes(m)) continue;
    try {
      legacy[m] = (await buildLegacyUser(m, a)) as never;
    } catch {
      // No legacy account for this module yet (the module screens show "ask an administrator").
    }
  }
  return {
    user: await getSuiteUser(a.id),
    roleCodes: a.roleCodes,
    permissions: [...a.permissions].sort(),
    superAdmin: a.superAdmin,
    legacy,
  };
}

export interface ListUsersQuery {
  q?: string;
  module?: ModuleCode;
  active?: 'true' | 'false';
  page: number;
  pageSize: number;
}

export async function listUsers(query: ListUsersQuery) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (query.q) {
    where.push('(c.email LIKE ? OR c.username LIKE ? OR c.full_name LIKE ? OR c.mobile LIKE ?)');
    const like = `%${query.q.replace(/[%_\\]/g, '\\$&')}%`;
    params.push(like, like, like, like);
  }
  if (query.active) {
    where.push('c.is_active = ?');
    params.push(query.active === 'true' ? 1 : 0);
  }
  if (query.module) {
    where.push('EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = c.id AND ur.module = ?)');
    params.push(query.module);
  }
  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM central_users c ${whereSql}`, params);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${USER_COLS} FROM central_users c ${whereSql} ORDER BY c.full_name IS NULL, c.full_name, c.email LIMIT ? OFFSET ?`,
    [...params, query.pageSize, (query.page - 1) * query.pageSize],
  );
  const roles = await rolesFor(rows.map((r) => Number(r.id)));
  return {
    data: rows.map((r) => toSuiteUser(r, roles.get(Number(r.id)) ?? [])),
    meta: { page: query.page, pageSize: query.pageSize, total: Number(total) },
  };
}

// ---------------------------------------------------------------- role checks

function assertAssignable(roles: ModuleRole[], actor: SuiteAccess) {
  const seen = new Set<string>();
  for (const r of roles) {
    if (!ASSIGNABLE_ROLES[r.module]?.includes(r.role as never)) {
      throw badRequest(`Role "${r.role}" cannot be assigned in module "${r.module}"`);
    }
    const key = `${r.module}|${r.role}`;
    if (seen.has(key)) throw badRequest(`Duplicate role ${r.role} in ${r.module}`);
    seen.add(key);
    if (r.role === 'Super Admin' && !actor.superAdmin) throw forbidden('Only a Super Admin can grant Super Admin');
    if (r.module === 'suite' && !actor.superAdmin && !actor.permissions.has('suite.role.edit')) throw forbidden();
  }
}

async function roleIds(conn: Conn, roles: ModuleRole[]): Promise<Map<string, number>> {
  const names = [...new Set(roles.map((r) => r.role))];
  const out = new Map<string, number>();
  if (!names.length) return out;
  const [rows] = await conn.query<RowDataPacket[]>('SELECT id, name FROM roles WHERE name IN (?)', [names]);
  for (const r of rows) out.set(r.name, Number(r.id));
  for (const n of names) if (!out.has(n)) throw badRequest(`Role "${n}" does not exist. Run migration 005.`);
  return out;
}

// ---------------------------------------------------------------- legacy provisioning

/** Legacy users.role value the old TMS/Finance apps expect for this set of suite roles. */
export function legacyUsersRole(roles: ModuleRole[]): string {
  const tms = roles.filter((r) => r.module === 'tms').map((r) => r.role);
  const fin = roles.filter((r) => r.module === 'finance').map((r) => r.role);
  if (roles.some((r) => r.role === 'Super Admin')) return 'admin';
  if (tms.length && tms.every((r) => r === 'Vendor')) return 'vendor';
  if (tms.length && tms.every((r) => r === 'Customer')) return 'customer';
  if (tms.length) return 'admin';
  if (fin.length && fin.every((r) => r === 'Employee')) return 'employee';
  return 'admin';
}

/** Legacy hrms_users.role enum value for this set of suite roles. */
export function legacyHrmsRole(roles: ModuleRole[]): 'admin' | 'hr' | 'manager' | 'employee' {
  const h = roles.filter((r) => r.module === 'hrms').map((r) => r.role);
  if (roles.some((r) => r.role === 'Super Admin') || h.includes('Admin')) return 'admin';
  if (h.includes('HR')) return 'hr';
  if (h.includes('Manager')) return 'manager';
  return 'employee';
}

interface CentralRow {
  id: number;
  email: string;
  username: string | null;
  full_name: string | null;
  password_hash: string;
}

/**
 * Makes sure the legacy login rows exist for every module the user can now open, and keeps their role
 * column in step (the old deployments still read it during the transition). Never deletes legacy rows.
 */
export async function ensureLegacyAccounts(conn: Conn, c: CentralRow, roles: ModuleRole[], hrmsEmployeeId?: number | null) {
  const superAdmin = roles.some((r) => r.role === 'Super Admin');
  const has = (m: ModuleCode) => superAdmin || roles.some((r) => r.module === m);

  const [maps] = await conn.query<RowDataPacket[]>(
    'SELECT module_code, source_table, old_user_id FROM user_id_map WHERE central_user_id = ?',
    [c.id],
  );
  const mapped = (m: string) => maps.find((x) => x.module_code === m);

  // TMS + Finance share one `users` row.
  if (has('tms') || has('finance')) {
    let usersId: number | undefined = (mapped('tms') ?? mapped('finance'))?.old_user_id;
    const role = legacyUsersRole(roles);
    if (!usersId) {
      const [existing] = await conn.query<RowDataPacket[]>('SELECT id FROM users WHERE email = ? LIMIT 1', [c.email]);
      if (existing[0]) {
        usersId = Number(existing[0].id);
      } else {
        const [ins] = await conn.query<ResultSetHeader>(
          'INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)',
          [c.username || c.full_name || c.email.split('@')[0], c.email, c.password_hash, role],
        );
        usersId = ins.insertId;
      }
    }
    await conn.query('UPDATE users SET role = ? WHERE id = ?', [role, usersId]);
    for (const m of ['tms', 'finance'] as const) {
      if (has(m)) {
        await conn.query(
          `INSERT IGNORE INTO user_id_map (module_code, source_table, old_user_id, central_user_id) VALUES (?, 'users', ?, ?)`,
          [m, usersId, c.id],
        );
      }
    }
  }

  if (has('hrms')) {
    let hrmsId: number | undefined = mapped('hrms')?.old_user_id;
    const role = legacyHrmsRole(roles);
    if (hrmsEmployeeId) {
      const [emp] = await conn.query<RowDataPacket[]>('SELECT id FROM hrms_employees WHERE id = ?', [hrmsEmployeeId]);
      if (!emp[0]) throw badRequest('HRMS employee not found');
      const [taken] = await conn.query<RowDataPacket[]>(
        'SELECT id FROM hrms_users WHERE employee_id = ? AND id <> ? LIMIT 1',
        [hrmsEmployeeId, hrmsId ?? 0],
      );
      if (taken[0]) throw conflict('That employee is already linked to another HRMS login');
    }
    if (!hrmsId) {
      const username = c.username || c.email;
      const [existing] = await conn.query<RowDataPacket[]>('SELECT id FROM hrms_users WHERE username = ? LIMIT 1', [username]);
      if (existing[0]) {
        hrmsId = Number(existing[0].id);
      } else {
        const [ins] = await conn.query<ResultSetHeader>(
          `INSERT INTO hrms_users (username, full_name, email, role, password_hash, employee_id)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [username, c.full_name || username, c.email, role, c.password_hash, hrmsEmployeeId ?? null],
        );
        hrmsId = ins.insertId;
      }
      await conn.query(
        `INSERT IGNORE INTO user_id_map (module_code, source_table, old_user_id, central_user_id) VALUES ('hrms', 'hrms_users', ?, ?)`,
        [hrmsId, c.id],
      );
    }
    await conn.query(
      'UPDATE hrms_users SET role = ?, employee_id = COALESCE(?, employee_id) WHERE id = ?',
      [role, hrmsEmployeeId ?? null, hrmsId],
    );
    invalidateHrmsProfile(hrmsId);
  }
}

async function replaceRoles(conn: Conn, userId: number, roles: ModuleRole[]) {
  const ids = await roleIds(conn, roles);
  await conn.query('DELETE FROM user_roles WHERE user_id = ?', [userId]);
  for (const r of roles) {
    await conn.query('INSERT INTO user_roles (user_id, role_id, module) VALUES (?, ?, ?)', [userId, ids.get(r.role), r.module]);
  }
}

async function assertNotLastSuperAdmin(conn: Conn, userId: number, newRoles: ModuleRole[]) {
  if (newRoles.some((r) => r.role === 'Super Admin')) return;
  const [[row]] = await conn.query<RowDataPacket[]>(
    `SELECT
       SUM(ur.user_id = ?) AS mine,
       COUNT(DISTINCT ur.user_id) AS total
     FROM user_roles ur JOIN roles r ON r.id = ur.role_id
     JOIN central_users c ON c.id = ur.user_id AND c.is_active = 1
     WHERE r.name = 'Super Admin' AND ur.module = 'suite'`,
    [userId],
  );
  if (Number(row?.mine) > 0 && Number(row?.total) <= 1) throw conflict('This is the last active Super Admin; grant another Super Admin first');
}

async function lockCentral(conn: Conn, id: number): Promise<CentralRow & { is_active: number; mobile: string | null }> {
  const [rows] = await conn.query<RowDataPacket[]>(
    'SELECT id, email, username, full_name, mobile, password_hash, is_active FROM central_users WHERE id = ? FOR UPDATE',
    [id],
  );
  if (!rows[0]) throw notFound('User not found');
  return rows[0] as CentralRow & { is_active: number; mobile: string | null };
}

// ---------------------------------------------------------------- writes

export interface CreateUserInput {
  email: string;
  username?: string | null;
  fullName: string;
  mobile?: string | null;
  password?: string | null; // omitted -> generated temp password returned once
  roles: ModuleRole[];
  hrmsEmployeeId?: number | null;
}

export async function createUser(input: CreateUserInput, actor: SuiteAccess, ctx: Ctx) {
  assertAssignable(input.roles, actor);
  const email = input.email.trim().toLowerCase();
  const username = input.username?.trim() || null;
  const tempPassword = input.password ? null : issueTempPassword();
  const hash = await hashPassword(input.password || tempPassword!);

  const id = await withTransaction(async (conn) => {
    const [dupe] = await conn.query<RowDataPacket[]>(
      'SELECT email, username FROM central_users WHERE email = ? OR (username IS NOT NULL AND username = ?) LIMIT 1',
      [email, username],
    );
    if (dupe[0]) throw conflict(dupe[0].email === email ? 'A user with this email already exists' : 'This username is taken');

    const [ins] = await conn.query<ResultSetHeader>(
      `INSERT INTO central_users (email, username, full_name, mobile, password_hash, is_active, must_reset_password, password_source)
       VALUES (?, ?, ?, ?, ?, 1, 1, 'suite')`,
      [email, username, input.fullName.trim(), input.mobile?.trim() || null, hash],
    );
    const newId = ins.insertId;
    await replaceRoles(conn, newId, input.roles);
    await ensureLegacyAccounts(
      conn,
      { id: newId, email, username, full_name: input.fullName.trim(), password_hash: hash },
      input.roles,
      input.hrmsEmployeeId,
    );
    const after = await getSuiteUser(newId, conn);
    await writeAudit({ ...ctx, module: 'suite', action: 'create', entity: 'central_users', entityId: newId, after }, conn);
    return newId;
  });

  invalidateAccess(id);
  return { user: await getSuiteUser(id), tempPassword };
}

export interface UpdateUserInput {
  fullName?: string;
  mobile?: string | null;
  username?: string | null;
  isActive?: boolean;
}

export async function updateUser(id: number, patch: UpdateUserInput, actor: SuiteAccess, ctx: Ctx) {
  await withTransaction(async (conn) => {
    const current = await lockCentral(conn, id);
    const before = await getSuiteUser(id, conn);
    if (patch.isActive === false) {
      if (id === actor.id) throw badRequest('You cannot deactivate your own account');
      if (before.roles.some((r) => r.role === 'Super Admin')) await assertNotLastSuperAdmin(conn, id, []);
    }
    if (patch.username !== undefined && patch.username && patch.username !== current.username) {
      const [taken] = await conn.query<RowDataPacket[]>('SELECT id FROM central_users WHERE username = ? AND id <> ?', [patch.username, id]);
      if (taken[0]) throw conflict('This username is taken');
    }
    await conn.query(
      `UPDATE central_users SET
         full_name = COALESCE(?, full_name),
         mobile    = IF(?, ?, mobile),
         username  = IF(?, ?, username),
         is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        patch.fullName?.trim() ?? null,
        patch.mobile !== undefined, patch.mobile?.trim() || null,
        patch.username !== undefined, patch.username?.trim() || null,
        patch.isActive === undefined ? null : patch.isActive ? 1 : 0,
        id,
      ],
    );
    const after = await getSuiteUser(id, conn);
    await writeAudit({ ...ctx, module: 'suite', action: 'update', entity: 'central_users', entityId: id, before, after }, conn);
  });
  invalidateAccess(id);
  return getSuiteUser(id);
}

export async function setUserRoles(id: number, roles: ModuleRole[], hrmsEmployeeId: number | null | undefined, actor: SuiteAccess, ctx: Ctx) {
  assertAssignable(roles, actor);
  await withTransaction(async (conn) => {
    const c = await lockCentral(conn, id);
    const before = await getSuiteUser(id, conn);
    if (before.roles.some((r) => r.role === 'Super Admin') && !actor.superAdmin) throw forbidden('Only a Super Admin can change a Super Admin');
    await assertNotLastSuperAdmin(conn, id, roles);
    await replaceRoles(conn, id, roles);
    await ensureLegacyAccounts(conn, c, roles, hrmsEmployeeId);
    const after = await getSuiteUser(id, conn);
    await writeAudit({ ...ctx, module: 'suite', action: 'role_change', entity: 'central_users', entityId: id, before: before.roles, after: after.roles }, conn);
  });
  invalidateAccess(id);
  return getSuiteUser(id);
}

export async function resetPassword(id: number, actor: SuiteAccess, ctx: Ctx) {
  const tempPassword = issueTempPassword();
  const hash = await hashPassword(tempPassword);
  await withTransaction(async (conn) => {
    const target = await getSuiteUser(id, conn);
    if (target.roles.some((r) => r.role === 'Super Admin') && !actor.superAdmin) throw forbidden('Only a Super Admin can reset a Super Admin');
    await conn.query(
      `UPDATE central_users SET password_hash = ?, must_reset_password = 1, password_source = 'suite_reset' WHERE id = ?`,
      [hash, id],
    );
    await syncLegacyPasswords(conn, id, hash);
    await writeAudit({ ...ctx, module: 'suite', action: 'password_reset', entity: 'central_users', entityId: id }, conn);
  });
  invalidateAccess(id);
  return { tempPassword };
}

/**
 * Admin sets a chosen password for a user (owner request 2026-11-27). Same rules as resetPassword: only a Super Admin
 * may change a Super Admin; the old TMS/HRMS/Finance login rows get the same hash; audited. Passwords are never
 * readable afterwards (bcrypt), so the admin tells the user the value they typed.
 */
export async function setPassword(id: number, password: string, actor: SuiteAccess, ctx: Ctx) {
  const hash = await hashPassword(password);
  await withTransaction(async (conn) => {
    const target = await getSuiteUser(id, conn);
    if (target.roles.some((r) => r.role === 'Super Admin') && !actor.superAdmin) throw forbidden('Only a Super Admin can change a Super Admin password');
    await conn.query(
      `UPDATE central_users SET password_hash = ?, must_reset_password = 0, password_source = 'suite_admin_set' WHERE id = ?`,
      [hash, id],
    );
    await syncLegacyPasswords(conn, id, hash);
    await writeAudit({ ...ctx, module: 'suite', action: 'password_set', entity: 'central_users', entityId: id, details: 'Password set by administrator' }, conn);
  });
  invalidateAccess(id);
  return { changed: true };
}
