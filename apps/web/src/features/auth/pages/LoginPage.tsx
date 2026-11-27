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
 * Suite sign-in. Split screen: the truck photo from the old TMS login on the left, the sign-in panel on the right.
 * One login for all modules: the first field takes an email or an HRMS employee code; accounts are created by an
 * administrator (no self-registration).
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
    (errs) => setError(errs.login?.message ?? errs.password?.message ?? 'Please check your details.'),
  );

  const clearError = () => error && setError(null);

  return (
    <div className="tms-login">
      <div className="login-container">
        <div className="login-visual" aria-hidden="true">
          <div className="login-caption">
            <span className="lane" />
            <h2>Every trip, every team, one place</h2>
            <p>Fleet and trips, people and payroll, budgets and invoices for Cogent.</p>
          </div>
        </div>

        <div className="login-panel">
          <img src={logo} alt="Cogent" className="login-logo" />

          <div className="login-card">
            <div className="login-header">
              <h1>Sign in</h1>
              <p>Transport, HRMS and Finance with one account</p>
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
                  placeholder="name@company.com or CLPL/2026/001"
                  className="form-input"
                  aria-invalid={!!formState.errors.login}
                  {...register('login', { onChange: clearError })}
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
                    {...register('password', { onChange: clearError })}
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
                <p>Forgot your password? Ask your administrator to reset it.</p>
              </div>
            </form>
          </div>

          <div className="panel-foot">© Cogent</div>
        </div>
      </div>
    </div>
  );
}
