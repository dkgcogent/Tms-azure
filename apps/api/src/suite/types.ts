import type { ModuleCode, ModuleRole } from '../shared';

export interface LegacyIds {
  /** users.id (shared by TMS and Finance) */
  users?: number;
  /** hrms_users.id */
  hrms_users?: number;
}

export interface SuiteAccess {
  id: number;
  email: string;
  username: string | null;
  name: string;
  isActive: boolean;
  mustResetPassword: boolean;
  superAdmin: boolean;
  roles: ModuleRole[];
  roleCodes: string[];
  modules: ModuleCode[];
  permissions: Set<string>;
  legacy: Partial<Record<ModuleCode, LegacyIds>>;
  loadedAt: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by authenticate(). The suite identity; never trust anything from the request body for this. */
      suiteUser?: SuiteAccess;
      /** Module the request was routed to (set at mount). */
      suiteModule?: ModuleCode;
    }
  }
}

export {};
