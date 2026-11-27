import type { SuiteUser } from '@cogent/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { errorMessage } from '../hooks/useUserMutations';
import { usersKeys, usersService } from '../services/usersService';

interface Props {
  user: SuiteUser;
  canEdit: boolean;
  isSelf: boolean;
  onReset: () => void;
  onDeactivate: () => void;
  onActivate: () => void;
}

/** Same rule as the API (apps/api/src/suite/auth/passwords.ts passwordPolicy). */
const policyError = (p: string) =>
  p.length < 10 ? 'Use at least 10 characters' : !/[A-Za-z]/.test(p) ? 'Include at least one letter' : !/[0-9]/.test(p) ? 'Include at least one number' : null;

export function UserSecurityPanel({ user, canEdit, isSelf, onReset, onDeactivate, onActivate }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [touched, setTouched] = useState(false);
  const problem = policyError(password);

  const setPwd = useMutation({
    mutationFn: () => usersService.setPassword(user.id, password),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: usersKeys.all });
      toast.success(`Password updated for ${user.name}. Share it with them privately.`);
      setPassword('');
      setTouched(false);
      setShow(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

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
        <form
          className="s-field"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (!problem) setPwd.mutate();
          }}
        >
          <label className="s-field__label" htmlFor="admin-set-password">Set a new password</label>
          <div className="s-input-group">
            <input
              id="admin-set-password"
              className="s-input"
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Type the new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-invalid={touched && !!problem}
            />
            <button type="button" className="s-btn s-btn--ghost s-btn--sm" onClick={() => setShow((s) => !s)} aria-pressed={show}>
              {show ? 'Hide' : 'Show'}
            </button>
            <button type="submit" className="s-btn s-btn--primary" disabled={!password || setPwd.isPending}>
              {setPwd.isPending ? 'Saving…' : 'Set password'}
            </button>
          </div>
          {touched && password && problem ? (
            <span className="s-field__error">{problem}</span>
          ) : (
            <span className="s-muted">
              Updates the suite and the old TMS, HRMS and Finance logins. Passwords are stored encrypted and can't be viewed later.
            </span>
          )}
        </form>
      )}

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
