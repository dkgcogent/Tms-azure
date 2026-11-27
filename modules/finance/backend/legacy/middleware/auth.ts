// SUITE CHANGE (phase 3): Finance no longer verifies its own JWT (and the 'supersecretkey' fallback is gone).
// The suite mount (apps/api/src/index.ts) already ran, in order:
//   authenticate (suite JWT + DB-loaded permissions) -> requireModule('finance') -> guardModule('finance')
//   -> attachModuleUser('finance'), which sets req.user = { id, email, role } with id = the old users.id
//      (via user_id_map), so employee_imprests.user_id etc. keep receiving the same ids.
// So authenticateToken only checks that req.user is present. Interface and 401 body are unchanged.
import { Request, Response, NextFunction } from 'express';

export interface AuthenticatedRequest extends Request {
  user?: { id: number; email: string; role?: string };
}

export const authenticateToken = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user || typeof req.user.id !== 'number') {
    return res.status(401).json({ message: 'Access Token Required' });
  }
  next();
};
