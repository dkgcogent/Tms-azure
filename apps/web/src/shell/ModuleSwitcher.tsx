import { APP_MODULES, MODULE_LABELS, type ModuleCode } from '@cogent/shared';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useOutsideClose } from '@/hooks/useOutsideClose';

export function currentModule(pathname: string): ModuleCode | null {
  const first = pathname.split('/')[1];
  if ((APP_MODULES as readonly string[]).includes(first)) return first as ModuleCode;
  if (first === 'admin') return 'suite';
  return null;
}

export function ModuleSwitcher() {
  const { hasModule } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useOutsideClose(open, () => setOpen(false));
  const active = currentModule(pathname);
  const available = APP_MODULES.filter((m) => hasModule(m));
  if (!available.length) return null;

  return (
    <div className="s-switcher" ref={ref}>
      <button type="button" className="s-switcher__btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="s-switcher__label">{active ? MODULE_LABELS[active] : 'Choose module'}</span>
        <Icon name="chevron" size={16} />
      </button>
      {open && (
        <div className="s-menu" role="menu">
          {available.map((m) => (
            <button
              key={m}
              type="button"
              role="menuitem"
              className={`s-menu__item${m === active ? ' is-active' : ''}`}
              onClick={() => {
                setOpen(false);
                navigate(`/${m}`);
              }}
            >
              {MODULE_LABELS[m]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
