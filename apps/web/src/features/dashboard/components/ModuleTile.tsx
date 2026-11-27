import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui';

interface Props {
  to: string;
  icon: string;
  title: string;
  text: string;
  footer?: string;
  muted?: boolean;
}

export function ModuleTile({ to, icon, title, text, footer, muted }: Props) {
  return (
    <Link to={to} className={`s-tile${muted ? ' s-tile--muted' : ''}`}>
      <span className="s-tile__icon" aria-hidden="true"><Icon name={icon} size={24} /></span>
      <span className="s-tile__title">{title}</span>
      <span className="s-tile__text">{text}</span>
      {footer && <span className="s-tile__roles">{footer}</span>}
    </Link>
  );
}
