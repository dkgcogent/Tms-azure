import type { RequestHandler } from 'express';
import { auditContext, writeAudit } from './auditService';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function actionFor(method: string, path: string): string {
  if (/(approve|reject|status)/i.test(path)) return 'status_change';
  if (method === 'POST') return 'create';
  if (method === 'DELETE') return 'delete';
  return 'update';
}

function entityFor(path: string): { entity: string; entityId: string | null } {
  const segs = path.split('/').filter(Boolean);
  const entity = segs[0] ?? 'root';
  const idSeg = [...segs].reverse().find((s) => /^\d+$/.test(s) || /^[0-9a-f-]{16,}$/i.test(s));
  return { entity, entityId: idSeg ?? null };
}

/**
 * Audits every successful create/update/delete under a module mount.
 * The row is written BEFORE the response finishes (wrapping res.end), because Vercel may freeze the
 * function once the response is sent. Handlers can set:
 *   res.locals.auditBefore  — the entity as it was before the change
 *   res.locals.auditAfter   — the resulting entity (defaults to the request body)
 *   res.locals.auditHandled — true when the handler already wrote its own audit row (in its transaction)
 */
export function auditMiddleware(module: string): RequestHandler {
  return (req, res, next) => {
    if (!MUTATING.has(req.method)) return next();
    const originalEnd = res.end.bind(res) as (...args: unknown[]) => typeof res;
    let done = false;
    (res as unknown as { end: (...args: unknown[]) => typeof res }).end = (...args: unknown[]) => {
      if (done || res.statusCode >= 400 || res.locals.auditHandled || !req.suiteUser) {
        done = true;
        return originalEnd(...args);
      }
      done = true;
      const { entity, entityId } = entityFor(req.path);
      void writeAudit({
        ...auditContext(req),
        module,
        action: actionFor(req.method, req.path),
        entity,
        entityId,
        before: res.locals.auditBefore,
        after: res.locals.auditAfter ?? req.body,
        details: { method: req.method, path: req.originalUrl.split('?')[0], status: res.statusCode },
      }).finally(() => originalEnd(...args));
      return res;
    };
    next();
  };
}
