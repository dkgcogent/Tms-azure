import type { RouteRule } from '../../../apps/api/src/suite/rbac/permissionMap';

/**
 * Route -> permission map for every Finance route (paths relative to /api/finance). First match wins.
 * A test (apps/api/test/financePermissionMap.test.ts) parses every Finance route file and fails if a route is unmapped.
 *
 * Note: in the old app budget, actuals, invoicing and vendors had NO auth at all. Now they need a suite login
 * with Finance access plus the permission below. Imprests and salaries were already behind a login.
 */
const bankSheet = (base: string): RouteRule[] => [
  { method: 'GET', path: `${base}/bank-payment-sheets`, permission: 'finance.bank_sheet.view' },
  { method: 'GET', path: `${base}/bank-payment-sheets/:batchId`, permission: 'finance.bank_sheet.view' },
  { method: 'POST', path: `${base}/bank-payment-sheets`, permission: 'finance.bank_sheet.create' },
];

export const FINANCE_PERMISSION_MAP: RouteRule[] = [
  // ---------------- budget ----------------
  { method: 'GET', path: '/budget/*', permission: 'finance.budget.view' },
  { method: 'POST', path: '/budget/*', permission: 'finance.budget.edit' },

  // ---------------- actuals ----------------
  { method: 'GET', path: '/actuals/*', permission: 'finance.actual.view' },
  { method: 'POST', path: '/actuals/*', permission: 'finance.actual.edit' },

  // ---------------- customer invoicing ----------------
  { method: 'GET', path: '/invoicing', permission: 'finance.invoice.view' },
  { method: 'POST', path: '/invoicing', permission: 'finance.invoice.create' },
  { method: 'POST', path: '/invoicing/cndn/save', permission: 'finance.invoice.create' },
  { method: 'GET', path: '/invoicing/cndn/list', permission: 'finance.invoice.view' },
  { method: 'GET', path: '/invoicing/global-master', permission: 'finance.invoice.view' },
  { method: 'POST', path: '/invoicing/global-master/save', permission: 'finance.invoice.edit' },
  { method: 'GET', path: '/invoicing/customers', permission: 'finance.invoice.view' },
  { method: 'GET', path: '/invoicing/projects', permission: 'finance.invoice.view' },
  { method: 'GET', path: '/invoicing/locations', permission: 'finance.invoice.view' },
  { method: 'POST', path: '/invoicing/generate-reports', permission: 'finance.report.run' },

  // ---------------- vendor invoicing ----------------
  ...bankSheet('/vendors'),
  { method: 'GET', path: '/vendors', permission: 'finance.vendor_invoice.view' },
  { method: 'GET', path: '/vendors/trips', permission: 'finance.vendor_invoice.view' },
  { method: 'GET', path: '/vendors/next-number', permission: 'finance.vendor_invoice.view' },
  { method: 'GET', path: '/vendors/invoices', permission: 'finance.vendor_invoice.view' },
  { method: 'GET', path: '/vendors/cndn/list', permission: 'finance.vendor_invoice.view' },
  { method: 'POST', path: '/vendors/save', permission: 'finance.vendor_invoice.create' },
  { method: 'POST', path: '/vendors/cndn/save', permission: 'finance.vendor_invoice.create' },

  // ---------------- imprests (Employee holds view + create) ----------------
  ...bankSheet('/imprests'),
  { method: 'GET', path: '/imprests', permission: 'finance.imprest.view' },
  { method: 'POST', path: '/imprests', permission: 'finance.imprest.create' },
  { method: 'GET', path: '/imprests/tms-data', permission: 'finance.imprest.view' },
  { method: 'PUT', path: '/imprests/:id/status', permission: 'finance.imprest.approve' },

  // ---------------- salaries ----------------
  ...bankSheet('/salaries'),
  { method: 'GET', path: '/salaries/sheet', permission: 'finance.salary.view' },
  { method: 'GET', path: '/salaries/pending-approvals', permission: 'finance.salary.view' },
  { method: 'PUT', path: '/salaries/sheets/:id/status', permission: 'finance.salary.approve' },
];
