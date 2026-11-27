import { describe, expect, it } from 'vitest';
import type { ModuleRole } from '../src/shared';
import { financeRole, hrmsRole, tmsRole } from '../src/suite/adapters';
import type { SuiteAccess } from '../src/suite/types';
import { legacyHrmsRole, legacyUsersRole } from '../src/suite/users/userService';

const access = (roles: ModuleRole[], superAdmin = false): SuiteAccess => ({
  id: 1, email: 'a@b.c', username: null, name: 'A', isActive: true, mustResetPassword: false,
  superAdmin, roles, roleCodes: [], modules: [], permissions: new Set(), legacy: {}, loadedAt: Date.now(),
});

describe('legacy role adapters reproduce the values old code checks', () => {
  it('TMS', () => {
    expect(tmsRole(access([{ module: 'tms', role: 'Vendor' }]))).toBe('vendor');
    expect(tmsRole(access([{ module: 'tms', role: 'Customer' }]))).toBe('customer');
    expect(tmsRole(access([{ module: 'tms', role: 'Supervisor' }]))).toBe('admin');
    expect(tmsRole(access([], true))).toBe('admin');
  });

  it('Finance', () => {
    expect(financeRole(access([{ module: 'finance', role: 'Employee' }]))).toBe('employee');
    expect(financeRole(access([{ module: 'finance', role: 'Accounts' }]))).toBe('admin');
    expect(financeRole(access([{ module: 'finance', role: 'Employee' }, { module: 'finance', role: 'Approver' }]))).toBe('admin');
  });

  it('HRMS', () => {
    expect(hrmsRole(access([{ module: 'hrms', role: 'Admin' }]))).toBe('admin');
    expect(hrmsRole(access([{ module: 'hrms', role: 'HR' }]))).toBe('hr');
    expect(hrmsRole(access([{ module: 'hrms', role: 'Manager' }]))).toBe('manager');
    expect(hrmsRole(access([{ module: 'hrms', role: 'Employee' }]))).toBe('employee');
    expect(hrmsRole(access([{ module: 'hrms', role: 'Viewer' }]))).toBe('hr');
  });

  it('legacy columns written on provisioning match migration 007', () => {
    expect(legacyUsersRole([{ module: 'tms', role: 'Admin' }, { module: 'finance', role: 'Admin' }])).toBe('admin');
    expect(legacyUsersRole([{ module: 'tms', role: 'Vendor' }])).toBe('vendor');
    expect(legacyUsersRole([{ module: 'finance', role: 'Employee' }])).toBe('employee');
    expect(legacyHrmsRole([{ module: 'hrms', role: 'HR' }])).toBe('hr');
    expect(legacyHrmsRole([{ module: 'suite', role: 'Super Admin' }])).toBe('admin');
  });
});
