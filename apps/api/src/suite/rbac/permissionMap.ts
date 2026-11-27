import type { RequestHandler } from 'express';
import { FINANCE_PERMISSION_MAP } from '../../../../../modules/finance/backend/permissionMap';
import { HRMS_PERMISSION_MAP } from '../../../../../modules/hrms/backend/permissionMap';
import { TMS_PERMISSION_MAP } from '../../../../../modules/tms/backend/permissionMap';
import { PERMISSION_CODES, type AppModuleCode } from '../../shared';
import { AppError, forbidden, unauthorized } from '../errors';
import { logger } from '../logger';
import { hasPermission } from './permissionCache';

/**
 * Route -> permission map for the LEGACY module routers. Applied in front of each module router so the
 * old router files stay unchanged. A route missing from the map is DENIED (403), never left open.
 *
 * Pattern syntax (relative to the module mount, e.g. /api/finance):
 *   ':param' = one segment, '*' = the rest of the path. First match wins.
 * Entries are filled per module in phases 2 (hrms), 3 (finance) and 4 (tms).
 */
export interface RouteRule {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | '*';
  path: string;
  permission: string | string[];
}

export const PERMISSION_MAP: Record<AppModuleCode, RouteRule[]> = {
  hrms: HRMS_PERMISSION_MAP,
  finance: FINANCE_PERMISSION_MAP,
  tms: TMS_PERMISSION_MAP,
};

interface CompiledRule extends RouteRule {
  re: RegExp;
  codes: string[];
}

export function compilePath(path: string): RegExp {
  const parts = path
    .replace(/\/+$/, '')
    .split('/')
    .map((seg) => {
      if (seg === '*') return '.*';
      if (seg.startsWith(':')) return '[^/]+';
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });
  return new RegExp(`^${parts.join('/') || ''}/?$`, 'i');
}

export function compileRules(rules: RouteRule[]): CompiledRule[] {
  return rules.map((r) => {
    const codes = Array.isArray(r.permission) ? r.permission : [r.permission];
    for (const c of codes) if (!PERMISSION_CODES.has(c)) throw new Error(`permissionMap: unknown code "${c}" for ${r.method} ${r.path}`);
    return { ...r, codes, re: compilePath(r.path) };
  });
}

export function matchRule(rules: CompiledRule[], method: string, path: string): CompiledRule | undefined {
  const m = method.toUpperCase() === 'HEAD' ? 'GET' : method.toUpperCase();
  return rules.find((r) => (r.method === '*' || r.method === m) && r.re.test(path));
}

/** Middleware: enforce PERMISSION_MAP[module] for every request under the module mount. */
export function guardModule(module: AppModuleCode, rules: RouteRule[] = PERMISSION_MAP[module]): RequestHandler {
  const compiled = compileRules(rules);
  return (req, _res, next) => {
    const u = req.suiteUser;
    if (!u) return next(unauthorized());
    if (req.method === 'OPTIONS') return next();
    const rule = matchRule(compiled, req.method, req.path);
    if (!rule) {
      logger.warn('permission_map_miss', { module, method: req.method, path: req.path, requestId: _res.locals.requestId });
      return next(new AppError(403, 'ROUTE_NOT_MAPPED', 'This action is not enabled for the suite yet'));
    }
    if (rule.codes.some((c) => hasPermission(u, c))) return next();
    return next(forbidden());
  };
}
