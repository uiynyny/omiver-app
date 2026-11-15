import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import './RegisterScreen.css';
import './ForgotPasswordScreen.css';
import { sendTemporaryPassword, resetPasswordWithTempPassword } from '../api/user';

/** Narrows an unknown rejection to the loose error shape the API layer throws. */
const errMessage = (err: unknown, fallback: string): string => {
  const e = err as { message?: string; password?: string[] } | null;
  if (e?.password?.length) return e.password.join(' ');
  return e?.message || fallback;
};

const STEP_COUNT = 2;

const ForgotPasswordScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Email, 2: Temp password + New password, 3: Success
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const handleSendTempPassword = async () => {
    if (!email.trim()) return setError('Please enter your email');
    setLoading(true);
    setError('');
    try {
      await sendTemporaryPassword(email.trim());
      setStep(2);
    } catch (err: unknown) {
      setError(errMessage(err, 'Failed to send temporary password. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!temporaryPassword.trim() || !newPassword || !confirmPassword) {
      return setError('Please fill out all fields.');
    }
    if (newPassword.length < 8) {
      return setError('Password must be at least 8 characters.');
    }
    if (newPassword !== confirmPassword) {
      return setError('Passwords do not match.');
    }

    setLoading(true);
    setError('');
    try {
      await resetPasswordWithTempPassword(email.trim(), temporaryPassword.trim(), newPassword);
      setStep(3);
    } catch (err: unknown) {
      setError(errMessage(err, 'Invalid or expired temporary password. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const errorBanner = error && (
    <div className="error-banner" role="alert">
      {error}
    </div>
  );

  return (
    <div className="auth">
      <div className="auth__inner fade-in">
        <header className="auth__head">
          <h1 className="auth__title">
            {step === 3 ? 'Password updated' : 'Reset your password'}
          </h1>
          {step < 3 && (
            <p className="auth__subtitle" aria-live="polite">
              Step {step} of {STEP_COUNT}
            </p>
          )}
        </header>

        {step < 3 && (
          <div className="progress forgot__progress">
            <div className="progress__fill" style={{ width: `${(step / STEP_COUNT) * 100}%` }} />
          </div>
        )}

        {step === 1 && (
          <form
            className="auth__form"
            onSubmit={(e) => { e.preventDefault(); handleSendTempPassword(); }}
          >
            <p className="auth__subtitle">
              Enter your email address and we&apos;ll send you a temporary password.
            </p>
            {errorBanner}
            <div className="field">
              <label className="field__label" htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                autoComplete="email"
                required
              />
            </div>
            <button type="submit" className="btn btn--primary btn--block" disabled={loading} aria-busy={loading}>
              {loading ? 'Sending…' : 'Send temporary password'}
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => navigate('/login')}>
              Back to sign in
            </button>
          </form>
        )}

        {step === 2 && (
          <form
            className="auth__form"
            onSubmit={(e) => { e.preventDefault(); handleResetPassword(); }}
          >
            <div className="forgot__notice">
              <span className="forgot__notice-label">Check your email</span>
              <p className="forgot__notice-text">
                If an account exists for <strong>{email.trim()}</strong>, we sent a temporary password (valid for 30 minutes). Sign in with it directly, or set a new password below.
              </p>
            </div>
            {errorBanner}
            <div className="field">
              <label className="field__label" htmlFor="forgot-temp-password">Temporary password</label>
              <input
                id="forgot-temp-password"
                className="input"
                placeholder="From your email"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                type="text"
                autoComplete="one-time-code"
                required
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="forgot-new-password">New password</label>
              <input
                id="forgot-new-password"
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                type="password"
                autoComplete="new-password"
                aria-describedby="forgot-password-help"
                required
              />
              <p className="auth__requirements" id="forgot-password-help">
                At least 8 characters.
              </p>
            </div>
            <div className="field">
              <label className="field__label" htmlFor="forgot-confirm-password">Confirm new password</label>
              <input
                id="forgot-confirm-password"
                className="input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                type="password"
                autoComplete="new-password"
                required
              />
            </div>
            <button type="submit" className="btn btn--primary btn--block" disabled={loading} aria-busy={loading}>
              {loading ? 'Resetting…' : 'Reset password'}
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => navigate('/login')}>
              Sign in with temporary password
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => { setError(''); setStep(1); }}>
              Resend or use another email
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="auth__form forgot__success">
            <span className="forgot__success-icon" aria-hidden="true">
              <CheckCircle2 size={28} />
            </span>
            <p className="auth__subtitle">
              Your password has been reset. You can sign in with it now.
            </p>
            <button type="button" className="btn btn--primary btn--block" onClick={() => navigate('/login')}>
              Return to sign in
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordScreen;
