import type { RouteRule } from '../../../apps/api/src/suite/rbac/permissionMap';

/**
 * Route -> permission map for every HRMS route (paths relative to /api/hrms). First match wins.
 * This is the suite's gate; the legacy authorizeRoles(...) checks inside the HRMS routers still run after it.
 * A test (apps/api/test/hrmsPermissionMap.test.ts) parses every HRMS route file and fails if a route is unmapped.
 *
 * Self-service routes accept the admin permission OR hrms.self.* (Employee / Manager hold self.*).
 */
const SELF_V = 'hrms.self.view';
const SELF_E = 'hrms.self.edit';

const any = (...codes: string[]) => codes;

export const HRMS_PERMISSION_MAP: RouteRule[] = [
  // ---------------- session ----------------
  { method: 'GET', path: '/auth/me', permission: SELF_V },

  // ---------------- dashboard ----------------
  { method: 'GET', path: '/dashboard/*', permission: 'hrms.dashboard.view' },

  // ---------------- master data (dropdowns everywhere -> readable by self-service) ----------------
  { method: 'GET', path: '/master-data/*', permission: any('hrms.masterdata.view', SELF_V) },
  { method: 'POST', path: '/master-data/*', permission: 'hrms.masterdata.edit' },
  { method: 'PUT', path: '/master-data/*', permission: 'hrms.masterdata.edit' },
  { method: 'DELETE', path: '/master-data/*', permission: 'hrms.masterdata.edit' },

  // ---------------- employees ----------------
  { method: 'GET', path: '/employees/:id/documents', permission: any('hrms.employee.view', SELF_V) },
  { method: 'GET', path: '/employees', permission: 'hrms.employee.view' },
  { method: 'GET', path: '/employees/search', permission: 'hrms.employee.view' },
  { method: 'GET', path: '/employees/test', permission: 'hrms.employee.view' },
  { method: 'GET', path: '/employees/:id', permission: any('hrms.employee.view', SELF_V) },
  { method: 'POST', path: '/employees/documents/upload', permission: any('hrms.employee.edit', SELF_E) },
  { method: 'DELETE', path: '/employees/documents/:documentId', permission: 'hrms.employee.edit' },
  { method: 'POST', path: '/employees', permission: 'hrms.employee.create' },
  { method: 'POST', path: '/employees/create', permission: 'hrms.employee.create' },
  { method: 'PUT', path: '/employees/:id', permission: any('hrms.employee.edit', SELF_E) },
  { method: 'PUT', path: '/employees/:id/update', permission: any('hrms.employee.edit', SELF_E) },
  { method: 'DELETE', path: '/employees/:id', permission: 'hrms.employee.delete' },

  // ---------------- assets ----------------
  { method: 'GET', path: '/assets/employee/:employeeId', permission: any('hrms.asset.view', SELF_V) },
  { method: 'GET', path: '/assets/*', permission: 'hrms.asset.view' },
  { method: 'GET', path: '/assets', permission: 'hrms.asset.view' },
  { method: 'POST', path: '/assets', permission: 'hrms.asset.create' },
  { method: 'DELETE', path: '/assets/:id', permission: 'hrms.asset.delete' },
  { method: 'POST', path: '/assets/*', permission: 'hrms.asset.edit' },
  { method: 'PUT', path: '/assets/*', permission: 'hrms.asset.edit' },
  { method: 'DELETE', path: '/assets/*', permission: 'hrms.asset.edit' },

  // ---------------- attendance (self-service first) ----------------
  ...['mark', 'auto-login', 'gps-mark', 'auto-clock-in', 'auto-clock-out', 'manual', 'manual-punch', 'regularization/request', 'regularize'].map(
    (p): RouteRule => ({ method: 'POST', path: `/attendance/${p}`, permission: any('hrms.attendance.edit', SELF_E) }),
  ),
  ...['my-records', 'history', 'regularization/my-status'].map(
    (p): RouteRule => ({ method: 'GET', path: `/attendance/${p}`, permission: any('hrms.attendance.view', SELF_V) }),
  ),
  { method: 'POST', path: '/attendance/manual/approve', permission: 'hrms.attendance.approve' },
  { method: 'POST', path: '/attendance/regularization/approve', permission: 'hrms.attendance.approve' },
  { method: 'GET', path: '/attendance/*', permission: 'hrms.attendance.view' },
  { method: 'GET', path: '/attendance', permission: 'hrms.attendance.view' },
  { method: 'POST', path: '/attendance', permission: 'hrms.attendance.edit' },
  { method: 'PUT', path: '/attendance/:id', permission: 'hrms.attendance.edit' },
  { method: 'DELETE', path: '/attendance/:id', permission: 'hrms.attendance.edit' },
  { method: 'GET', path: '/admin/attendance/*', permission: 'hrms.attendance.view' },
  { method: 'PUT', path: '/admin/attendance/update', permission: 'hrms.attendance.edit' },
  { method: 'POST', path: '/admin/attendance/approve', permission: 'hrms.attendance.approve' },

  // ---------------- leave ----------------
  { method: 'GET', path: '/leave/*', permission: 'hrms.leave.view' },
  { method: 'GET', path: '/leave', permission: 'hrms.leave.view' },
  { method: 'POST', path: '/leave/types', permission: 'hrms.masterdata.edit' },
  { method: 'PUT', path: '/leave/types/:id', permission: 'hrms.masterdata.edit' },
  { method: 'DELETE', path: '/leave/types/:id', permission: 'hrms.masterdata.edit' },
  { method: 'POST', path: '/leave', permission: 'hrms.leave.create' },
  { method: 'PUT', path: '/leave/:id/status', permission: 'hrms.leave.approve' },

  // ---------------- expenses ----------------
  { method: 'GET', path: '/expenses/*', permission: 'hrms.expense.view' },
  { method: 'GET', path: '/expenses', permission: 'hrms.expense.view' },
  { method: 'POST', path: '/expenses/categories', permission: 'hrms.masterdata.edit' },
  { method: 'POST', path: '/expenses', permission: 'hrms.expense.create' },
  { method: 'PUT', path: '/expenses/:id/status', permission: 'hrms.expense.approve' },

  // ---------------- payroll ----------------
  { method: 'GET', path: '/payroll/employee/:employeeId', permission: any('hrms.payroll.view', SELF_V) },
  { method: 'GET', path: '/payroll/:id/pdf', permission: any('hrms.payroll.view', SELF_V) },
  { method: 'POST', path: '/payroll/payment-sheets/:id/approve', permission: 'hrms.payroll.approve' },
  { method: 'POST', path: '/payroll/payment-sheets/:id/reject', permission: 'hrms.payroll.approve' },
  { method: 'GET', path: '/payroll/components', permission: 'hrms.payroll.view' },
  { method: 'GET', path: '/payroll/employee-salary/:employeeId', permission: 'hrms.payroll.view' },
  { method: 'GET', path: '/payroll/payment-sheets', permission: 'hrms.payroll.view' },
  { method: 'GET', path: '/payroll/payment-sheets/:id', permission: 'hrms.payroll.view' },
  { method: 'GET', path: '/payroll/:id', permission: any('hrms.payroll.view', SELF_V) },
  { method: 'GET', path: '/payroll', permission: 'hrms.payroll.view' },
  { method: 'POST', path: '/payroll/*', permission: 'hrms.payroll.run' },
  { method: 'POST', path: '/payroll', permission: 'hrms.payroll.run' },
  { method: 'PUT', path: '/payroll/*', permission: 'hrms.payroll.run' },
  { method: 'DELETE', path: '/payroll/*', permission: 'hrms.payroll.run' },

  // ---------------- performance & KRA ----------------
  { method: 'GET', path: '/kra/my-kra', permission: any('hrms.performance.view', SELF_V) },
  { method: 'POST', path: '/kra/my-kra/save', permission: any('hrms.performance.edit', SELF_E) },
  { method: 'GET', path: '/kra/*', permission: 'hrms.performance.view' },
  { method: 'POST', path: '/kra/*', permission: 'hrms.performance.edit' },
  { method: 'PUT', path: '/kra/*', permission: 'hrms.performance.edit' },
  { method: 'DELETE', path: '/kra/*', permission: 'hrms.performance.edit' },
  { method: 'GET', path: '/performance/*', permission: 'hrms.performance.view' },
  { method: 'POST', path: '/performance/*', permission: 'hrms.performance.edit' },
  { method: 'PUT', path: '/performance/*', permission: 'hrms.performance.edit' },
  { method: 'DELETE', path: '/performance/*', permission: 'hrms.performance.edit' },

  // ---------------- tasks ----------------
  { method: 'GET', path: '/tasks/*', permission: 'hrms.task.view' },
  { method: 'POST', path: '/tasks', permission: 'hrms.task.create' },
  { method: 'PUT', path: '/tasks/:id/status', permission: any('hrms.task.edit', SELF_E) },
  { method: 'POST', path: '/tasks/:id/comment', permission: any('hrms.task.edit', SELF_E) },
  { method: 'POST', path: '/tasks/:id/upload', permission: any('hrms.task.edit', SELF_E) },
  { method: 'PUT', path: '/tasks/*', permission: 'hrms.task.edit' },

  // ---------------- communication (bell = self-service) ----------------
  { method: 'GET', path: '/communication/bell-notifications', permission: SELF_V },
  { method: 'PATCH', path: '/communication/bell-notifications/*', permission: SELF_E },
  { method: 'GET', path: '/communication/*', permission: 'hrms.communication.view' },
  { method: 'POST', path: '/communication/*', permission: 'hrms.communication.edit' },
  { method: 'PUT', path: '/communication/*', permission: 'hrms.communication.edit' },
  { method: 'PATCH', path: '/communication/*', permission: 'hrms.communication.edit' },
  { method: 'DELETE', path: '/communication/*', permission: 'hrms.communication.edit' },

  // ---------------- documents, letters, PDFs, cards ----------------
  { method: 'GET', path: '/offer-letters/my-letters/:employeeId', permission: any('hrms.recruitment.view', SELF_V) },
  { method: 'GET', path: '/appointment-letters/my-letters/:employeeId', permission: any('hrms.recruitment.view', SELF_V) },
  { method: 'POST', path: '/appointment-letters/:id/upload-signed', permission: any('hrms.recruitment.edit', SELF_E) },
  { method: 'GET', path: '/offer-letters/*', permission: 'hrms.recruitment.view' },
  { method: 'GET', path: '/appointment-letters/*', permission: 'hrms.recruitment.view' },
  { method: 'POST', path: '/offer-letters/*', permission: 'hrms.recruitment.create' },
  { method: 'POST', path: '/appointment-letters/*', permission: 'hrms.recruitment.create' },
  { method: 'PUT', path: '/offer-letters/*', permission: 'hrms.recruitment.edit' },
  { method: 'PUT', path: '/appointment-letters/*', permission: 'hrms.recruitment.edit' },
  { method: 'DELETE', path: '/offer-letters/:id', permission: 'hrms.recruitment.edit' },
  { method: 'DELETE', path: '/appointment-letters/:id', permission: 'hrms.recruitment.edit' },
  { method: 'GET', path: '/documents/*', permission: 'hrms.document.view' },
  { method: 'POST', path: '/documents/*', permission: 'hrms.document.create' },
  { method: 'PUT', path: '/documents/*', permission: 'hrms.document.create' },
  { method: 'DELETE', path: '/documents/*', permission: 'hrms.document.create' },
  { method: 'GET', path: '/pdf/*', permission: any('hrms.document.view', 'hrms.performance.view', 'hrms.asset.view') },
  { method: 'POST', path: '/pdf/*', permission: any('hrms.document.create', 'hrms.performance.edit', 'hrms.asset.edit') },
  { method: 'GET', path: '/csv-export/*', permission: 'hrms.data.export' },
  { method: 'GET', path: '/cards/*', permission: 'hrms.document.view' },
  { method: 'POST', path: '/cards/*', permission: 'hrms.document.create' },
  { method: 'PUT', path: '/cards/*', permission: 'hrms.document.create' },
  { method: 'DELETE', path: '/cards/*', permission: 'hrms.document.create' },

  // ---------------- recruitment ----------------
  { method: 'GET', path: '/recruitment/*', permission: 'hrms.recruitment.view' },
  { method: 'POST', path: '/recruitment/*', permission: 'hrms.recruitment.create' },
  { method: 'PUT', path: '/recruitment/*', permission: 'hrms.recruitment.edit' },
  { method: 'DELETE', path: '/recruitment/*', permission: 'hrms.recruitment.edit' },

  // ---------------- benefits & policies ----------------
  { method: 'GET', path: '/benefits/*', permission: 'hrms.benefit.view' },
  { method: 'POST', path: '/benefits/*', permission: 'hrms.benefit.edit' },
  { method: 'PUT', path: '/benefits/*', permission: 'hrms.benefit.edit' },
  { method: 'DELETE', path: '/benefits/*', permission: 'hrms.benefit.edit' },
  { method: 'GET', path: '/policies/*', permission: any('hrms.benefit.view', SELF_V) },
  { method: 'GET', path: '/policies', permission: any('hrms.benefit.view', SELF_V) },
  { method: 'POST', path: '/policies', permission: 'hrms.benefit.edit' },
  { method: 'PUT', path: '/policies/:id', permission: 'hrms.benefit.edit' },
  { method: 'DELETE', path: '/policies/:id', permission: 'hrms.benefit.edit' },

  // ---------------- training, promotions, awards, compliance ----------------
  { method: 'GET', path: '/training/*', permission: 'hrms.training.view' },
  { method: 'GET', path: '/training', permission: 'hrms.training.view' },
  { method: 'POST', path: '/training/*', permission: 'hrms.training.edit' },
  { method: 'POST', path: '/training', permission: 'hrms.training.edit' },
  { method: 'PUT', path: '/training/*', permission: 'hrms.training.edit' },
  { method: 'DELETE', path: '/training/*', permission: 'hrms.training.edit' },
  { method: 'GET', path: '/promotions/*', permission: 'hrms.promotion.view' },
  { method: 'GET', path: '/promotions', permission: 'hrms.promotion.view' },
  { method: 'POST', path: '/promotions', permission: 'hrms.promotion.edit' },
  { method: 'PUT', path: '/promotions/:id', permission: 'hrms.promotion.edit' },
  { method: 'DELETE', path: '/promotions/:id', permission: 'hrms.promotion.edit' },
  { method: 'GET', path: '/awards/*', permission: 'hrms.promotion.view' },
  { method: 'GET', path: '/awards', permission: 'hrms.promotion.view' },
  { method: 'POST', path: '/awards/*', permission: 'hrms.promotion.edit' },
  { method: 'POST', path: '/awards', permission: 'hrms.promotion.edit' },
  { method: 'PUT', path: '/awards/*', permission: 'hrms.promotion.edit' },
  { method: 'DELETE', path: '/awards/*', permission: 'hrms.promotion.edit' },
  { method: 'GET', path: '/compliance/*', permission: 'hrms.compliance.view' },
  { method: 'POST', path: '/compliance/*', permission: 'hrms.compliance.edit' },
  { method: 'PUT', path: '/compliance/*', permission: 'hrms.compliance.edit' },
  { method: 'DELETE', path: '/compliance/*', permission: 'hrms.compliance.edit' },
];
