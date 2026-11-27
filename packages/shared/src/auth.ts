import type { ModuleCode } from './modules';

/** JWT payload issued by POST /api/auth/login. No permissions and no PII beyond the display name. */
export interface SuiteTokenPayload {
  userId: number;
  name: string;
  modules: ModuleCode[];
  roles: string[]; // display codes, e.g. 'HRMS_ADMIN', 'SUPER_ADMIN'
}

export interface ModuleRole {
  module: ModuleCode;
  role: string; // roles.name
}

export interface SuiteUser {
  id: number;
  email: string;
  username: string | null;
  name: string;
  mobile: string | null;
  isActive: boolean;
  mustResetPassword: boolean;
  lastLoginAt: string | null;
  modules: ModuleCode[];
  roles: ModuleRole[];
}

/** What each moved module's old code expects about the current user (built by the server adapters). */
export interface LegacyIdentity {
  tms?: { userId: number; role: string };
  finance?: { id: number; role: 'admin' | 'employee' };
  hrms?: { id: number; username: string; role: 'admin' | 'hr' | 'manager' | 'employee'; employeeId: number | null; departmentId: number | null };
}

export interface MeResponse {
  user: SuiteUser;
  roleCodes: string[];
  permissions: string[];
  superAdmin: boolean;
  legacy: LegacyIdentity;
}

export interface LoginResponse {
  token: string;
  user: SuiteUser;
}

export interface ApiError {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export interface ApiOk<T> {
  success: true;
  data: T;
  meta?: { page: number; pageSize: number; total: number };
}
