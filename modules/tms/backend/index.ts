// TMS module router (phase 4). Mounted by apps/api/src/index.ts at /api/tms behind:
//   authenticate -> requireModule('tms') -> guardModule('tms') -> attachModuleUser('tms') -> auditMiddleware('tms')
//
// Mirrors Tms-azure/server.js: same 26 route factories, same sub-paths, same order, same pool options.
//   old: /api/customers/...   ->   new: /api/tms/customers/...
// Left out on purpose (owned by the suite now):
//   /api/auth (login/register/verify, bcrypt + 'your-secret-key-here' fallback) -> suite login
//   /api/health                                         -> suite /health
//   cors(), 50 MB body parsers                          -> suite app (50 MB kept for /api/tms/* only)
//   process.on(...) handlers, app.listen, SIGTERM pool.end, backend_errors.log file writes (read-only FS on Vercel)
// The node-cron expiry job was defined but never started in the old app (startScheduledJob() is never called);
// the suite keeps it OFF too. /api/cron/tms-expiry-check can run it on demand (see apps/api/src/cron).
import express, { Router } from 'express';
import mysql from 'mysql2/promise';
import { env } from '../../../apps/api/src/config/env';
import { sslConfig } from '../../../apps/api/src/config/db';
import { NotificationService, factories as F, uploadsManager } from './legacyLoader';

// Same options as server.js dbConfig. Credentials from the suite env (no 'root' / '' / 'transportation_management' fallbacks).
const isAzure = env.DB_HOST.includes('azure.com');
export const tmsPool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  ssl: sslConfig() ?? (isAzure ? { rejectUnauthorized: false } : undefined),
  charset: 'utf8mb4',
  insecureAuth: true,
});

export const notificationService = new NotificationService(tmsPool);

/**
 * Public uploads router, mounted at /api/tms/uploads WITHOUT suite auth (old: /uploads, also public, because
 * <img src> cannot send a token). Same no-cache headers. Same exposure as before -> listed in CLEANUP_PROPOSALS.
 */
export const tmsUploadsRouter = Router();
tmsUploadsRouter.use(
  express.static(uploadsManager.getBaseUploadPath(), {
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    },
  }),
);
// File not found: legacy 404 body (otherwise the request would fall through to the authenticated /api/tms mount -> 401).
tmsUploadsRouter.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

const router = Router();
const pool = tmsPool;

router.use('/customers', F.customers(pool));
router.use('/vendors', F.vendors(pool));
router.use('/vehicles', F.vehicles(pool));
router.use('/drivers', F.drivers(pool));
router.use('/projects', F.projects(pool));
router.use('/dashboard', F.dashboard(pool));
router.use('/transactions', F.transactions(pool));
router.use('/fixed-transactions', F.fixedTransactions(pool));
router.use('/adhoc-transactions', F.adhocTransactions(pool));
router.use('/daily-vehicle-transactions', F.dailyVehicleTransactions(pool));
router.use('/billing', F.billing(pool));
router.use('/reports', F.reports(pool));
router.use('/locations', F.locations(pool));
router.use('/pincode', F.pincode(pool));
router.use('/ifsc', F.ifsc(pool));
router.use('/payments', F.payments(pool));
router.use('/notifications', F.notifications(pool, notificationService));
router.use('/export', F.export(pool));
router.use('/import', F.import(pool));
router.use('/rates', F.rates(pool));
router.use('/vehicle-project-linking', F.vehicleProjectLinking(pool));
router.use('/vehicle-relationships', F.vehicleRelationships(pool));
router.use('/sas-upload', F.sasUpload());
router.use('/customer-commercials', F.customerCommercials(pool));
router.use('/vendor-commercials', F.vendorCommercials(pool));
router.use('/employees', F.employees(pool));

// Legacy error body (unchanged shape). The old handler also appended to backend_errors.log; logged to console instead.
router.use(((err, _req, res, _next) => {
  console.error('Error:', err);
  if (!res.headersSent) res.status(500).json({ error: 'Internal server error', message: err?.message });
}) as express.ErrorRequestHandler);

// Legacy 404 body for unmatched TMS API routes.
router.use((req, res) => {
  res.status(404).json({ error: 'Route not found', path: req.originalUrl });
});

/**
 * Public document downloads, mounted at /api/tms BEFORE the authenticated module mount.
 * The TMS screens open documents with window.open(url) / <a href>, which cannot send a token, and these
 * GET /<entity>/files/:filename routes were public in the old app. Only these 5 GETs are public; they go to the
 * unchanged TMS router. Same exposure as before -> listed in CLEANUP_PROPOSALS (move to short-lived SAS links).
 */
const PUBLIC_FILE = /^\/(customers|vendors|vehicles|drivers|daily-vehicle-transactions)\/files\/[^/]+$/;
export const tmsPublicFilesRouter = Router();
tmsPublicFilesRouter.get(PUBLIC_FILE, (req, res, next) => router(req, res, next));

export default router;
