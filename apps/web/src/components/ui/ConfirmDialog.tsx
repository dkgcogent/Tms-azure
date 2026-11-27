import type { ReactNode } from 'react';
import { Dialog } from './Dialog';

interface Props {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmation dialog that names the item (FRONTEND_RULES §7). */
export function ConfirmDialog({ title, message, confirmLabel, danger, busy, onConfirm, onCancel }: Props) {
  return (
    <Dialog
      title={title}
      size="sm"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="s-btn s-btn--ghost" onClick={onCancel}>Cancel</button>
          <button type="button" className={`s-btn ${danger ? 's-btn--danger' : 's-btn--primary'}`} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="s-dialog__text">{message}</p>
    </Dialog>
  );
}
