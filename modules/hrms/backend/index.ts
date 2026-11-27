// HRMS module router (phase 2). Mounted by apps/api/src/index.ts at /api/hrms behind:
//   authenticate -> requireModule('hrms') -> guardModule('hrms') -> attachModuleUser('hrms') -> auditMiddleware('hrms')
//
// Mirrors HRMS-azure/.../backend-hrms/src/index.ts: same routers, same sub-paths, same order.
//   old: /api/employees/...   ->   new: /api/hrms/employees/...
// Left out on purpose (owned by the suite now):
//   POST /api/auth/login (direct mount) and /api/auth/login in authRoutes -> suite login (/api/auth/login)
//   /api/health, /api/env-check, /api/ping, /api/test-route, '/'      -> suite /health
//   CORS, body parser, request logger, 404 + error handlers            -> suite app
//   ensureCoreTables() at startup (runtime CREATE TABLE + demo-user seed with a known password)
import express, { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { employeeLoginSync } from './employeeLoginSync';
import { hrmsSelfScope } from './selfScope';
import { ASSETS_DIR, UPLOAD_BASE_DIR, getBlobBuffer, routes } from './legacyLoader';

const router = Router();

// ---------- static uploads (unchanged behaviour) ----------
const contentTypeFor = (file: string) => {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.webp') return 'image/webp';
  return undefined;
};

const staticUploads = express.static(UPLOAD_BASE_DIR, {
  setHeaders: (res, filePath) => {
    const ct = contentTypeFor(filePath);
    if (ct) res.setHeader('Content-Type', ct);
    res.setHeader('Cache-Control', 'public, max-age=31536000');
  },
});

// Asset photo fallback: local file, else Azure Blob `assets/<filename>` (same as legacy assetsHandler).
const assetsHandler: express.RequestHandler = async (req, res) => {
  const filename = req.params.filename;
  if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
    return res.status(400).json({ success: false, message: 'Invalid filename' });
  }
  const filePath = path.join(ASSETS_DIR, filename);
  const contentType = contentTypeFor(filename) ?? 'application/octet-stream';
  if (!fs.existsSync(filePath)) {
    try {
      const buffer = await getBlobBuffer(`assets/${filename}`);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      return res.send(buffer);
    } catch {
      return res.status(404).json({ success: false, message: 'File not found' });
    }
  }
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000');
  return res.sendFile(filePath);
};

/**
 * Public uploads router, mounted at /api/hrms/uploads WITHOUT suite auth: browsers load these via <img src>,
 * which cannot send the Authorization header, and they were public in the legacy app too.
 * ⚠ Same exposure as before; moving to short-lived SAS URLs is listed in docs/CLEANUP_PROPOSALS.md.
 */
export const hrmsUploadsRouter = Router();
hrmsUploadsRouter.get('/assets/:filename', assetsHandler);
hrmsUploadsRouter.use('/', staticUploads);
// File not found: legacy HRMS 404 body (otherwise it would fall through to the authenticated /api/hrms mount -> 401).
hrmsUploadsRouter.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}. Please check the route and ensure the backend server is running correctly.`,
  });
});

// ---------- routers (same order as legacy index.ts) ----------
// Data isolation: Employee = own records, Manager = own department, HR/Admin = all (see selfScope.ts).
router.use(hrmsSelfScope);
router.use('/dashboard', routes.dashboard);
router.use('/auth', routes.auth); // only GET /auth/me is reachable; POST /auth/login is not in the permission map
router.use('/master-data', routes.masterData);
// Suite hook: replace HRMS's default 'password123' login with a linked suite account (see employeeLoginSync.ts).
router.post(['/employees', '/employees/create'], employeeLoginSync);
router.use('/employees', routes.employee);
router.use('/assets', routes.asset);
router.use('/attendance', routes.attendance);
router.use('/admin/attendance', routes.adminAttendance);
router.use('/benefits', routes.benefits);
router.use('/communication', routes.communication);
router.use('/documents', routes.document);
router.use('/expenses', routes.expense);
router.use('/leave', routes.leave);
router.use('/payroll', routes.payroll);
router.use('/performance', routes.performance);
router.use('/policies', routes.policy);
router.use('/recruitment', routes.recruitment);
router.use('/training', routes.training);
router.use('/pdf', routes.pdf);
router.use('/csv-export', routes.csvExport);
router.use('/tasks', routes.task);
router.use('/kra', routes.kra);
router.use('/promotions', routes.promotion);
router.use('/awards', routes.award);
router.use('/compliance', routes.compliance);
router.use('/cards', routes.card);
router.use('/offer-letters', routes.offerLetter);
router.use('/appointment-letters', routes.appointmentLetter);

// Legacy 404 body for unmatched HRMS API routes.
router.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}. Please check the route and ensure the backend server is running correctly.`,
  });
});

// Legacy error body (the suite's error handler would change the response shape).
router.use(((err, req, res, _next) => {
  console.error(`[HRMS Error] ${req.method} ${req.originalUrl}:`, err?.message ?? err);
  if (!res.headersSent) {
    res.status(500).json({ success: false, message: 'Internal Server Error', error: err?.message });
  }
}) as express.ErrorRequestHandler);

export default router;
