import type { ReactNode } from 'react';

interface Props {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: 'default' | 'error';
  /** Render without the dashed border, e.g. inside a table cell. */
  bare?: boolean;
  as?: 'h1' | 'h2';
}

/** Empty, error and "not available" states (FRONTEND_RULES §7). */
export function EmptyState({ title, children, action, tone = 'default', bare, as: Heading = 'h2' }: Props) {
  const cls = ['s-state', tone === 'error' && 's-state--error', bare && 's-state--bare'].filter(Boolean).join(' ');
  return (
    <div className={cls} role={tone === 'error' ? 'alert' : undefined}>
      <Heading>{title}</Heading>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
