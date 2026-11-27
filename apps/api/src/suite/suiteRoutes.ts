import { Router } from 'express';
import type { RowDataPacket } from 'mysql2';
import { z } from 'zod';
import { pool } from '../config/db';
import { ASSIGNABLE_ROLES, MODULES, MODULE_LABELS, PERMISSIONS, roleCode } from '../shared';
import { auditContext } from './audit/auditService';
import { asyncHandler, validate } from './errors';
import { authenticate } from './rbac/authenticate';
import { requirePermission } from './rbac/requirePermission';
import { createUser, getSuiteUser, listUsers, meResponse, resetPassword, setPassword, setUserRoles, updateUser } from './users/userService';
import { passwordPolicy } from './auth/passwords';

const router = Router();
router.use(authenticate);

const moduleEnum = z.enum(MODULES);
const roleSchema = z.object({ module: moduleEnum, role: z.string().min(1).max(50) });
const idParams = z.object({ id: z.coerce.number().int().positive() });
const mobile = z.string().trim().regex(/^[0-9+\- ]{7,20}$/, 'Enter a valid mobile number');

// --------------------------------------------------------------- me
router.get('/me', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await meResponse(req.suiteUser!) });
}));

// --------------------------------------------------------------- users
router.get(
  '/users',
  requirePermission('suite.user.view'),
  validate({
    query: z.object({
      q: z.string().trim().max(100).optional(),
      module: moduleEnum.optional(),
      active: z.enum(['true', 'false']).optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(500).default(50),
    }),
  }),
  asyncHandler(async (req, res) => {
    const result = await listUsers((req as typeof req & { validQuery: Parameters<typeof listUsers>[0] }).validQuery);
    res.json({ success: true, ...result });
  }),
);

router.get('/users/:id', requirePermission('suite.user.view'), validate({ params: idParams }), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getSuiteUser(Number(req.params.id)) });
}));

router.post(
  '/users',
  requirePermission('suite.user.create'),
  validate({
    body: z.object({
      email: z.string().trim().toLowerCase().email().max(255),
      username: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9._@/-]+$/, 'Letters, numbers and . _ @ / - only').nullish(),
      fullName: z.string().trim().min(2).max(255),
      mobile: mobile.nullish(),
      password: z.string().min(10).max(128).regex(/[A-Za-z]/).regex(/[0-9]/).nullish(),
      roles: z.array(roleSchema).max(20).default([]),
      hrmsEmployeeId: z.coerce.number().int().positive().nullish(),
    }),
  }),
  asyncHandler(async (req, res) => {
    res.locals.auditHandled = true;
    const result = await createUser(req.body, req.suiteUser!, auditContext(req));
    res.status(201).json({ success: true, data: result });
  }),
);

router.patch(
  '/users/:id',
  requirePermission('suite.user.edit'),
  validate({
    params: idParams,
    body: z.object({
      fullName: z.string().trim().min(2).max(255).optional(),
      mobile: mobile.nullish(),
      username: z.string().trim().min(3).max(100).regex(/^[A-Za-z0-9._@/-]+$/).nullish(),
      isActive: z.boolean().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    res.locals.auditHandled = true;
    res.json({ success: true, data: await updateUser(Number(req.params.id), req.body, req.suiteUser!, auditContext(req)) });
  }),
);

router.put(
  '/users/:id/roles',
  requirePermission('suite.role.edit'),
  validate({
    params: idParams,
    body: z.object({ roles: z.array(roleSchema).max(20), hrmsEmployeeId: z.coerce.number().int().positive().nullish() }),
  }),
  asyncHandler(async (req, res) => {
    res.locals.auditHandled = true;
    res.json({
      success: true,
      data: await setUserRoles(Number(req.params.id), req.body.roles, req.body.hrmsEmployeeId, req.suiteUser!, auditContext(req)),
    });
  }),
);

router.post('/users/:id/reset-password', requirePermission('suite.user.edit'), validate({ params: idParams }), asyncHandler(async (req, res) => {
  res.locals.auditHandled = true;
  res.json({ success: true, data: await resetPassword(Number(req.params.id), req.suiteUser!, auditContext(req)) });
}));

// Admin sets a chosen password for a user (cannot be read back later; bcrypt).
router.post('/users/:id/set-password', requirePermission('suite.user.edit'), validate({
  params: idParams,
  body: z.object({ password: passwordPolicy }),
}), asyncHandler(async (req, res) => {
  res.locals.auditHandled = true;
  res.json({ success: true, data: await setPassword(Number(req.params.id), req.body.password, req.suiteUser!, auditContext(req)) });
}));
// HRMS employees that have no login yet (for linking when granting HRMS access)
router.get('/hrms-employees', requirePermission('suite.user.create', 'suite.role.edit'), validate({
  query: z.object({ q: z.string().trim().max(100).optional() }),
}), asyncHandler(async (req, res) => {
  const q = (req as typeof req & { validQuery: { q?: string } }).validQuery.q;
  const like = `%${(q ?? '').replace(/[%_\\]/g, '\\$&')}%`;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.id, e.employee_id AS code, TRIM(CONCAT_WS(' ', e.first_name, NULLIF(e.middle_name, ''), e.last_name)) AS name,
            COALESCE(NULLIF(e.email, ''), e.work_email) AS email,
            (SELECT h.id FROM hrms_users h WHERE h.employee_id = e.id LIMIT 1) AS hrms_user_id
       FROM hrms_employees e
      WHERE (? = '' OR e.first_name LIKE ? OR e.last_name LIKE ? OR e.employee_id LIKE ? OR e.email LIKE ?)
      ORDER BY e.first_name, e.last_name
      LIMIT 50`,
    [q ?? '', like, like, like, like],
  );
  res.json({ success: true, data: rows.map((r) => ({ id: r.id, code: r.code, name: r.name, email: r.email, hasLogin: !!r.hrms_user_id })) });
}));

// --------------------------------------------------------------- roles & permissions (read)
router.get('/roles', requirePermission('suite.role.view', 'suite.user.view'), asyncHandler(async (_req, res) => {
  const [roles] = await pool.query<RowDataPacket[]>('SELECT id, name FROM roles ORDER BY name');
  res.json({
    success: true,
    data: {
      modules: MODULES.map((m) => ({ code: m, label: MODULE_LABELS[m] })),
      roles: roles.map((r) => ({ id: r.id, name: r.name })),
      assignable: Object.fromEntries(
        Object.entries(ASSIGNABLE_ROLES).map(([m, list]) => [m, list.map((name) => ({ name, code: roleCode(m, name) }))]),
      ),
    },
  });
}));

router.get('/permissions', requirePermission('suite.role.view'), asyncHandler(async (_req, res) => {
  const [grants] = await pool.query<RowDataPacket[]>(
    `SELECT r.name AS role, rp.module, p.code
       FROM role_permissions rp JOIN roles r ON r.id = rp.role_id JOIN permissions p ON p.id = rp.permission_id
      ORDER BY rp.module, r.name, p.code`,
  );
  res.json({ success: true, data: { catalogue: PERMISSIONS, grants } });
}));

// --------------------------------------------------------------- audit (read)
router.get(
  '/audit',
  requirePermission('suite.audit.view'),
  validate({
    query: z.object({
      module: z.string().max(20).optional(),
      action: z.string().max(100).optional(),
      entity: z.string().max(100).optional(),
      actorId: z.coerce.number().int().positive().optional(),
      from: z.string().date().optional(),
      to: z.string().date().optional(),
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(200).default(50),
    }),
  }),
  asyncHandler(async (req, res) => {
    const q = (req as typeof req & { validQuery: Record<string, string | number | undefined> }).validQuery;
    const where: string[] = [];
    const params: unknown[] = [];
    if (q.module) { where.push('a.module = ?'); params.push(q.module); }
    if (q.action) { where.push('a.action = ?'); params.push(q.action); }
    if (q.entity) { where.push('a.entity = ?'); params.push(q.entity); }
    if (q.actorId) { where.push('a.actor_id = ?'); params.push(q.actorId); }
    if (q.from) { where.push('a.created_at >= ?'); params.push(q.from); }
    if (q.to) { where.push('a.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(q.to); }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const page = Number(q.page);
    const pageSize = Number(q.pageSize);
    const [[{ total }]] = await pool.query<RowDataPacket[]>(`SELECT COUNT(*) AS total FROM audit_logs a ${w}`, params);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT a.id, a.created_at, a.actor_id, COALESCE(c.full_name, c.email) AS actor_name, a.actor_role, a.module,
              a.action, a.entity, a.entity_id, a.before_json, a.after_json, a.details, a.ip
         FROM audit_logs a LEFT JOIN central_users c ON c.id = a.actor_id
         ${w} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize],
    );
    res.json({ success: true, data: rows, meta: { page, pageSize, total: Number(total) } });
  }),
);

export default router;
