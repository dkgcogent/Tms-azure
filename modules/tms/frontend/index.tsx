// TMS module entry — loaded lazily by apps/web/src/app/router.tsx at /tms/*.
// Everything TMS (frontend) lives under modules/tms/frontend. It must not import from modules/hrms or modules/finance.
//
// Same as the old Tms-azure/src/main.jsx (index.css + App), minus BrowserRouter (the suite owns the router).
// All TMS CSS is scoped under .mod-tms at build time (postcss-prefix-selector, see apps/web/postcss.config.cjs).
import './authBridge'; // MUST stay first: patches axios/fetch before any TMS code is evaluated
import { useAuth } from '@/features/auth';
import TmsApp, { setSession } from '@tms/legacy/AppRoutes';
import '@tms/legacy/index.css';
import './styles/suite-layout.css';

export default function TmsModule() {
  const suite = useAuth();
  const tms = suite.me?.legacy?.tms;
  // Hand the suite session to the TMS authService before its screens render.
  setSession(
    suite.token && suite.me && tms
      ? {
          token: suite.token,
          user: { UserID: tms.userId, id: tms.userId, username: suite.me.user.name, email: suite.me.user.email, role: tms.role },
          logout: () => void suite.logout(),
        }
      : null,
  );
  return (
    <div className="mod-tms">
      <TmsApp />
    </div>
  );
}
