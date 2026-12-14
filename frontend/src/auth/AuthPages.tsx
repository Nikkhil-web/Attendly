import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { ApiError, apiRequest } from '../lib/api';
import { Button, FormField, Input, LoadingState } from '../components/ui';
import { roleHome, useAuth } from './AuthProvider';

function messageFor(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return 'Email or password was not accepted.';
  if (error instanceof ApiError && error.status === 400) return 'Check the fields and password requirements, then try again.';
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function passwordPolicyError(password: string) {
  if (password.length < 12 || password.length > 128) return 'Use a password between 12 and 128 characters.';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return 'Include an uppercase letter, a lowercase letter, and a number.';
  return '';
}

function AuthFrame({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return <main className="auth-page"><Link to="/" className="brand auth-brand"><span className="brand-mark">a.</span><span>attendly<small>CLASSROOM PLATFORM</small></span></Link><section className="auth-card"><p className="eyebrow">SECURE WORKSPACE</p><h1>{title}</h1><p className="auth-intro">{intro}</p>{children}</section><p className="auth-footnote">Your institution-provisioned Attendly account</p></main>;
}

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const notice = (location.state as { notice?: string } | null)?.notice;
  if (isLoading) return <LoadingState label="Checking your session…" />;
  if (user) return <Navigate to={roleHome(user.role)} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      const loggedIn = await login(email, password);
      const requested = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(requested?.startsWith('/') ? requested : roleHome(loggedIn.role), { replace: true });
    } catch (cause) { setError(messageFor(cause)); }
    finally { setSubmitting(false); }
  }

  return <AuthFrame title="Welcome back" intro="Sign in with the email provided by your institution.">
    {notice && <div className="auth-notice auth-login-notice" role="status">{notice}</div>}
    <form onSubmit={submit}>
      <FormField label="Email address" htmlFor="login-email">
        <Input id="login-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </FormField>
      <FormField label="Password" htmlFor="login-password">
        <Input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
      </FormField>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="auth-form-row"><Link className="text-link" to="/forgot-password">Forgot password?</Link></div>
      <Button type="submit" className="auth-submit" disabled={submitting || !email || !password}>{submitting ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  </AuthFrame>;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
      setSent(true);
    } catch (cause) { setError(messageFor(cause)); }
    finally { setSubmitting(false); }
  }
  return <AuthFrame title="Reset your password" intro="Enter your account email and we’ll send reset instructions if the account is eligible.">
    {sent ? <div className="auth-notice" role="status">If the account is eligible, reset instructions will be sent. Check your inbox.</div> : <form onSubmit={submit}>
      <FormField label="Email address" htmlFor="forgot-email"><Input id="forgot-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></FormField>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Button type="submit" className="auth-submit" disabled={submitting || !email}>{submitting ? 'Sending…' : 'Send reset link'}</Button>
    </form>}
    <p className="auth-back"><Link className="text-link" to="/login">Back to sign in</Link></p>
  </AuthFrame>;
}

export function ResetPasswordPage() {
  const [search] = useSearchParams();
  const token = search.get('token') ?? '';
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (!token) { setError('This reset link is missing its token. Request a new link.'); return; }
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    const policyError = passwordPolicyError(password);
    if (policyError) { setError(policyError); return; }
    setSubmitting(true);
    try {
      await apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
      navigate('/login', { replace: true, state: { notice: 'Password updated. Sign in with your new password.' } });
    } catch (cause) { setError(messageFor(cause)); }
    finally { setSubmitting(false); }
  }
  return <AuthFrame title="Choose a new password" intro="Use at least 12 characters with uppercase, lowercase, and a number.">
    <form onSubmit={submit}>
      <FormField label="New password" htmlFor="reset-password"><Input id="reset-password" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} /></FormField>
      <FormField label="Confirm password" htmlFor="reset-confirm"><Input id="reset-confirm" type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></FormField>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Button type="submit" className="auth-submit" disabled={submitting || !password || !confirmation}>{submitting ? 'Updating…' : 'Update password'}</Button>
    </form>
    <p className="auth-back"><Link className="text-link" to="/forgot-password">Request another reset link</Link></p>
  </AuthFrame>;
}

export function ChangePasswordPage() {
  const { logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (password !== confirmation) { setError('The passwords do not match.'); return; }
    const policyError = passwordPolicyError(password);
    if (policyError) { setError(policyError); return; }
    setSubmitting(true);
    try {
      await apiRequest('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword: password }) });
      await logout();
    } catch (cause) { setError(messageFor(cause)); }
    finally { setSubmitting(false); }
  }
  return <AuthFrame title="Change your password" intro="After changing your password, you’ll need to sign in again.">
    <form onSubmit={submit}>
      <FormField label="Current password" htmlFor="current-password"><Input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></FormField>
      <FormField label="New password" htmlFor="new-password" hint="12+ characters, including uppercase, lowercase, and a number."><Input id="new-password" type="password" autoComplete="new-password" minLength={12} required value={password} onChange={(event) => setPassword(event.target.value)} /></FormField>
      <FormField label="Confirm new password" htmlFor="confirm-password"><Input id="confirm-password" type="password" autoComplete="new-password" minLength={12} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></FormField>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Button type="submit" className="auth-submit" disabled={submitting || !currentPassword || !password || !confirmation}>{submitting ? 'Updating…' : 'Change password'}</Button>
    </form>
  </AuthFrame>;
}
