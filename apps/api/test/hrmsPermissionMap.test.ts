import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { HRMS_PERMISSION_MAP } from '../../../modules/hrms/backend/permissionMap';
import { expectedRolePermissions } from '../src/shared';
import { compileRules, matchRule } from '../src/suite/rbac/permissionMap';

const HRMS = path.resolve(__dirname, '../../../modules/hrms/backend');
const rules = compileRules(HRMS_PERMISSION_MAP);

/** mount prefix -> route file, read from modules/hrms/index.ts + legacyLoader.ts */
function mounts(): Array<{ prefix: string; file: string }> {
  const index = fs.readFileSync(path.join(HRMS, 'index.ts'), 'utf8');
  const loader = fs.readFileSync(path.join(HRMS, 'legacyLoader.ts'), 'utf8');
  const keyToFile = new Map([...loader.matchAll(/(\w+): r\('\.\/legacy\/routes\/(\w+)'\)/g)].map((m) => [m[1], m[2]]));
  return [...index.matchAll(/router\.use\('([^']+)', routes\.(\w+)\)/g)].map((m) => ({
    prefix: m[1],
    file: path.join(HRMS, 'legacy/routes', `${keyToFile.get(m[2])}.ts`),
  }));
}

/** Every router.<method>('<path>' in a legacy route file. */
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

// Turn a route pattern into a concrete sample path for matching (":id" -> "1").
const sample = (p: string) => p.replace(/:[A-Za-z_]+/g, '1');

describe('HRMS permission map', () => {
  it('finds all HRMS routes in the legacy route files', () => {
    expect(all.length).toBeGreaterThan(350);
  });

  it('maps every HRMS route (nothing falls through to 403 ROUTE_NOT_MAPPED) except login', () => {
    const unmapped = all
      .filter((r) => !(r.method === 'POST' && r.path === '/auth/login'))
      .filter((r) => !matchRule(rules, r.method, sample(r.path)))
      .map((r) => `${r.method} ${r.path}`);
    expect(unmapped).toEqual([]);
  });

  it('never exposes the legacy HRMS login', () => {
    expect(matchRule(rules, 'POST', '/auth/login')).toBeUndefined();
  });

  const employeeCodes = new Set(expectedRolePermissions().filter((g) => g.role === 'Employee' && g.module === 'hrms').map((g) => g.code));
  const employeeCan = (method: string, p: string) => !!matchRule(rules, method, p)?.codes.some((c) => employeeCodes.has(c));

  it('lets an HRMS Employee use self-service routes', () => {
    for (const [m, p] of [
      ['GET', '/auth/me'], ['POST', '/attendance/mark'], ['POST', '/attendance/gps-mark'], ['GET', '/attendance/my-records'],
      ['POST', '/leave'], ['GET', '/leave/types'], ['POST', '/expenses'], ['GET', '/kra/my-kra'], ['POST', '/kra/my-kra/save'],
      ['GET', '/payroll/employee/5'], ['GET', '/payroll/7/pdf'], ['GET', '/tasks/my'], ['PUT', '/tasks/3/status'],
      ['GET', '/communication/bell-notifications'], ['PATCH', '/communication/bell-notifications/read-all'],
      ['GET', '/master-data/departments'], ['GET', '/employees/5'], ['GET', '/appointment-letters/my-letters/5'],
    ]) expect(employeeCan(m, p), `${m} ${p}`).toBe(true);
  });

  it('keeps admin-only routes away from an HRMS Employee', () => {
    for (const [m, p] of [
      ['GET', '/employees'], ['POST', '/employees/create'], ['DELETE', '/employees/5'], ['POST', '/master-data/departments'],
      ['POST', '/payroll/payment-sheets/1/approve'], ['PUT', '/leave/4/status'], ['POST', '/attendance/manual/approve'],
      ['GET', '/payroll'], ['GET', '/csv-export/kpi'], ['POST', '/communication/notification-templates'], ['GET', '/benefits/insurance-policies'],
    ]) expect(employeeCan(m, p), `${m} ${p}`).toBe(false);
  });
});
