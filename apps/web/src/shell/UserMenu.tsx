import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useOutsideClose } from '@/hooks/useOutsideClose';

function initialsOf(name: string) {
  return name.split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
}

export function UserMenu() {
  const { me, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  if (!me) return null;

  return (
    <div className="s-usermenu" ref={ref}>
      <button type="button" className="s-avatar" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen((o) => !o)}>
        {initialsOf(me.user.name)}
      </button>
      {open && (
        <div className="s-menu s-menu--right" role="menu">
          <div className="s-menu__head">
            <strong>{me.user.name}</strong>
            <span>{me.user.email}</span>
            <span className="s-menu__roles">{me.superAdmin ? 'Super Admin' : me.roleCodes.join(' · ') || 'No roles'}</span>
          </div>
          <Link to="/change-password" role="menuitem" className="s-menu__item" onClick={() => setOpen(false)}>
            <Icon name="key" size={16} /> Change password
          </Link>
          <button type="button" role="menuitem" className="s-menu__item" onClick={() => void logout()}>
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
