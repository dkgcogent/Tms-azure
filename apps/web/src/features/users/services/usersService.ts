import type { ApiOk, ModuleRole, SuiteUser } from '@cogent/shared';
import { http, httpData } from '@/lib/http';
import type { CreateUserBody, HrmsEmployeeOption, RolesCatalogue, UpdateUserBody, UserListQuery } from '../types';

export const usersService = {
  list: (q: UserListQuery) => http<ApiOk<SuiteUser[]>>('/api/suite/users', { query: { ...q } }),
  get: (id: number) => httpData<SuiteUser>(`/api/suite/users/${id}`),
  create: (body: CreateUserBody) =>
    httpData<{ user: SuiteUser; tempPassword: string | null }>('/api/suite/users', { method: 'POST', body }),
  update: (id: number, body: UpdateUserBody) => httpData<SuiteUser>(`/api/suite/users/${id}`, { method: 'PATCH', body }),
  setRoles: (id: number, roles: ModuleRole[], hrmsEmployeeId?: number | null) =>
    httpData<SuiteUser>(`/api/suite/users/${id}/roles`, { method: 'PUT', body: { roles, hrmsEmployeeId } }),
  resetPassword: (id: number) => httpData<{ tempPassword: string }>(`/api/suite/users/${id}/reset-password`, { method: 'POST' }),
  /** Admin sets a chosen password (it cannot be read back later). */
  setPassword: (id: number, password: string) =>
    httpData<{ changed: boolean }>(`/api/suite/users/${id}/set-password`, { method: 'POST', body: { password } }),
  rolesCatalogue: () => httpData<RolesCatalogue>('/api/suite/roles'),
  hrmsEmployees: (q: string) => httpData<HrmsEmployeeOption[]>('/api/suite/hrms-employees', { query: { q } }),
};

/** React Query keys for this feature. */
export const usersKeys = {
  all: ['suite', 'users'] as const,
  list: (q: UserListQuery) => ['suite', 'users', q] as const,
  roles: ['suite', 'roles'] as const,
  hrmsEmployees: (q: string) => ['suite', 'hrms-employees', q] as const,
};
