import type { ModuleCode, RoleName } from './modules';

/**
 * Permission catalogue: <module>.<resource>.<action>.
 * Source of truth for apps/api, apps/web and db/migrations/V20261201_005__seed_rbac.sql.
 * A unit test (apps/api/test/seedConsistency.test.ts) checks that the seed SQL contains exactly these codes.
 */
const P = {
  suite: {
    user: ['view', 'create', 'edit', 'delete'],
    role: ['view', 'edit'],
    audit: ['view'],
  },
  tms: {
    customer: ['view', 'create', 'edit', 'delete'],
    vendor: ['view', 'create', 'edit', 'delete'],
    vehicle: ['view', 'create', 'edit', 'delete'],
    driver: ['view', 'create', 'edit', 'delete'],
    project: ['view', 'create', 'edit', 'delete'],
    location: ['view', 'edit'],
    trip: ['view', 'create', 'edit', 'delete'],
    rate: ['view', 'edit'],
    billing: ['view', 'create', 'edit'],
    payment: ['view', 'create', 'edit'],
    report: ['view'],
    data: ['export', 'import'],
    notification: ['view'],
    file: ['upload'],
    employee: ['view'],
  },
  hrms: {
    dashboard: ['view'],
    masterdata: ['view', 'edit'],
    employee: ['view', 'create', 'edit', 'delete'],
    asset: ['view', 'create', 'edit', 'delete'],
    attendance: ['view', 'edit', 'approve'],
    leave: ['view', 'create', 'approve'],
    payroll: ['view', 'run', 'approve', 'export'],
    benefit: ['view', 'edit'],
    expense: ['view', 'create', 'approve'],
    recruitment: ['view', 'create', 'edit'],
    performance: ['view', 'edit', 'approve'],
    training: ['view', 'edit'],
    promotion: ['view', 'edit'],
    document: ['view', 'create'],
    communication: ['view', 'edit'],
    compliance: ['view', 'edit'],
    task: ['view', 'create', 'edit'],
    data: ['export'],
    // Self-service endpoints (my attendance, my KRA, my payslips, my profile, bell notifications).
    self: ['view', 'edit'],
  },
  finance: {
    budget: ['view', 'edit'],
    actual: ['view', 'edit'],
    invoice: ['view', 'create', 'edit'],
    report: ['run'],
    vendor_invoice: ['view', 'create'],
    imprest: ['view', 'create', 'approve'],
    salary: ['view', 'approve'],
    bank_sheet: ['view', 'create'],
  },
} as const satisfies Record<ModuleCode, Record<string, readonly string[]>>;

export interface PermissionDef {
  code: string;
  module: ModuleCode;
  resource: string;
  action: string;
}

export const PERMISSIONS: PermissionDef[] = Object.entries(P).flatMap(([module, resources]) =>
  Object.entries(resources).flatMap(([resource, actions]) =>
    (actions as readonly string[]).map((action) => ({
      code: `${module}.${resource}.${action}`,
      module: module as ModuleCode,
      resource,
      action,
    })),
  ),
);

export const PERMISSION_CODES = new Set(PERMISSIONS.map((p) => p.code));

/** Compile-time-ish helper: returns the code and throws in dev if it is not in the catalogue. */
export function perm(code: string): string {
  if (!PERMISSION_CODES.has(code)) throw new Error(`Unknown permission code: ${code}`);
  return code;
}

/**
 * Role grants per (role, module). Expressed as predicates so the seed SQL can mirror them with LIKE filters.
 * Super Admin is not listed: it bypasses every check in requirePermission.
 */
type Grant = (p: PermissionDef) => boolean;
const all: Grant = () => true;
const view: Grant = (p) => p.action === 'view';
const codes = (...c: string[]): Grant => (p) => c.includes(p.code);
const or = (...g: Grant[]): Grant => (p) => g.some((x) => x(p));

export const ROLE_GRANTS: Partial<Record<RoleName, Partial<Record<ModuleCode, Grant>>>> = {
  Admin: { suite: all, tms: all, hrms: all, finance: all },
  CEO: {
    tms: or(view, codes('tms.data.export')),
    hrms: view,
    finance: or(view, codes('finance.imprest.approve', 'finance.salary.approve')),
  },
  'GM Ops': { tms: (p) => p.code !== 'tms.data.import' },
  'Ops Head': { tms: (p) => p.action !== 'delete' },
  Supervisor: { tms: (p) => ['view', 'create', 'edit'].includes(p.action) || ['tms.data.export', 'tms.file.upload'].includes(p.code) },
  Viewer: { tms: or(view, codes('tms.data.export')), hrms: view, finance: view },
  Driver: { tms: codes('tms.trip.view', 'tms.vehicle.view') },
  Billing: {
    tms: or((p) => p.resource === 'billing', codes('tms.trip.view', 'tms.payment.view')),
    finance: codes('finance.invoice.view', 'finance.invoice.create', 'finance.vendor_invoice.view', 'finance.vendor_invoice.create'),
  },
  Accounts: {
    tms: or((p) => p.resource === 'payment', codes('tms.billing.view')),
    finance: (p) => p.action !== 'approve',
  },
  Approver: { finance: or(view, codes('finance.imprest.approve', 'finance.salary.approve')) },
  HR: { hrms: (p) => p.code !== 'hrms.masterdata.edit' },
  Employee: {
    hrms: codes(
      'hrms.dashboard.view', 'hrms.attendance.view', 'hrms.leave.view', 'hrms.leave.create',
      'hrms.expense.view', 'hrms.expense.create', 'hrms.task.view', 'hrms.task.create', 'hrms.document.view',
      'hrms.self.view', 'hrms.self.edit',
    ),
    finance: codes('finance.imprest.view', 'finance.imprest.create'),
  },
  Manager: {
    hrms: codes(
      'hrms.dashboard.view', 'hrms.attendance.view', 'hrms.leave.view', 'hrms.leave.create',
      'hrms.expense.view', 'hrms.expense.create', 'hrms.task.view', 'hrms.task.create', 'hrms.document.view',
      'hrms.leave.approve', 'hrms.attendance.approve', 'hrms.expense.approve', 'hrms.employee.view',
      'hrms.self.view', 'hrms.self.edit',
    ),
  },
  Vendor: { tms: codes('tms.trip.view', 'tms.billing.view') },
  Customer: { tms: codes('tms.trip.view', 'tms.billing.view') },
};

/** Expected (role, module, code) rows in role_permissions. Used by the seed consistency test. */
export function expectedRolePermissions(): Array<{ role: RoleName; module: ModuleCode; code: string }> {
  const out: Array<{ role: RoleName; module: ModuleCode; code: string }> = [];
  for (const [role, byModule] of Object.entries(ROLE_GRANTS) as Array<[RoleName, Partial<Record<ModuleCode, Grant>>]>) {
    for (const [module, grant] of Object.entries(byModule) as Array<[ModuleCode, Grant]>) {
      for (const p of PERMISSIONS) if (p.module === module && grant(p)) out.push({ role, module, code: p.code });
    }
  }
  return out;
}
