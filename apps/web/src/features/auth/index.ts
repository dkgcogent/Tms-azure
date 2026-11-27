// Public surface of the auth feature. Other features import from '@/features/auth' only.
export { RequireAuth, RequireModule, RequirePermission } from './components/RouteGuards';
export { AuthProvider, useAuth, usePermission } from './context/AuthProvider';
export { ChangePasswordPage } from './pages/ChangePasswordPage';
export { LoginPage } from './pages/LoginPage';
