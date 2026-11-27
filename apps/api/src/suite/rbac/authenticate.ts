import type { RequestHandler } from 'express';
import { verifyToken } from '../auth/tokens';
import { AppError, unauthorized } from '../errors';
import { getAccess } from './permissionCache';

/** Paths a user with must_reset_password may still call. */
const RESET_ALLOWED = new Set(['/api/auth/me', '/api/auth/change-password', '/api/auth/logout', '/api/suite/me']);

/**
 * Verifies the suite JWT and loads access from the DB (cached). The token only identifies the user;
 * roles and permissions always come from the database.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.header('authorization') ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) throw unauthorized();

    let userId: number;
    try {
      userId = verifyToken(token).userId;
    } catch {
      throw unauthorized('Session expired or invalid. Please sign in again.');
    }

    const access = await getAccess(userId);
    if (!access || !access.isActive) throw unauthorized('Account is not active');

    if (access.mustResetPassword && !RESET_ALLOWED.has(req.originalUrl.split('?')[0])) {
      throw new AppError(403, 'PASSWORD_RESET_REQUIRED', 'Please change your password to continue');
    }

    req.suiteUser = access;
    next();
  } catch (e) {
    next(e);
  }
};
