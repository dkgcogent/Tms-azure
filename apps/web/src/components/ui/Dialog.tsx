import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'sm';
  /** Ask before closing (e.g. unsaved changes). */
  confirmClose?: () => boolean;
}

/** Accessible modal: focus is trapped inside, Esc and backdrop close it, focus returns to the opener. */
export function Dialog({ title, onClose, children, footer, size = 'md', confirmClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const tryClose = () => {
    if (!confirmClose || confirmClose()) onClose();
  };

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const first = node?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    first?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        tryClose();
      }
      if (e.key === 'Tab' && node) {
        const focusable = Array.from(
          node.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'),
        );
        if (!focusable.length) return;
        const [f, l] = [focusable[0], focusable[focusable.length - 1]];
        if (e.shiftKey && document.activeElement === f) { e.preventDefault(); l.focus(); }
        else if (!e.shiftKey && document.activeElement === l) { e.preventDefault(); f.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="s-dialog-backdrop" onMouseDown={(e) => e.target === e.currentTarget && tryClose()}>
      <div ref={ref} className={`s-dialog${size === 'sm' ? ' s-dialog--sm' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="s-dialog__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="s-iconbtn" aria-label="Close" data-close onClick={tryClose}>×</button>
        </div>
        <div className="s-dialog__body">{children}</div>
        {footer && <div className="s-dialog__foot">{footer}</div>}
      </div>
    </div>
  );
}

