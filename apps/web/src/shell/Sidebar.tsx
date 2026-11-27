import { NavLink } from 'react-router-dom';
import { Icon } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { MENU, type MenuItem } from './menu';

function SidebarNav({ onNavigate }: { onNavigate: () => void }) {
  const { hasModule, can } = useAuth();
  const visible = (i: MenuItem) => !i.permission || (Array.isArray(i.permission) ? i.permission.some(can) : can(i.permission));

  return (
    <nav className="s-sidebar__nav" aria-label="Main">
      {MENU.filter((s) => s.module === 'home' || hasModule(s.module)).map((section) => {
        const items = section.items.filter(visible);
        if (!items.length) return null;
        return (
          <div key={section.module} className="s-navsec">
            {section.title && <div className="s-navsec__title">{section.title}</div>}
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end} className="s-navlink" onClick={onNavigate}>
                <Icon name={i.icon} />
                <span>{i.label}</span>
              </NavLink>
            ))}
          </div>
        );
      })}
    </nav>
  );
}

/** Fixed sidebar on desktop; slide-in drawer below 768px. */
export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      <aside className={`s-sidebar${open ? ' is-open' : ''}`} aria-label="Sidebar">
        <div className="s-sidebar__top">
          <span className="s-brand__name">Menu</span>
          <button type="button" className="s-iconbtn" aria-label="Close menu" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <SidebarNav onNavigate={onClose} />
      </aside>
      {open && <div className="s-scrim" onClick={onClose} aria-hidden="true" />}
    </>
  );
}
