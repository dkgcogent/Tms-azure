import type { RequestHandler } from 'express';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../../config/db';
import type { AppModuleCode } from '../../shared';
import { AppError, unauthorized } from '../errors';
import type { SuiteAccess } from '../types';

/**
 * Builds the req.user shape each legacy module already expects, so old controllers do not change.
 * Legacy ids come from user_id_map, so old foreign keys (employee_imprests.user_id, hrms_tasks.assigned_to, ...)
 * keep receiving the ids they always did.
 *
 *   TMS      { userId, email, role }                                       role: admin | vendor | customer
 *   Finance  { id, email, role }                                           role: admin | employee
 *   HRMS     { id, username, role, departmentId, employeeId }              role: admin | hr | manager | employee
 */

export interface TmsLegacyUser { userId: number; email: string; role: string }
export interface FinanceLegacyUser { id: number; email: string; role: 'admin' | 'employee' }
export interface HrmsLegacyUser {
  id: number;
  username: string;
  role: 'admin' | 'hr' | 'manager' | 'employee';
  departmentId: number | null;
  employeeId: number | null;
}

const rolesIn = (a: SuiteAccess, module: AppModuleCode) => a.roles.filter((r) => r.module === module).map((r) => r.role);

export function tmsRole(a: SuiteAccess): string {
  const r = rolesIn(a, 'tms');
  if (a.superAdmin) return 'admin';
  if (r.length && r.every((x) => x === 'Vendor')) return 'vendor';
  if (r.length && r.every((x) => x === 'Customer')) return 'customer';
  return 'admin'; // legacy TMS treats every other value like admin (redirectByRole default)
}

export function financeRole(a: SuiteAccess): 'admin' | 'employee' {
  if (a.superAdmin) return 'admin';
  const r = rolesIn(a, 'finance');
  return r.length > 0 && r.every((x) => x === 'Employee') ? 'employee' : 'admin';
}

export function hrmsRole(a: SuiteAccess): HrmsLegacyUser['role'] {
  if (a.superAdmin) return 'admin';
  const r = rolesIn(a, 'hrms');
  if (r.includes('Admin')) return 'admin';
  // CEO / Viewer get 'hr' so legacy authorizeRoles('admin','hr') lets them READ; writes are still
  // blocked earlier by guardModule because those roles only hold *.view permissions.
  if (r.includes('HR') || r.includes('CEO') || r.includes('Viewer')) return 'hr';
  if (r.includes('Manager')) return 'manager';
  return 'employee';
}

/** hrms_users profile cache (same short TTL idea as permissions). */
const hrmsProfiles = new Map<number, { at: number; row: { username: string; department_id: number | null; employee_id: number | null } }>();

async function hrmsProfile(hrmsUserId: number) {
  const hit = hrmsProfiles.get(hrmsUserId);
  if (hit && Date.now() - hit.at < 60_000) return hit.row;
  const [rows] = await pool.query<RowDataPacket[]>(
    'SELECT username, department_id, employee_id FROM hrms_users WHERE id = ? LIMIT 1',
    [hrmsUserId],
  );
  if (!rows[0]) return null;
  const row = { username: rows[0].username as string, department_id: rows[0].department_id ?? null, employee_id: rows[0].employee_id ?? null };
  hrmsProfiles.set(hrmsUserId, { at: Date.now(), row });
  return row;
}

export function invalidateHrmsProfile(hrmsUserId?: number) {
  if (hrmsUserId === undefined) hrmsProfiles.clear();
  else hrmsProfiles.delete(hrmsUserId);
}

const missing = (module: string) =>
  new AppError(403, 'LEGACY_ACCOUNT_MISSING', `Your ${module.toUpperCase()} account is not set up yet. Ask an administrator to grant ${module.toUpperCase()} access again.`);

export async function buildLegacyUser(module: AppModuleCode, a: SuiteAccess) {
  switch (module) {
    case 'tms': {
      const id = a.legacy.tms?.users;
      if (!id) throw missing('tms');
      return { userId: id, email: a.email, role: tmsRole(a) } satisfies TmsLegacyUser;
    }
    case 'finance': {
      const id = a.legacy.finance?.users;
      if (!id) throw missing('finance');
      return { id, email: a.email, role: financeRole(a) } satisfies FinanceLegacyUser;
    }
    case 'hrms': {
      const id = a.legacy.hrms?.hrms_users;
      if (!id) throw missing('hrms');
      const p = await hrmsProfile(id);
      if (!p) throw missing('hrms');
      return {
        id,
        username: p.username,
        role: hrmsRole(a),
        departmentId: p.department_id === null ? null : Number(p.department_id),
        employeeId: p.employee_id === null ? null : Number(p.employee_id),
      } satisfies HrmsLegacyUser;
    }
  }
}

/** Mount-level middleware: sets req.user to the legacy shape for the module. */
export function attachModuleUser(module: AppModuleCode): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.suiteUser) throw unauthorized();
      req.suiteModule = module;
      (req as unknown as { user: unknown }).user = await buildLegacyUser(module, req.suiteUser);
      next();
    } catch (e) {
      next(e);
    }
  };
}
