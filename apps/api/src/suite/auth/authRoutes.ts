import { Router } from 'express';
import { z } from 'zod';
import { auditContext, writeAudit } from '../audit/auditService';
import { asyncHandler, validate } from '../errors';
import { authenticate } from '../rbac/authenticate';
import { meResponse } from '../users/userService';
import { changePassword, login } from './authService';
import { passwordPolicy } from './passwords';
import { checkLoginRate, clearLoginRate } from './rateLimit';

const router = Router();

const loginSchema = z.object({
  login: z.string().trim().min(1, 'Enter your email or username').max(255),
  password: z.string().min(1, 'Enter your password').max(128),
});

router.post(
  '/login',
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const ctx = auditContext(req);
    const ip = ctx.ip ?? 'unknown';
    checkLoginRate(ip, req.body.login);
    const result = await login(req.body.login, req.body.password, ctx);
    clearLoginRate(ip, req.body.login);
    res.json({ success: true, data: result });
  }),
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ success: true, data: await meResponse(req.suiteUser!) });
  }),
);

router.post(
  '/change-password',
  authenticate,
  validate({ body: z.object({ currentPassword: z.string().min(1).max(128), newPassword: passwordPolicy }) }),
  asyncHandler(async (req, res) => {
    await changePassword(req.suiteUser!.id, req.body.currentPassword, req.body.newPassword, auditContext(req));
    res.json({ success: true, data: { changed: true } });
  }),
);

// Tokens are stateless; logout is recorded for the audit trail and the client drops the token.
router.post(
  '/logout',
  authenticate,
  asyncHandler(async (req, res) => {
    await writeAudit({ ...auditContext(req), module: 'suite', action: 'logout', entity: 'auth', entityId: req.suiteUser!.id });
    res.json({ success: true, data: { loggedOut: true } });
  }),
);

export default router;
