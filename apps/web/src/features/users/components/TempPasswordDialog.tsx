import { Dialog, useToast } from '@/components/ui';

/** Shows a generated temporary password exactly once. */
export function TempPasswordDialog({ password, onClose }: { password: string; onClose: () => void }) {
  const toast = useToast();
  return (
    <Dialog
      title="Temporary password"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="s-btn" onClick={() => void navigator.clipboard?.writeText(password).then(() => toast.success('Copied'))}>
            Copy
          </button>
          <button type="button" className="s-btn s-btn--primary" onClick={onClose}>Done</button>
        </>
      }
    >
      <div className="s-alert s-alert--warning">Shown only once. Share it with the user privately; they must change it at first sign-in.</div>
      <div className="s-secret" aria-label="Temporary password">{password}</div>
    </Dialog>
  );
}
