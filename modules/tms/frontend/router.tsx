// TMS router shim. Every file in modules/tms/frontend/legacy imports '@tms/router' instead of 'react-router-dom'
// (one mechanical import rewrite). It re-exports React Router and overrides the APIs TMS uses so the
// moved code keeps working unchanged under /tms:
//   navigate('/employees') / <Navigate to="/dashboard"> / <Link to="/x">  ->  /tms/employees, /tms/dashboard, /tms/x
//   useLocation().pathname for /tms/employees                            ->  '/employees' (sidebar highlighting)
//   '/login' and paths already under /tms are left alone (the suite owns login).
import { forwardRef, useCallback, useMemo } from 'react';
import * as RR from 'react-router-dom';

export * from 'react-router-dom';

export const TMS_BASE = '/tms';
const PASS_THROUGH = /^\/(login|change-password|dashboard-suite)(\/|$|\?)/;

/** Maps an TMS-absolute path to the suite path. Relative paths are untouched. */
export function toSuitePath(path: string): string {
  if (!path.startsWith('/')) return path;
  if (path === TMS_BASE || path.startsWith(`${TMS_BASE}/`) || path.startsWith(`${TMS_BASE}?`)) return path;
  if (PASS_THROUGH.test(path)) return path;
  return path === '/' ? TMS_BASE : `${TMS_BASE}${path}`;
}

/** Inverse of toSuitePath for pathnames read by TMS code. */
export function fromSuitePath(pathname: string): string {
  if (pathname === TMS_BASE) return '/';
  return pathname.startsWith(`${TMS_BASE}/`) ? pathname.slice(TMS_BASE.length) : pathname;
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

export const Link = forwardRef<HTMLAnchorElement, RR.LinkProps>(function TmsLink(props, ref) {
  return <RR.Link ref={ref} {...props} to={mapTo(props.to)} />;
});

export const NavLink = forwardRef<HTMLAnchorElement, RR.NavLinkProps>(function TmsNavLink(props, ref) {
  return <RR.NavLink ref={ref} {...props} to={mapTo(props.to)} />;
});
