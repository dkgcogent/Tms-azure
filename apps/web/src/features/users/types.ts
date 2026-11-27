import type { ModuleCode, ModuleRole } from '@cogent/shared';

export interface RolesCatalogue {
  modules: Array<{ code: ModuleCode; label: string }>;
  roles: Array<{ id: number; name: string }>;
  assignable: Record<ModuleCode, Array<{ name: string; code: string }>>;
}

export interface HrmsEmployeeOption {
  id: number;
  code: string;
  name: string;
  email: string | null;
  hasLogin: boolean;
}

export interface UserListQuery {
  q?: string;
  module?: ModuleCode | '';
  active?: 'true' | 'false' | '';
  page: number;
  pageSize: number;
}

export interface CreateUserBody {
  email: string;
  username?: string | null;
  fullName: string;
  mobile?: string | null;
  roles: ModuleRole[];
  hrmsEmployeeId?: number | null;
}

export type UpdateUserBody = Partial<{ fullName: string; mobile: string | null; username: string | null; isActive: boolean }>;
