import type { RouteRule } from '../../../apps/api/src/suite/rbac/permissionMap';

/**
 * Route -> permission map for every TMS route (paths relative to /api/tms). First match wins.
 * A test (apps/api/test/tmsPermissionMap.test.ts) parses every TMS route file and fails if a route is unmapped.
 *
 * In the old app NO TMS route had auth (roles were only checked in the browser). This map is now the only gate.
 * Default per resource: GET -> view, POST -> create, PUT/PATCH -> edit, DELETE -> delete (or edit when the
 * resource has no delete action). Specific rules are listed BEFORE the generic ones.
 */
type M = RouteRule['method'];
const rule = (method: M, path: string, permission: string | string[]): RouteRule => ({ method, path, permission });

/** Standard CRUD for a mount. `del` = permission for DELETE (defaults to <res>.delete). */
function crud(base: string, res: string, opts: { create?: string; edit?: string; del?: string } = {}): RouteRule[] {
  const p = (a: string) => `tms.${res}.${a}`;
  const create = opts.create ?? p('create');
  const edit = opts.edit ?? p('edit');
  const del = opts.del ?? p('delete');
  return [
    rule('GET', base, p('view')),
    rule('GET', `${base}/*`, p('view')),
    rule('POST', base, create),
    rule('POST', `${base}/*`, create),
    rule('PUT', `${base}/*`, edit),
    rule('PATCH', `${base}/*`, edit),
    rule('DELETE', `${base}/*`, del),
  ];
}

/** Form lookups (pincode, IFSC) used on customer / vendor / driver / employee screens: any of those views. */
const LOOKUP = ['tms.customer.view', 'tms.vendor.view', 'tms.driver.view', 'tms.vehicle.view', 'tms.project.view'];

export const TMS_PERMISSION_MAP: RouteRule[] = [
  // ---------------- dashboard / reports / notifications ----------------
  rule('GET', '/dashboard', 'tms.report.view'),
  rule('GET', '/reports/*', 'tms.report.view'),
  rule('GET', '/notifications/*', 'tms.notification.view'),
  // Settings + test-send: admin-level (no dedicated code in the catalogue; tms.data.import = Admin / senior roles).
  rule('PUT', '/notifications/settings', 'tms.data.import'),
  rule('POST', '/notifications/test', 'tms.data.import'),

  // ---------------- masters ----------------
  rule('DELETE', '/customers/:id/files/:fieldName', 'tms.customer.edit'),
  ...crud('/customers', 'customer'),
  rule('DELETE', '/vendors/:id/files/:fieldName', 'tms.vendor.edit'),
  ...crud('/vendors', 'vendor'),
  rule('POST', '/vehicles/:id/assign-project', 'tms.vehicle.edit'),
  rule('DELETE', '/vehicles/:id/files/:fieldName', 'tms.vehicle.edit'),
  ...crud('/vehicles', 'vehicle'),
  rule('POST', '/drivers/upload-photo', ['tms.driver.create', 'tms.driver.edit']),
  rule('DELETE', '/drivers/:id/files/:fieldName', 'tms.driver.edit'),
  ...crud('/drivers', 'driver'),
  // preview-code / check-status are read-style POSTs used by the project form
  rule('POST', '/projects/preview-code', ['tms.project.create', 'tms.project.edit']),
  rule('POST', '/projects/check-status', ['tms.project.create', 'tms.project.edit']),
  ...crud('/projects', 'project'),
  ...crud('/locations', 'location', { create: 'tms.location.edit', del: 'tms.location.edit' }),
  rule('GET', '/employees', 'tms.employee.view'),

  // commercials belong to the customer / vendor master
  ...crud('/customer-commercials', 'customer', { create: 'tms.customer.edit' }),
  ...crud('/vendor-commercials', 'vendor', { create: 'tms.vendor.edit' }),

  // vehicle <-> project / vendor / driver assignment screens
  ...crud('/vehicle-project-linking', 'project', { create: 'tms.project.edit', del: 'tms.project.edit' }),
  ...crud('/vehicle-relationships', 'project', { create: 'tms.project.edit', del: 'tms.project.edit' }),

  // ---------------- trips ----------------
  rule('GET', '/daily-vehicle-transactions/export/*', 'tms.data.export'),
  rule('DELETE', '/daily-vehicle-transactions/:id/files/:fieldName', 'tms.trip.edit'),
  ...crud('/daily-vehicle-transactions', 'trip'),
  ...crud('/transactions', 'trip'),
  ...crud('/fixed-transactions', 'trip'),
  ...crud('/adhoc-transactions', 'trip'),

  // ---------------- billing / payments / rates ----------------
  ...crud('/billing', 'billing', { del: 'tms.billing.edit' }),
  ...crud('/payments', 'payment', { del: 'tms.payment.edit' }),
  ...crud('/rates', 'rate', { create: 'tms.rate.edit', del: 'tms.rate.edit' }),

  // ---------------- data in / out, files ----------------
  rule('GET', '/export', 'tms.data.export'),
  rule('GET', '/export/*', 'tms.data.export'),
  rule('GET', '/import/:entityType/:entityId/files', LOOKUP),
  rule('POST', '/import/*', 'tms.data.import'),
  rule('DELETE', '/import/*', 'tms.data.import'),
  rule('POST', '/sas-upload/generate', 'tms.file.upload'),

  // ---------------- lookups ----------------
  rule('GET', '/pincode/*', LOOKUP),
  rule('GET', '/ifsc/*', LOOKUP),
  rule('POST', '/ifsc/*', LOOKUP),
];
