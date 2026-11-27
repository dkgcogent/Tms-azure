import crypto from 'crypto';
import type { RequestHandler } from 'express';

const SENSITIVE = /pass(word)?|token|secret|hash|authorization|cookie|account_?(no|number)|ifsc|pan|aadhaar|otp/i;

/** Deep-copies a value with sensitive keys masked. Used by the logger and by the audit trail. */
export function redact<T>(value: T, depth = 0): T {
  if (value === null || typeof value !== 'object' || depth > 6) return value;
  if (Array.isArray(value)) return value.slice(0, 200).map((v) => redact(v, depth + 1)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SENSITIVE.test(k) ? '[redacted]' : redact(v, depth + 1);
  }
  return out as T;
}

type Level = 'debug' | 'info' | 'warn' | 'error';
function write(level: Level, msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...redact(fields) });
  if (level === 'error' || level === 'warn') console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (m: string, f?: Record<string, unknown>) => process.env.NODE_ENV !== 'production' && write('debug', m, f),
  info: (m: string, f?: Record<string, unknown>) => write('info', m, f),
  warn: (m: string, f?: Record<string, unknown>) => write('warn', m, f),
  error: (m: string, f?: Record<string, unknown>) => write('error', m, f),
};

/** X-Request-Id + one structured access-log line per request. */
export const requestContext: RequestHandler = (req, res, next) => {
  const incoming = req.header('x-request-id');
  const id = incoming && /^[\w-]{8,64}$/.test(incoming) ? incoming : crypto.randomUUID();
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  const started = Date.now();
  res.on('finish', () => {
    logger.info('request', {
      requestId: id,
      method: req.method,
      route: req.originalUrl.split('?')[0],
      status: res.statusCode,
      ms: Date.now() - started,
      userId: req.suiteUser?.id,
    });
  });
  next();
};
