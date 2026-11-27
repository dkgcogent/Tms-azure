import { describe, expect, it } from 'vitest';
import { compilePath, compileRules, matchRule } from '../src/suite/rbac/permissionMap';

describe('permissionMap matcher', () => {
  const rules = compileRules([
    { method: 'GET', path: '/budget/summary', permission: 'finance.budget.view' },
    { method: 'POST', path: '/budget/:section', permission: 'finance.budget.edit' },
    { method: 'PUT', path: '/imprests/:id/status', permission: 'finance.imprest.approve' },
    { method: 'GET', path: '/reports/*', permission: 'finance.report.run' },
  ]);

  it('matches exact, param and wildcard paths', () => {
    expect(matchRule(rules, 'GET', '/budget/summary')?.codes).toEqual(['finance.budget.view']);
    expect(matchRule(rules, 'POST', '/budget/salaries')?.codes).toEqual(['finance.budget.edit']);
    expect(matchRule(rules, 'PUT', '/imprests/42/status')?.codes).toEqual(['finance.imprest.approve']);
    expect(matchRule(rules, 'GET', '/reports/a/b/c')?.codes).toEqual(['finance.report.run']);
  });

  it('treats HEAD as GET and tolerates a trailing slash', () => {
    expect(matchRule(rules, 'HEAD', '/budget/summary/')).toBeDefined();
  });

  it('returns undefined for unmapped routes (denied by guardModule)', () => {
    expect(matchRule(rules, 'DELETE', '/budget/summary')).toBeUndefined();
    expect(matchRule(rules, 'GET', '/budget/summary/extra')).toBeUndefined();
  });

  it('rejects unknown permission codes at startup', () => {
    expect(() => compileRules([{ method: 'GET', path: '/x', permission: 'finance.nope.view' }])).toThrow(/unknown code/);
  });

  it('escapes regex characters in literal segments', () => {
    expect(compilePath('/a.b').test('/axb')).toBe(false);
  });
});
