import type { ModuleCode } from '@cogent/shared';

/**
 * Permission-driven sidebar. Items are keyed by permission codes from packages/shared (FRONTEND_RULES §4).
 * Each module's own menu entries are added in its phase (2 HRMS, 3 Finance, 4 TMS).
 */
export interface MenuItem {
  label: string;
  to: string;
  icon: string; // key into shell/icons
  permission?: string | string[];
  end?: boolean;
}

export interface MenuSection {
  module: ModuleCode | 'home';
  title: string;
  items: MenuItem[];
}

export const MENU: MenuSection[] = [
  { module: 'home', title: '', items: [{ label: 'Dashboard', to: '/dashboard', icon: 'grid', end: true }] },
  { module: 'tms', title: 'Transport', items: [{ label: 'TMS home', to: '/tms', icon: 'truck', end: true }] },
  { module: 'hrms', title: 'People', items: [{ label: 'HRMS home', to: '/hrms', icon: 'users', end: true }] },
  { module: 'finance', title: 'Finance', items: [{ label: 'Finance home', to: '/finance', icon: 'rupee', end: true }] },
  {
    module: 'suite',
    title: 'Administration',
    items: [
      { label: 'Users & access', to: '/admin/users', icon: 'shield', permission: 'suite.user.view' },
      { label: 'Audit log', to: '/admin/audit', icon: 'list', permission: 'suite.audit.view' },
    ],
  },
];
