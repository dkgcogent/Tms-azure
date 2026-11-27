import { describe, expect, it } from 'vitest';
import { generateTempPassword, passwordPolicy } from '../src/suite/auth/passwords';
import { resolveLegacyModule } from '../src/suite/legacyAliases';
import { redact } from '../src/suite/logger';

describe('redact', () => {
  it('masks secrets at any depth and keeps other fields', () => {
    const out = redact({ email: 'x@y.z', password: 'p', nested: { password_hash: 'h', ifsc_code: 'I', ok: 1 }, list: [{ token: 't' }] });
    expect(out).toEqual({ email: 'x@y.z', password: '[redacted]', nested: { password_hash: '[redacted]', ifsc_code: '[redacted]', ok: 1 }, list: [{ token: '[redacted]' }] });
  });
});

describe('passwords', () => {
  it('generated temp passwords satisfy the policy', () => {
    for (let i = 0; i < 50; i++) expect(passwordPolicy.safeParse(generateTempPassword()).success).toBe(true);
  });
});

describe('legacy alias module resolution', () => {
  it('prefers the explicit header, then the referer path', () => {
    expect(resolveLegacyModule({ module: 'HRMS' })).toBe('hrms');
    expect(resolveLegacyModule({ referer: 'https://suite.example/finance/invoices' })).toBe('finance');
    expect(resolveLegacyModule({ module: 'nope', referer: 'https://suite.example/dashboard' })).toBeNull();
  });
});
