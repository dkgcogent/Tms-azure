import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import logo from '@/assets/logo.jpg';
import { ApiError } from '@/lib/http';
import { useAuth } from '../context/AuthProvider';
import { loginSchema as schema, type LoginForm as Form } from '../schemas';
import './TmsLogin.css';

/**
 * Suite sign-in, with the SAME look as the old TMS login (Tms-azure/src/routes/Login.jsx + Login.css):
 * background, glass card, logo, gradient bar, fields, button and error box are unchanged.
 * Differences (needed for one login for all modules):
 *   - the first field also accepts a username (HRMS staff sign in with their employee code)
 *   - no "Register here" link (accounts are created by an administrator in Users & access)
 *   - heading "Login" instead of "TMS Login"
 */
export function LoginPage() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as { from?: string; expired?: boolean } | null;
  const [error, setError] = useState<string | null>(state?.expired ? 'Your session ended. Please sign in again.' : null);
  const [showPwd, setShowPwd] = useState(false);
  const { register, handleSubmit, formState, setFocus } = useForm<Form>({ resolver: zodResolver(schema) });

  if (token) return <Navigate to={state?.from ?? '/dashboard'} replace />;

  const onSubmit = handleSubmit(
    async (v) => {
      setError(null);
      try {
        const user = await login(v.login, v.password);
        navigate(user.mustResetPassword ? '/change-password' : state?.from ?? '/dashboard', { replace: true });
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'An unexpected error occurred. Please try again.');
        setFocus('login');
      }
    },
    // Same behaviour as the old TMS form: show the first validation problem in the error box.
    (errs) => setError(errs.login?.message ?? errs.password?.message ?? 'Please check your details.'),
  );

  return (
    <div className="tms-login">
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <img src={logo} alt="Cogent" className="login-logo" />
            <h1>Welcome to Cogent</h1>
            <p>Sign in to manage your trips, team and finances in one place.</p>
          </div>

          <form onSubmit={onSubmit} className="login-form" noValidate>
            {error && (
              <div className="error-message" role="alert">
                <svg className="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <div>
                  <strong>Couldn't sign you in</strong>
                  {error}
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="login">Email or employee code</label>
              <input
                id="login"
                type="text"
                autoComplete="username"
                autoFocus
                placeholder="you@company.com"
                className="form-input"
                aria-invalid={!!formState.errors.login}
                {...register('login', { onChange: () => error && setError(null) })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="field">
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="form-input"
                  aria-invalid={!!formState.errors.password}
                  {...register('password', { onChange: () => error && setError(null) })}
                />
                <button type="button" className="toggle-btn" onClick={() => setShowPwd((s) => !s)} aria-pressed={showPwd}>
                  {showPwd ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button type="submit" disabled={formState.isSubmitting} className="login-btn">
              {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>

            <div className="login-footer">
              <p className="login-secure">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="4" y="11" width="16" height="10" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                Authorised Cogent staff only
              </p>
              <p>Forgot your password? Ask your administrator to reset it.</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
