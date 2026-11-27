// Finance module router (phase 3). Mounted by apps/api/src/index.ts at /api/finance behind:
//   authenticate -> requireModule('finance') -> guardModule('finance') -> attachModuleUser('finance') -> auditMiddleware('finance')
//
// Mirrors Finance-azure/finance_backend/src/app.ts: same routers, same sub-paths, same order.
//   old: /api/budget/...   ->   new: /api/finance/budget/...
// Left out on purpose (owned by the suite now):
//   /api/auth/login + /api/auth/register (incl. the hard-coded admin@finance.com / employee@finance.com
//   fallback login)                                   -> suite login (/api/auth/login), users via Users & access
//   /health                                           -> suite /health
//   cors(), 50 MB body parsers, string-body JSON.parse -> suite app (50 MB kept for invoicing routes only)
import express, { Router } from 'express';
import { routes } from './legacyLoader';

const router = Router();

// Legacy: a body sent as text/plain JSON was parsed again. Kept for Finance routes only.
router.use((req, _res, next) => {
  if (typeof req.body === 'string') {
    try {
      req.body = JSON.parse(req.body);
    } catch {
      /* unchanged: ignore */
    }
  }
  next();
});

router.use('/budget', routes.budget);
router.use('/actuals', routes.actuals);
router.use('/invoicing', routes.invoicing);
router.use('/vendors', routes.vendors);
router.use('/imprests', routes.imprests);
router.use('/salaries', routes.salaries);

// Legacy error body: { message } with the error's status (Finance's global error handler, unchanged).
router.use(((err, _req, res, _next) => {
  console.error('Unhandled API Error:', err);
  const status = err?.status || err?.statusCode || 500;
  const message = typeof err?.message === 'string' ? err.message : err?.error || 'Internal Server Error';
  if (!res.headersSent) res.status(status).json({ message });
}) as express.ErrorRequestHandler);

export default router;
