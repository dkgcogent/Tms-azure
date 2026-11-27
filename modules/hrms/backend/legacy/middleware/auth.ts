// SUITE CHANGE (phase 2): HRMS no longer verifies its own JWT.
// The suite mount (apps/api/src/index.ts) already ran, in order:
//   authenticate (suite JWT + DB-loaded permissions) -> requireModule('hrms') -> guardModule('hrms')
//   -> attachModuleUser('hrms'), which sets req.user to exactly this AuthUser shape from hrms_users via user_id_map.
// So authenticateToken only checks that req.user is present. authorizeRoles is UNCHANGED.
import { Request, Response, NextFunction } from 'express';

export interface AuthUser {
  id: number;
  username: string;
  role: 'employee' | 'hr' | 'admin';
  departmentId?: number | null;
  employeeId?: number | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export async function authenticateToken(req: Request, res: Response, next: NextFunction) {
  // Same 401 body the old middleware returned when no valid session exists.
  if (!req.user || typeof req.user.id !== 'number') {
    return res.status(401).json({ success: false, message: 'Unauthorized: missing token' });
  }
  next();
}

export function authorizeRoles(...allowedRoles: Array<AuthUser['role']>) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: insufficient role' });
    }
    next();
  };
}
