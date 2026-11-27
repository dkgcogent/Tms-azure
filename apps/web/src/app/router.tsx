import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary, FullPageSpinner } from '@/components/ui';
import { ChangePasswordPage, LoginPage, RequireAuth, RequireModule, RequirePermission } from '@/features/auth';
import { DashboardPage } from '@/features/dashboard';
import { ForbiddenPage, NotFoundPage } from '@/features/errors';
import { AppShell } from '@/shell/AppShell';

// Each module and each admin area is its own lazy chunk; the shell never imports module code directly.
const TmsModule = lazy(() => import('@modules/tms/frontend'));
const HrmsModule = lazy(() => import('@modules/hrms/frontend'));
const FinanceModule = lazy(() => import('@modules/finance/frontend'));
const UsersPage = lazy(() => import('@/features/users/pages/UsersPage'));
const AuditPage = lazy(() => import('@/features/audit/pages/AuditPage'));

function Lazy({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ErrorBoundary label={label}>
      <Suspense fallback={<FullPageSpinner label={`Loading ${label}…`} />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/change-password" element={<RequireAuth><ChangePasswordPage /></RequireAuth>} />

      <Route element={<RequireAuth><AppShell /></RequireAuth>}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />

        <Route path="/tms/*" element={<RequireModule code="tms"><Lazy label="TMS"><TmsModule /></Lazy></RequireModule>} />
        <Route path="/hrms/*" element={<RequireModule code="hrms"><Lazy label="HRMS"><HrmsModule /></Lazy></RequireModule>} />
        <Route path="/finance/*" element={<RequireModule code="finance"><Lazy label="Finance"><FinanceModule /></Lazy></RequireModule>} />

        <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
        <Route
          path="/admin/users"
          element={<RequirePermission code="suite.user.view"><Lazy label="Users"><UsersPage /></Lazy></RequirePermission>}
        />
        <Route
          path="/admin/audit"
          element={<RequirePermission code="suite.audit.view"><Lazy label="Audit log"><AuditPage /></Lazy></RequirePermission>}
        />

        <Route path="/403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
