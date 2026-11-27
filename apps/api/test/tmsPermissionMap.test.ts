import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { TMS_PERMISSION_MAP } from '../../../modules/tms/backend/permissionMap';
import { expectedRolePermissions } from '../src/shared';
import { compileRules, matchRule } from '../src/suite/rbac/permissionMap';

const TMS = path.resolve(__dirname, '../../../modules/tms/backend');
const rules = compileRules(TMS_PERMISSION_MAP);

/** mount prefix -> route file, read from modules/tms/backend/index.ts + legacyLoader.ts */
function mounts(): Array<{ prefix: string; file: string }> {
  const index = fs.readFileSync(path.join(TMS, 'index.ts'), 'utf8');
  const loader = fs.readFileSync(path.join(TMS, 'legacyLoader.ts'), 'utf8');
  const keyToFile = new Map([...loader.matchAll(/(\w+): f\('\.\/(legacy\/routes\/\w+)'\)/g)].map((m) => [m[1], m[2]]));
  return [...index.matchAll(/router\.use\('([^']+)', F\.(\w+)\(/g)].map((m) => ({
    prefix: m[1],
    file: path.join(TMS, `${keyToFile.get(m[2])}.js`),
  }));
}

function routesIn(file: string) {
  const src = fs.readFileSync(file, 'utf8');
  return [...src.matchAll(/router\.(get|post|put|patch|delete)\(\s*['"]([^'"]*)['"]/g)].map((m) => ({
    method: m[1].toUpperCase(),
    path: m[2],
  }));
}

const all = mounts().flatMap(({ prefix, file }) =>
  routesIn(file).map((r) => ({ method: r.method, path: `${prefix}${r.path === '/' ? '' : r.path}`.replace(/\/+$/, '') || '/' })),
);
const sample = (p: string) => p.replace(/:[A-Za-z_]+/g, '1');

const codesOf = (role: string) =>
  new Set(expectedRolePermissions().filter((g) => g.role === role && g.module === 'tms').map((g) => g.code));
const can = (role: string, method: string, p: string) => {
  const codes = codesOf(role);
  return !!matchRule(rules, method, p)?.codes.some((c) => codes.has(c));
};

describe('TMS permission map', () => {
  it('finds all TMS routes in the 26 mounted route files', () => {
    expect(mounts()).toHaveLength(26);
    expect(all.length).toBe(187);
  });

  it('maps every TMS route', () => {
    const unmapped = all.filter((r) => !matchRule(rules, r.method, sample(r.path))).map((r) => `${r.method} ${r.path}`);
    expect(unmapped).toEqual([]);
  });

  it('does not expose the legacy TMS login / register / verify', () => {
    for (const [m, p] of [['POST', '/auth/login'], ['POST', '/auth/register'], ['GET', '/auth/verify']])
      expect(matchRule(rules, m, p), `${m} ${p}`).toBeUndefined();
  });

  it('keeps Vendor / Customer portal roles to trips + billing (read only)', () => {
    for (const role of ['Vendor', 'Customer']) {
      expect(can(role, 'GET', '/daily-vehicle-transactions')).toBe(true);
      expect(can(role, 'GET', '/billing')).toBe(true);
      for (const [m, p] of [
        ['POST', '/daily-vehicle-transactions'], ['GET', '/customers'], ['DELETE', '/vehicles/3'], ['POST', '/import/upload'],
        ['GET', '/export/vehicles'], ['PUT', '/notifications/settings'],
      ]) expect(can(role, m, p), `${role} ${m} ${p}`).toBe(false);
    }
  });

  it('keeps Viewer read-only (export allowed)', () => {
    expect(can('Viewer', 'GET', '/customers/5')).toBe(true);
    expect(can('Viewer', 'GET', '/export/vehicles')).toBe(true);
    for (const [m, p] of [['POST', '/customers'], ['PUT', '/vehicles/2'], ['DELETE', '/drivers/bulk'], ['POST', '/sas-upload/generate']])
      expect(can('Viewer', m, p), `${m} ${p}`).toBe(false);
  });
});
