import type { SuiteUser } from '@cogent/shared';
import { formatDateTime } from '@/lib/format';

interface Props {
  user: SuiteUser;
  canEdit: boolean;
  isSelf: boolean;
  onReset: () => void;
  onDeactivate: () => void;
  onActivate: () => void;
}

export function UserSecurityPanel({ user, canEdit, isSelf, onReset, onDeactivate, onActivate }: Props) {
  return (
    <div>
      <dl className="s-grid-2 s-m0">
        <div className="s-field">
          <dt className="s-field__label">Status</dt>
          <dd className="s-m0">{user.isActive ? <span className="s-badge s-badge--ok">Active</span> : <span className="s-badge s-badge--off">Inactive</span>}</dd>
        </div>
        <div className="s-field">
          <dt className="s-field__label">Last sign-in</dt>
          <dd className="s-m0">{formatDateTime(user.lastLoginAt)}</dd>
        </div>
        <div className="s-field">
          <dt className="s-field__label">Password</dt>
          <dd className="s-m0">{user.mustResetPassword ? <span className="s-badge s-badge--warn">Must change at next sign-in</span> : 'Set by user'}</dd>
        </div>
      </dl>
      {canEdit && (
        <div className="s-actions s-actions--start">
          <button type="button" className="s-btn" onClick={onReset}>Reset password</button>
          {!isSelf &&
            (user.isActive ? (
              <button type="button" className="s-btn s-btn--danger" onClick={onDeactivate}>Deactivate user</button>
            ) : (
              <button type="button" className="s-btn" onClick={onActivate}>Activate user</button>
            ))}
        </div>
      )}
    </div>
  );
}
