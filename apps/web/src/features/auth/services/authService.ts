import type { LoginResponse, MeResponse } from '@cogent/shared';
import { httpData } from '@/lib/http';

export const authService = {
  login: (login: string, password: string) =>
    httpData<LoginResponse>('/api/auth/login', { method: 'POST', body: { login, password } }),
  me: () => httpData<MeResponse>('/api/auth/me'),
  logout: () => httpData<{ loggedOut: boolean }>('/api/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    httpData<{ changed: boolean }>('/api/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }),
};
