// Module codes are lowercase to match the existing user_roles.module values ('tms', 'hrms', 'finance').
export const MODULES = ['suite', 'tms', 'hrms', 'finance'] as const;
export type ModuleCode = (typeof MODULES)[number];

export const APP_MODULES = ['tms', 'hrms', 'finance'] as const;
export type AppModuleCode = (typeof APP_MODULES)[number];

export const MODULE_LABELS: Record<ModuleCode, string> = {
  suite: 'Suite Admin',
  tms: 'Transport (TMS)',
  hrms: 'People (HRMS)',
  finance: 'Finance',
};

/** Role names in the `roles` table. The first 10 already exist; the rest are added by migration 005. */
export const ROLE_NAMES = [
  'Admin', 'CEO', 'GM Ops', 'Driver', 'HR', 'Supervisor', 'Accounts', 'Billing', 'Employee', 'Ops Head',
  'Super Admin', 'Viewer', 'Approver', 'Vendor', 'Customer', 'Manager',
] as const;
export type RoleName = (typeof ROLE_NAMES)[number];

/** Which (role, module) pairs may be assigned. Mirrors ROLE_PERMISSION_MATRIX.md §2b / §3.1. */
export const ASSIGNABLE_ROLES: Record<ModuleCode, RoleName[]> = {
  suite: ['Super Admin', 'Admin'],
  tms: ['Admin', 'GM Ops', 'Ops Head', 'Supervisor', 'Billing', 'Accounts', 'Driver', 'CEO', 'Viewer', 'Vendor', 'Customer'],
  hrms: ['Admin', 'HR', 'Manager', 'Employee', 'CEO', 'Viewer'],
  finance: ['Admin', 'Accounts', 'Approver', 'Billing', 'CEO', 'Viewer', 'Employee'],
};

/** Display code for a (role, module) pair, e.g. ('Admin','hrms') -> 'HRMS_ADMIN'. */
export function roleCode(module: string, role: string): string {
  if (role === 'Super Admin') return 'SUPER_ADMIN';
  const r = role.toUpperCase().replace(/\s+/g, '_');
  return module === 'suite' ? `SUITE_${r}` : `${module.toUpperCase()}_${r}`;
}
