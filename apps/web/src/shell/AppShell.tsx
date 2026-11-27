import { APP_MODULES } from '@cogent/shared';
import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

/**
 * Suite layout: header + permission-driven sidebar + routed page.
 * On module pages (/tms, /hrms, /finance) the module brings its own navigation, so the suite sidebar becomes
 * a drawer opened from the header menu button (no double sidebar).
 */
export function AppShell() {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  const inModule = (APP_MODULES as readonly string[]).includes(pathname.split('/')[1] ?? '');

  useEffect(() => setDrawer(false), [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);

  return (
    <div className={`suite-shell${inModule ? ' suite-shell--module' : ''}`}>
      <Header drawerOpen={drawer} onOpenDrawer={() => setDrawer(true)} />
      <div className="s-body">
        <Sidebar open={drawer} onClose={() => setDrawer(false)} />
        <main className="s-main" id="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
