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
        <div className="auth-logo" />

        <div className="login-card">
          <div className="login-header">
            <img src={logo} alt="Cogent Logo" className="login-logo" />
            <h1>Login</h1>
            <p>Transport Management System · HRMS · Finance</p>
          </div>

          <form onSubmit={onSubmit} className="login-form" noValidate>
            {error && (
              <div className="error-message" role="alert">
                <span className="error-icon">⚠️</span>
                <strong>Login Failed:</strong> {error}
                <br />
                <small>Please check your email and password, then try again.</small>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="login">Email Address</label>
              <input
                id="login"
                type="text"
                autoComplete="username"
                autoFocus
                placeholder="Enter your email or employee code"
                className="form-input"
                aria-invalid={!!formState.errors.login}
                {...register('login', { onChange: () => error && setError(null) })}
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className="form-input"
                aria-invalid={!!formState.errors.password}
                {...register('password', { onChange: () => error && setError(null) })}
              />
            </div>

            <button type="submit" disabled={formState.isSubmitting} className="login-btn">
              {formState.isSubmitting ? 'Signing In...' : 'Sign In'}
            </button>

            <div className="login-footer">
              <p>Forgot your password? Ask your administrator to reset it.</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
