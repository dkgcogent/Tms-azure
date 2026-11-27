import './suite/types';
import cors from 'cors';
import express, { type Express, type RequestHandler, type Router } from 'express';
import helmet from 'helmet';
import { corsOrigins } from './config/env';
import cronRoutes from './cron';
import financeRouter from '../../../modules/finance/backend';
import hrmsRouter, { hrmsUploadsRouter } from '../../../modules/hrms/backend';
import tmsRouter, { tmsPublicFilesRouter, tmsUploadsRouter } from '../../../modules/tms/backend';
import type { AppModuleCode } from './shared';
import { attachModuleUser } from './suite/adapters';
import { auditMiddleware } from './suite/audit/auditMiddleware';
import authRoutes from './suite/auth/authRoutes';
import { errorHandler, forbidden, notFoundHandler } from './suite/errors';
import { legacyAliases } from './suite/legacyAliases';
import { requestContext } from './suite/logger';
import { authenticate } from './suite/rbac/authenticate';
import { guardModule } from './suite/rbac/permissionMap';
import suiteRoutes from './suite/suiteRoutes';

/**
 * Routes that legitimately need large bodies today (HTML payloads for server-side PDF).
 * Everything else is limited to 1 MB (BACKEND_RULES §8). Filled in phase 3.
 */
const LARGE_BODY_ROUTES: RegExp[] = [
  // HRMS accepted 50 MB everywhere (signature images in letters, forms). Kept for its routes only.
  /^\/api\/hrms\//,
  // TMS accepted 50 MB everywhere (base64 images in forms, imports). Kept for its routes only.
  /^\/api\/tms\//,
  // Finance invoicing posts rendered invoice HTML for server-side PDF (legacy route-level 50 MB parser).
  /^\/api\/finance\/invoicing\/?$/,
  /^\/api\/finance\/invoicing\/cndn\/save$/,
];

const smallJson = express.json({ limit: '1mb' });
const largeJson = express.json({ limit: '50mb' });
const smallForm = express.urlencoded({ limit: '1mb', extended: true });
const largeForm = express.urlencoded({ limit: '50mb', extended: true });
const bodyParsers: RequestHandler = (req, res, next) => {
  const large = LARGE_BODY_ROUTES.some((re) => re.test(req.path));
  (large ? largeJson : smallJson)(req, res, (err?: unknown) => {
    if (err) return next(err);
    (large ? largeForm : smallForm)(req, res, next);
  });
};

/** Module access: the user must hold at least one role in the module (or be Super Admin). */
const requireModule =
  (module: AppModuleCode): RequestHandler =>
  (req, _res, next) =>
    req.suiteUser?.modules.includes(module) ? next() : next(forbidden(`You do not have access to ${module.toUpperCase()}`));

/** Which modules have been moved in. Flip to true in the phase that moves the module. */
const MIGRATED: Record<AppModuleCode, boolean> = { hrms: true, finance: true, tms: true };

function mountModule(app: Express, module: AppModuleCode, router: Router) {
  const base = `/api/${module}`;
  if (!MIGRATED[module]) {
    app.use(base, authenticate, requireModule(module), router);
    return;
  }
  // authenticate -> module access -> route permission -> legacy req.user -> audit -> unchanged legacy router
  app.use(base, authenticate, requireModule(module), guardModule(module), attachModuleUser(module), auditMiddleware(module), router);
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestContext);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || corsOrigins.includes(origin)),
      credentials: false,
      exposedHeaders: ['X-Request-Id', 'Deprecation'],
    }),
  );
  app.use(bodyParsers);
  app.use(legacyAliases);

  app.get(['/health', '/api/health'], (_req, res) => {
    res.json({ success: true, data: { status: 'ok', service: 'cogent-suite-api', modules: MIGRATED } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/suite', suiteRoutes);
  app.use('/api/cron', cronRoutes);

  // Public (no login) — same as legacy; see modules/hrms/backend/index.ts. Must be mounted BEFORE the module.
  app.use('/api/hrms/uploads', hrmsUploadsRouter);
  app.use('/api/tms/uploads', tmsUploadsRouter); // old: /uploads (public), see modules/tms/backend/index.ts
  app.use('/api/tms', tmsPublicFilesRouter); // only GET /<entity>/files/:filename (public in the old app)
  mountModule(app, 'hrms', hrmsRouter);
  mountModule(app, 'finance', financeRouter);
  mountModule(app, 'tms', tmsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

const app = createApp();
export default app;
// No app.listen here: Vercel imports this module. Local dev uses src/server.ts.
