import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { APP_MODULES, type AppModuleCode } from '../shared';
import { logger } from './logger';

/**
 * Transition-only: keeps old `/api/<x>` paths working by rewriting them to `/api/<module>/<x>`.
 * Old paths collide (/api/vendors: TMS + Finance, /api/employees: TMS + HRMS), so the module is decided by:
 *   1. X-Cogent-Module header   2. the old hostname (LEGACY_HOST_*)   3. the Referer path prefix (/tms, /hrms, /finance)
 * /api/auth is NOT aliased: login is the suite's. Remove this middleware after the 2-week window.
 */
const OWN_PREFIXES = /^\/api\/(auth|suite|tms|hrms|finance|cron)(\/|$)/;

const hostMap: Array<[string | undefined, AppModuleCode]> = [
  [env.LEGACY_HOST_TMS, 'tms'],
  [env.LEGACY_HOST_HRMS, 'hrms'],
  [env.LEGACY_HOST_FINANCE, 'finance'],
];

export function resolveLegacyModule(headers: { module?: string; host?: string; referer?: string }): AppModuleCode | null {
  const h = headers.module?.toLowerCase();
  if (h && (APP_MODULES as readonly string[]).includes(h)) return h as AppModuleCode;
  const host = headers.host?.toLowerCase().split(':')[0];
  for (const [legacyHost, mod] of hostMap) if (legacyHost && host === legacyHost.toLowerCase()) return mod;
  if (headers.referer) {
    try {
      const first = new URL(headers.referer).pathname.split('/')[1]?.toLowerCase();
      if (first && (APP_MODULES as readonly string[]).includes(first)) return first as AppModuleCode;
    } catch {
      /* ignore bad referer */
    }
  }
  return null;
}

export const legacyAliases: RequestHandler = (req, res, next) => {
  if (!req.url.startsWith('/api/') || OWN_PREFIXES.test(req.url)) return next();
  const mod = resolveLegacyModule({
    module: req.header('x-cogent-module'),
    host: req.header('x-forwarded-host') ?? req.header('host'),
    referer: req.header('referer'),
  });
  if (!mod) return next(); // falls through to 404
  const from = req.url;
  req.url = `/api/${mod}${req.url.slice(4)}`;
  res.setHeader('Deprecation', 'true');
  res.setHeader('Link', `<${req.url.split('?')[0]}>; rel="successor-version"`);
  logger.info('legacy_alias', { from: from.split('?')[0], to: req.url.split('?')[0], requestId: res.locals.requestId });
  next();
};
