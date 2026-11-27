import type { Request } from 'express';
import { pool, type Conn } from '../../config/db';
import { logger, redact } from '../logger';

const MAX_JSON_BYTES = 64 * 1024;

export interface AuditEntry {
  actorId: number | null;
  actorRole?: string | null;
  module: string;
  action: string; // create | update | delete | status_change | login | login_failed | logout | password_change | role_change ...
  entity: string;
  entityId?: string | number | null;
  before?: unknown;
  after?: unknown;
  details?: unknown;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

function toJson(v: unknown): string | null {
  if (v === undefined || v === null) return null;
  const s = JSON.stringify(redact(v));
  if (Buffer.byteLength(s) <= MAX_JSON_BYTES) return s;
  return JSON.stringify({ truncated: true, bytes: Buffer.byteLength(s) });
}

/**
 * Writes one audit_logs row. With `conn`, it joins the caller's transaction (used for approvals, payment
 * sheets and user admin). Without it, failures are logged and swallowed so the user's request still succeeds.
 */
export async function writeAudit(e: AuditEntry, conn?: Conn): Promise<void> {
  const sql = `INSERT INTO audit_logs
    (actor_id, actor_role, module, action, entity, entity_id, details, before_json, after_json, ip, user_agent, request_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
  const params = [
    e.actorId,
    e.actorRole ?? null,
    e.module,
    e.action.slice(0, 100),
    e.entity.slice(0, 100),
    e.entityId === undefined || e.entityId === null ? null : String(e.entityId).slice(0, 100),
    toJson(e.details),
    toJson(e.before),
    toJson(e.after),
    e.ip?.slice(0, 45) ?? null,
    e.userAgent?.slice(0, 255) ?? null,
    e.requestId ?? null,
  ];
  if (conn) {
    await conn.query(sql, params);
    return;
  }
  try {
    await pool.query(sql, params);
  } catch (err) {
    logger.error('audit_write_failed', { action: e.action, entity: e.entity, err: String((err as Error).message) });
  }
}

/** Common request-derived audit fields. */
export function auditContext(req: Request) {
  const u = req.suiteUser;
  return {
    actorId: u?.id ?? null,
    actorRole: u ? (u.superAdmin ? 'SUPER_ADMIN' : u.roleCodes.join(',').slice(0, 50) || null) : null,
    ip: (req.header('x-forwarded-for')?.split(',')[0]?.trim() || req.socket.remoteAddress) ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: (req.res?.locals.requestId as string | undefined) ?? null,
  };
}
