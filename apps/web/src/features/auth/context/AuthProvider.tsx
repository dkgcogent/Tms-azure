import type { MeResponse, ModuleCode } from '@cogent/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { configureHttp } from '@/lib/http';
import { authService } from '../services/authService';

const TOKEN_KEY = 'cogent.token';

/**
 * Legacy localStorage keys the moved modules still read. ONLY this provider writes them (FRONTEND_RULES §4).
 *   HRMS:    authToken, userRole, userName, employeeId   (phase 2)
 *   TMS:     jwt_token, user_role                        (phase 4)
 *   Finance: token, user                                 (phase 3)
 */
const LEGACY_TOKEN_KEYS = ['authToken', 'jwt_token', 'token'];
const LEGACY_OTHER_KEYS = ['userRole', 'userName', 'employeeId', 'user', 'user_role'];

/** Writes the per-module identity keys from /me (values come from the server adapters, never guessed here). */
function writeLegacyIdentity(me: MeResponse | undefined) {
  const set = (k: string, v: string | number | null | undefined) =>
    v === null || v === undefined || v === '' ? localStorage.removeItem(k) : localStorage.setItem(k, String(v));
  const hrms = me?.legacy?.hrms;
  set('userRole', hrms?.role);
  set('userName', hrms ? me?.user.name : undefined);
  set('employeeId', hrms?.employeeId);
}

interface AuthState {
  token: string | null;
  me: MeResponse | undefined;
  loading: boolean;
  login: (login: string, password: string) => Promise<MeResponse['user']>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  hasModule: (m: ModuleCode) => boolean;
  can: (code: string) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

function writeToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    LEGACY_TOKEN_KEYS.forEach((k) => localStorage.setItem(k, token));
  } else {
    [TOKEN_KEY, ...LEGACY_TOKEN_KEYS, ...LEGACY_OTHER_KEYS].forEach((k) => localStorage.removeItem(k));
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const qc = useQueryClient();
  const navigate = useNavigate();

  const clear = useCallback(() => {
    writeToken(null);
    setToken(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    configureHttp({
      getToken: () => localStorage.getItem(TOKEN_KEY),
      onUnauthorized: () => {
        clear();
        navigate('/login', { replace: true, state: { expired: true } });
      },
      onPasswordResetRequired: () => navigate('/change-password', { replace: true }),
    });
    // Moved module code (e.g. HRMS axios interceptors) signals an expired session with this event.
    const onLegacyUnauthorized = () => {
      clear();
      navigate('/login', { replace: true, state: { expired: true } });
    };
    window.addEventListener('cogent:unauthorized', onLegacyUnauthorized);
    return () => window.removeEventListener('cogent:unauthorized', onLegacyUnauthorized);
  }, [clear, navigate]);

  const meQuery = useQuery({
    queryKey: ['suite', 'me', token],
    queryFn: authService.me,
    enabled: !!token,
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    if (meQuery.data) writeLegacyIdentity(meQuery.data);
  }, [meQuery.data]);

  const login = useCallback(async (loginId: string, password: string) => {
    const res = await authService.login(loginId, password);
    writeToken(res.token);
    setToken(res.token);
    await qc.invalidateQueries({ queryKey: ['suite', 'me'] });
    return res.user;
  }, [qc]);

  const logout = useCallback(async () => {
    await authService.logout().catch(() => undefined);
    clear();
    navigate('/login', { replace: true });
  }, [clear, navigate]);

  const refresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['suite', 'me'] });
  }, [qc]);

  const value = useMemo<AuthState>(() => {
    const me = meQuery.data;
    const perms = new Set(me?.permissions ?? []);
    return {
      token,
      me,
      loading: !!token && meQuery.isLoading,
      login,
      logout,
      refresh,
      hasModule: (m) => !!me && (me.superAdmin || me.user.modules.includes(m)),
      can: (code) => !!me && (me.superAdmin || perms.has(code)),
    };
  }, [token, meQuery.data, meQuery.isLoading, login, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** UI visibility only — the server is still the authority. */
export function usePermission(code: string): boolean {
  return useAuth().can(code);
}
