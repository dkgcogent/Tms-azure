import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { ASSIGNABLE_ROLES, PERMISSIONS, ROLE_NAMES } from '../src/shared';

const seed = fs.readFileSync(path.resolve(__dirname, '../../../db/migrations/V20261201_005__seed_rbac.sql'), 'utf8');

describe('V20261201_005 seed matches packages/shared', () => {
  it('seeds exactly the permission catalogue', () => {
    const seeded = new Set([...seed.matchAll(/\('([a-z_]+\.[a-z_]+\.[a-z_]+)','([a-z]+)'\)/g)].map((m) => `${m[1]}|${m[2]}`));
    const expected = new Set(PERMISSIONS.map((p) => `${p.code}|${p.module}`));
    expect([...seeded].sort()).toEqual([...expected].sort());
  });

  it('inserts every new role name used by ASSIGNABLE_ROLES', () => {
    const existing = ['Admin', 'CEO', 'GM Ops', 'Driver', 'HR', 'Supervisor', 'Accounts', 'Billing', 'Employee', 'Ops Head'];
    const used = new Set(Object.values(ASSIGNABLE_ROLES).flat());
    for (const r of used) {
      expect(ROLE_NAMES).toContain(r);
      if (!existing.includes(r)) expect(seed).toContain(`('${r}')`);
    }
  });

  it('every permission code in role grants exists in the catalogue', () => {
    const codes = new Set(PERMISSIONS.map((p) => p.code));
    const grantBlock = seed.slice(seed.indexOf('Role grants'));
    for (const m of grantBlock.matchAll(/'((?:suite|tms|hrms|finance)\.[a-z_]+\.[a-z_]+)'/g)) {
      expect(codes.has(m[1]), m[1]).toBe(true);
    }
  });
});
