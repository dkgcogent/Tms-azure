import crypto from 'crypto';
import { Router, type RequestHandler } from 'express';
import { env } from '../config/env';
import { AppError, asyncHandler } from '../suite/errors';
import { logger } from '../suite/logger';
import { notificationService } from '../../../../modules/tms/backend';

/**
 * Vercel Cron targets. Vercel calls them with `Authorization: Bearer ${CRON_SECRET}`.
 * Jobs must be safe to run twice. Schedules live in vercel.json "crons" (added when a job goes live).
 */
const requireCronSecret: RequestHandler = (req, _res, next) => {
  const expected = env.CRON_SECRET;
  const got = (req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const ok =
    !!expected && got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  next(ok ? undefined : new AppError(401, 'UNAUTHORIZED', 'Invalid cron secret'));
};

const router = Router();
router.use(requireCronSecret);

// TMS expiry check = legacy NotificationService.checkExpiries() (sends email / SMS / WhatsApp alerts).
// The old app defined a daily node-cron job ('0 9 * * *') but NEVER started it, so it is NOT scheduled here either:
// no 'crons' entry in vercel.json until the owner decides to turn it on (would be NEW behaviour). Callable on demand.
router.get(
  '/tms-expiry-check',
  asyncHandler(async (_req, res) => {
    logger.info('cron_start', { job: 'tms-expiry-check' });
    const alerts = await notificationService.checkExpiries();
    logger.info('cron_done', { job: 'tms-expiry-check', alerts: Array.isArray(alerts) ? alerts.length : 0 });
    res.json({ success: true, data: { alerts: Array.isArray(alerts) ? alerts.length : 0 } });
  }),
);

export default router;
