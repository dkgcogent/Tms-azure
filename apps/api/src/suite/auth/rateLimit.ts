import { AppError } from '../errors';

/**
 * Small fixed-window limiter for login (5 attempts / minute per IP+login).
 * In-memory per serverless instance: it slows brute force but is not a global guarantee.
 * Swap for a shared store (e.g. Vercel KV / Redis) if stricter limits are needed.
 */
const WINDOW_MS = 60_000;
const MAX_ATTEMPTS = 5;
const hits = new Map<string, { count: number; resetAt: number }>();

export function checkLoginRate(ip: string, login: string) {
  const key = `${ip}|${login.toLowerCase()}`;
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
    return;
  }
  entry.count += 1;
  if (entry.count > MAX_ATTEMPTS) {
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many sign-in attempts. Please wait a minute and try again.');
  }
}

export function clearLoginRate(ip: string, login: string) {
  hits.delete(`${ip}|${login.toLowerCase()}`);
}
