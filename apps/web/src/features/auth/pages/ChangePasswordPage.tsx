import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { Spinner, useToast } from '@/components/ui';
import { ApiError } from '@/lib/http';
import { useAuth } from '../context/AuthProvider';
import { changePasswordSchema as schema, type ChangePasswordForm as Form } from '../schemas';
import { authService } from '../services/authService';

export function ChangePasswordPage() {
  const { me, refresh, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const forced = !!me?.user.mustResetPassword;
  const { register, handleSubmit, formState, setError } = useForm<Form>({ resolver: zodResolver(schema), mode: 'onBlur' });

  const onSubmit = handleSubmit(async (v) => {
    try {
      await authService.changePassword(v.currentPassword, v.newPassword);
      await refresh();
      toast.success('Password changed');
      navigate('/dashboard', { replace: true });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'WRONG_PASSWORD') setError('currentPassword', { message: e.message });
      else toast.error(e instanceof ApiError ? e.message : 'Could not change the password');
    }
  });

  return (
    <div className={forced ? 's-auth' : 's-page'}>
      <form className={forced ? 's-auth__card' : 's-card s-card--narrow'} onSubmit={onSubmit} noValidate>
        <h1 className="s-auth__title">{forced ? 'Set a new password' : 'Change password'}</h1>
        {forced && <p className="s-muted">For your security, choose a new password before you continue. It replaces your old TMS, HRMS and Finance passwords.</p>}

        <label className="s-field">
          <span className="s-field__label">{forced ? 'Current (temporary) password' : 'Current password'}</span>
          <input className="s-input" type="password" autoComplete="current-password" {...register('currentPassword')} />
          {formState.errors.currentPassword && <span className="s-field__error">{formState.errors.currentPassword.message}</span>}
        </label>
        <label className="s-field">
          <span className="s-field__label">New password</span>
          <input className="s-input" type="password" autoComplete="new-password" {...register('newPassword')} />
          <span className="s-field__hint">At least 10 characters, with a letter and a number.</span>
          {formState.errors.newPassword && <span className="s-field__error">{formState.errors.newPassword.message}</span>}
        </label>
        <label className="s-field">
          <span className="s-field__label">Confirm new password</span>
          <input className="s-input" type="password" autoComplete="new-password" {...register('confirm')} />
          {formState.errors.confirm && <span className="s-field__error">{formState.errors.confirm.message}</span>}
        </label>

        <div className="s-actions">
          {forced ? (
            <button type="button" className="s-btn s-btn--ghost" onClick={() => void logout()}>Sign out</button>
          ) : (
            <button type="button" className="s-btn s-btn--ghost" onClick={() => navigate(-1)}>Cancel</button>
          )}
          <button type="submit" className="s-btn s-btn--primary" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? <><Spinner size={16} /> Saving…</> : 'Save password'}
          </button>
        </div>
      </form>
    </div>
  );
}
