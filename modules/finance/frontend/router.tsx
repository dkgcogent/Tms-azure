// Finance router shim. Every file in modules/finance/frontend/legacy imports '@finance/router' instead of 'react-router-dom'
// (one mechanical import rewrite). It re-exports React Router and overrides the APIs Finance uses so the
// moved code keeps working unchanged under /finance:
//   navigate('/employees') / <Navigate to="/dashboard"> / <Link to="/x">  ->  /finance/employees, /finance/dashboard, /finance/x
//   useLocation().pathname for /finance/employees                            ->  '/employees' (sidebar highlighting)
//   '/login' and paths already under /finance are left alone (the suite owns login).
import { forwardRef, useCallback, useMemo } from 'react';
import * as RR from 'react-router-dom';

export * from 'react-router-dom';

export const FINANCE_BASE = '/finance';
const PASS_THROUGH = /^\/(login|change-password|dashboard-suite)(\/|$|\?)/;

/** Maps an Finance-absolute path to the suite path. Relative paths are untouched. */
export function toSuitePath(path: string): string {
  if (!path.startsWith('/')) return path;
  if (path === FINANCE_BASE || path.startsWith(`${FINANCE_BASE}/`) || path.startsWith(`${FINANCE_BASE}?`)) return path;
  if (PASS_THROUGH.test(path)) return path;
  return path === '/' ? FINANCE_BASE : `${FINANCE_BASE}${path}`;
}

/** Inverse of toSuitePath for pathnames read by Finance code. */
export function fromSuitePath(pathname: string): string {
  if (pathname === FINANCE_BASE) return '/';
  return pathname.startsWith(`${FINANCE_BASE}/`) ? pathname.slice(FINANCE_BASE.length) : pathname;
}

export function mapTo(to: RR.To): RR.To {
  if (typeof to === 'string') return toSuitePath(to);
  return to.pathname ? { ...to, pathname: toSuitePath(to.pathname) } : to;
}

export function useNavigate(): RR.NavigateFunction {
  const navigate = RR.useNavigate();
  return useCallback(
    ((to: RR.To | number, options?: RR.NavigateOptions) =>
      typeof to === 'number' ? navigate(to) : navigate(mapTo(to), options)) as RR.NavigateFunction,
    [navigate],
  );
}

export function useLocation(): RR.Location {
  const location = RR.useLocation();
  return useMemo(() => ({ ...location, pathname: fromSuitePath(location.pathname) }), [location]);
}

export function Navigate(props: RR.NavigateProps) {
  return <RR.Navigate {...props} to={mapTo(props.to)} />;
}

export const Link = forwardRef<HTMLAnchorElement, RR.LinkProps>(function FinanceLink(props, ref) {
  return <RR.Link ref={ref} {...props} to={mapTo(props.to)} />;
});

export const NavLink = forwardRef<HTMLAnchorElement, RR.NavLinkProps>(function FinanceNavLink(props, ref) {
  return <RR.NavLink ref={ref} {...props} to={mapTo(props.to)} />;
});
