import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { FINANCE_PERMISSION_MAP } from '../../../modules/finance/backend/permissionMap';
import { expectedRolePermissions } from '../src/shared';
import { compileRules, matchRule } from '../src/suite/rbac/permissionMap';

const FIN = path.resolve(__dirname, '../../../modules/finance/backend');
const rules = compileRules(FINANCE_PERMISSION_MAP);

/** mount prefix -> route file, read from modules/finance/index.ts + legacyLoader.ts */
function mounts(): Array<{ prefix: string; file: string }> {
  const index = fs.readFileSync(path.join(FIN, 'index.ts'), 'utf8');
  const loader = fs.readFileSync(path.join(FIN, 'legacyLoader.ts'), 'utf8');
  const keyToFile = new Map([...loader.matchAll(/(\w+): r\('\.\/(legacy\/[^']+)'/g)].map((m) => [m[1], m[2]]));
  return [...index.matchAll(/router\.use\('([^']+)', routes\.(\w+)\)/g)].map((m) => ({
    prefix: m[1],
    file: path.join(FIN, `${keyToFile.get(m[2])}.ts`),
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
  new Set(expectedRolePermissions().filter((g) => g.role === role && g.module === 'finance').map((g) => g.code));
const can = (role: string, method: string, p: string) => {
  const codes = codesOf(role);
  return !!matchRule(rules, method, p)?.codes.some((c) => codes.has(c));
};

describe('Finance permission map', () => {
  it('finds all Finance routes in the 6 mounted route files', () => {
    expect(mounts()).toHaveLength(6);
    expect(all.length).toBe(57);
  });

  it('maps every Finance route', () => {
    const unmapped = all.filter((r) => !matchRule(rules, r.method, sample(r.path))).map((r) => `${r.method} ${r.path}`);
    expect(unmapped).toEqual([]);
  });

  it('does not expose the legacy Finance login/register', () => {
    expect(matchRule(rules, 'POST', '/auth/login')).toBeUndefined();
    expect(matchRule(rules, 'POST', '/auth/register')).toBeUndefined();
  });

  it('lets a Finance Employee raise and see imprests only', () => {
    for (const [m, p] of [['POST', '/imprests'], ['GET', '/imprests'], ['GET', '/imprests/tms-data']])
      expect(can('Employee', m, p), `${m} ${p}`).toBe(true);
    for (const [m, p] of [
      ['PUT', '/imprests/4/status'], ['GET', '/budget/summary'], ['POST', '/invoicing'], ['GET', '/salaries/sheet'],
      ['POST', '/vendors/save'], ['POST', '/imprests/bank-payment-sheets'],
    ]) expect(can('Employee', m, p), `${m} ${p}`).toBe(false);
  });

  it('lets Billing create invoices but not approve or edit budgets', () => {
    for (const [m, p] of [['POST', '/invoicing'], ['GET', '/invoicing/customers'], ['POST', '/vendors/save']])
      expect(can('Billing', m, p), `${m} ${p}`).toBe(true);
    for (const [m, p] of [['POST', '/budget/salaries'], ['PUT', '/salaries/sheets/1/status']])
      expect(can('Billing', m, p), `${m} ${p}`).toBe(false);
  });

  it('keeps Viewer read-only', () => {
    expect(can('Viewer', 'GET', '/budget/summary')).toBe(true);
    for (const [m, p] of [['POST', '/budget/salaries'], ['POST', '/invoicing'], ['PUT', '/imprests/1/status']])
      expect(can('Viewer', m, p), `${m} ${p}`).toBe(false);
  });
});
