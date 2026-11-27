import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui';
import { ModuleSwitcher } from './ModuleSwitcher';
import { UserMenu } from './UserMenu';

export function Header({ drawerOpen, onOpenDrawer }: { drawerOpen: boolean; onOpenDrawer: () => void }) {
  return (
    <header className="s-header">
      <button type="button" className="s-iconbtn s-header__burger" aria-label="Open menu" aria-expanded={drawerOpen} onClick={onOpenDrawer}>
        <Icon name="menu" size={22} />
      </button>
      <Link to="/dashboard" className="s-brand" aria-label="Cogent Suite home">
        <span className="s-brand__mark" aria-hidden="true">C</span>
        <span className="s-brand__name">Cogent Suite</span>
      </Link>
      <ModuleSwitcher />
      <div className="s-header__spacer" />
      <UserMenu />
    </header>
  );
}
