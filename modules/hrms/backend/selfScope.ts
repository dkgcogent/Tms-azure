// SUITE CHANGE: HRMS data isolation (owner decision 2026-11-27: "one user's data must not be shown to another").
//
// The old HRMS self-service routes trusted the id in the request: an Employee could open /employees/<other id>,
// /payroll/employee/<other id>, another person's payslip PDF, or submit leave / attendance / KRA with someone
// else's employeeId in the body. This guard runs in front of the unchanged HRMS routers and enforces:
//   - admin, hr (HR / CEO / Viewer)  -> no restriction (as before)
//   - manager                        -> own records + employees in the same department
//   - employee                       -> own records only
// Every employee id found in the path, the query string or the body must be in the allowed set; ids of payslips,
// tasks and appointment letters are looked up to find their owner. Anything not allowed -> 403 (legacy body).
import type { Request, RequestHandler } from 'express';
import type { RowDataPacket } from 'mysql2';
import { pool } from '../../../apps/api/src/config/db';

interface HrmsUser {
  id: number;
  role: 'admin' | 'hr' | 'manager' | 'employee';
  employeeId: number | null;
  departmentId: number | null;
}

/** Paths whose :param is an hrms_employees.id */
const EMPLOYEE_PARAM: RegExp[] = [
  /^\/employees\/(\d+)(?:\/(?:documents|update))?\/?$/,
  /^\/assets\/employee\/(\d+)\/?$/,
  /^\/payroll\/employee\/(\d+)\/?$/,
  /^\/offer-letters\/my-letters\/(\d+)\/?$/,
  /^\/appointment-letters\/my-letters\/(\d+)\/?$/,
];
/** Paths whose :id is a record owned by an employee (table.employee_id) */
const OWNED_BY_EMPLOYEE: Array<{ re: RegExp; table: string }> = [
  { re: /^\/payroll\/(\d+)(?:\/pdf)?\/?$/, table: 'hrms_payslips' },
  { re: /^\/appointment-letters\/(\d+)\/upload-signed\/?$/, table: 'hrms_appointment_letters' },
];
/** Tasks belong to hrms_users (assigned_to / created_by) */
const TASK = /^\/tasks\/(\d+)\/(?:status|comment|upload)\/?$/;

const BODY_KEYS = ['employeeId', 'employee_id', 'empId'];

const forbidden = (res: Parameters<RequestHandler>[1]) =>
  res.status(403).json({ success: false, message: 'Forbidden: you can only access your own records' });

/** Employee ids this user may see (cached briefly per request burst). */
const teamCache = new Map<number, { at: number; ids: number[]; userIds: number[] }>();
async function allowedFor(u: HrmsUser): Promise<{ ids: Set<number>; userIds: Set<number> }> {
  const own = u.employeeId;
  if (u.role !== 'manager' || u.departmentId == null) {
    const [rows] = own == null ? [[]] : await pool.query<RowDataPacket[]>('SELECT id FROM hrms_users WHERE employee_id = ?', [own]);
    return { ids: new Set(own == null ? [] : [own]), userIds: new Set([u.id, ...(rows as RowDataPacket[]).map((r) => Number(r.id))]) };
  }
  const hit = teamCache.get(u.id);
  if (hit && Date.now() - hit.at < 60_000) return { ids: new Set(hit.ids), userIds: new Set(hit.userIds) };
  const [emps] = await pool.query<RowDataPacket[]>('SELECT id FROM hrms_employees WHERE department_id = ?', [u.departmentId]);
  const ids = [...new Set([...(own == null ? [] : [own]), ...emps.map((r) => Number(r.id))])];
  const [users] = ids.length
    ? await pool.query<RowDataPacket[]>('SELECT id FROM hrms_users WHERE employee_id IN (?)', [ids])
    : [[] as RowDataPacket[]];
  const userIds = [...new Set([u.id, ...users.map((r) => Number(r.id))])];
  teamCache.set(u.id, { at: Date.now(), ids, userIds });
  return { ids: new Set(ids), userIds: new Set(userIds) };
}

function idsInRequest(req: Request): number[] {
  const out: number[] = [];
  const add = (v: unknown) => {
    if (v === undefined || v === null || v === '') return;
    const n = Number(v);
    out.push(Number.isFinite(n) ? n : NaN); // non-numeric id -> NaN -> never allowed
  };
  for (const k of BODY_KEYS) {
    add((req.query as Record<string, unknown>)[k]);
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) add((req.body as Record<string, unknown>)[k]);
  }
  return out;
}

export const hrmsSelfScope: RequestHandler = async (req, res, next) => {
  try {
    const u = (req as unknown as { user?: HrmsUser }).user;
    if (!u || u.role === 'admin' || u.role === 'hr') return next();

    const { ids, userIds } = await allowedFor(u);
    const path = req.path;

    for (const re of EMPLOYEE_PARAM) {
      const m = re.exec(path);
      if (m && !ids.has(Number(m[1]))) return forbidden(res);
    }
    for (const { re, table } of OWNED_BY_EMPLOYEE) {
      const m = re.exec(path);
      if (m) {
        const [rows] = await pool.query<RowDataPacket[]>(`SELECT employee_id FROM ${table} WHERE id = ? LIMIT 1`, [Number(m[1])]);
        if (rows[0] && !ids.has(Number(rows[0].employee_id))) return forbidden(res);
      }
    }
    const t = TASK.exec(path);
    if (t) {
      const [rows] = await pool.query<RowDataPacket[]>('SELECT assigned_to, created_by FROM hrms_tasks WHERE id = ? LIMIT 1', [Number(t[1])]);
      if (rows[0] && !userIds.has(Number(rows[0].assigned_to)) && !userIds.has(Number(rows[0].created_by))) return forbidden(res);
    }
    for (const id of idsInRequest(req)) {
      if (!ids.has(id)) return forbidden(res);
    }
    next();
  } catch (e) {
    next(e);
  }
};
