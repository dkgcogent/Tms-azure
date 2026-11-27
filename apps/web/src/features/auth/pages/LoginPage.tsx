import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Spinner } from '@/components/ui';
import { ApiError } from '@/lib/http';
import { useAuth } from '../context/AuthProvider';
import { loginSchema as schema, type LoginForm as Form } from '../schemas';

export function LoginPage() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; expired?: boolean } | null;
  const [error, setError] = useState<string | null>(state?.expired ? 'Your session ended. Please sign in again.' : null);
  const [showPwd, setShowPwd] = useState(false);
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema), mode: 'onBlur' });

  if (token) return <Navigate to={state?.from ?? '/dashboard'} replace />;

  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    try {
      const user = await login(v.login, v.password);
      navigate(user.mustResetPassword ? '/change-password' : state?.from ?? '/dashboard', { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Sign-in failed. Please try again.');
    }
  });

  return (
    <div className="s-auth">
      <form className="s-auth__card" onSubmit={onSubmit} noValidate>
        <div className="s-brand s-brand--lg">
          <span className="s-brand__mark" aria-hidden="true">C</span>
          <span className="s-brand__name">Cogent Suite</span>
        </div>
        <h1 className="s-auth__title">Sign in</h1>
        <p className="s-muted">One account for Transport, People and Finance.</p>

        {error && <div className="s-alert s-alert--error" role="alert">{error}</div>}

        <label className="s-field">
          <span className="s-field__label">Email or username</span>
          <input className="s-input" autoComplete="username" autoFocus {...register('login')} aria-invalid={!!formState.errors.login} />
          {formState.errors.login && <span className="s-field__error">{formState.errors.login.message}</span>}
        </label>

        <label className="s-field">
          <span className="s-field__label">Password</span>
          <div className="s-input-group">
            <input
              className="s-input"
              type={showPwd ? 'text' : 'password'}
              autoComplete="current-password"
              {...register('password')}
              aria-invalid={!!formState.errors.password}
            />
            <button type="button" className="s-btn s-btn--ghost s-btn--sm" onClick={() => setShowPwd((s) => !s)} aria-pressed={showPwd}>
              {showPwd ? 'Hide' : 'Show'}
            </button>
          </div>
          {formState.errors.password && <span className="s-field__error">{formState.errors.password.message}</span>}
        </label>

        <button type="submit" className="s-btn s-btn--primary s-btn--block" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? <><Spinner size={16} /> Signing in…</> : 'Sign in'}
        </button>
        <p className="s-muted s-auth__foot">HRMS staff can use their employee code as the username. Forgot your password? Ask your administrator to reset it.</p>
      </form>
    </div>
  );
}
