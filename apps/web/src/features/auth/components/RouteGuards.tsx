import type { ModuleCode } from '@cogent/shared';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { FullPageSpinner } from '@/components/ui';
import { useAuth } from '../context/AuthProvider';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { token, me, loading } = useAuth();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (loading || !me) return <FullPageSpinner label="Loading your workspace…" />;
  if (me.user.mustResetPassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return <>{children}</>;
}

export function RequireModule({ code, children }: { code: ModuleCode; children: ReactNode }) {
  const { hasModule } = useAuth();
  return hasModule(code) ? <>{children}</> : <Navigate to="/403" replace />;
}

export function RequirePermission({ code, children }: { code: string | string[]; children: ReactNode }) {
  const { can } = useAuth();
  const codes = Array.isArray(code) ? code : [code];
  return codes.some(can) ? <>{children}</> : <Navigate to="/403" replace />;
}
