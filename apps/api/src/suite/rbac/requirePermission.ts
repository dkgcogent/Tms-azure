import type { RequestHandler } from 'express';
import { PERMISSION_CODES } from '../../shared';
import { forbidden, unauthorized } from '../errors';
import { hasPermission } from './permissionCache';

/**
 * requirePermission('finance.invoice.approve') — passes if the user has ANY of the given codes.
 * Super Admin passes every check. Unknown codes fail at startup, not at request time.
 */
export function requirePermission(...codes: string[]): RequestHandler {
  for (const c of codes) {
    if (!PERMISSION_CODES.has(c)) throw new Error(`requirePermission: unknown permission code "${c}"`);
  }
  return (req, _res, next) => {
    const u = req.suiteUser;
    if (!u) return next(unauthorized());
    if (codes.some((c) => hasPermission(u, c))) return next();
    return next(forbidden());
  };
}
