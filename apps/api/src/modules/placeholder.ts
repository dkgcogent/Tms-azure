import { Router } from 'express';

/** Stand-in router until the module's code is moved in (HRMS phase 2, Finance phase 3, TMS phase 4). */
export function placeholderRouter(module: string, phase: number) {
  const r = Router();
  r.all('*', (_req, res) => {
    res.status(501).json({
      success: false,
      error: { code: 'NOT_MIGRATED', message: `${module.toUpperCase()} is moved into the suite in phase ${phase}` },
    });
  });
  return r;
}
