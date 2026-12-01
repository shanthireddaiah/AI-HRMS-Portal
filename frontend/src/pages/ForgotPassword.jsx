import React, { useState } from 'react';
import { apiFetch } from '../api';
import { KeyRound, CheckCircle, ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';

export default function ForgotPassword({ onSwitchToLogin }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [devCodeHint, setDevCodeHint] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const handleVerifyEmail = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSuccessMessage(res.message);
      if (res.dev_verification_code) {
        setDevCodeHint(res.dev_verification_code);
        setVerificationCode(res.dev_verification_code);
      }
      setStep(2);
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email,
          new_password: newPassword,
          verification_code: verificationCode.trim(),
        }),
      });
      setSuccessMessage(res.message);
      setStep(3);
    } catch (err) {
      setError(err.message || 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-shell-bg)', padding: '20px' }}>
      <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '32px', boxShadow: 'var(--shadow-lg)' }}>
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div className="innowell-logo-badge" style={{ margin: '0 auto 12px auto', width: '48px', height: '48px' }}>
            <KeyRound size={22} />
          </div>
          <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--color-heading)' }}>Reset Your Password</h2>
          <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', marginTop: '4px' }}>
            Verify your email with a quick 6-digit code
          </p>
        </div>

        {error && (
          <div style={{ backgroundColor: 'var(--color-error-tint)', color: 'var(--color-error)', padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '0.84rem', marginBottom: '16px' }}>
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleVerifyEmail} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Corporate Email ID</label>
              <input
                type="email"
                className="form-input"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@innowell.com"
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px', fontWeight: 600 }}>
              {loading ? 'Sending Code...' : 'Send Verification Code'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleResetPassword} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ backgroundColor: 'var(--color-primary-tint)', padding: '10px 12px', borderRadius: 'var(--radius-md)', fontSize: '0.82rem', color: 'var(--color-primary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <ShieldCheck size={15} />
                <span>Code issued for {email}</span>
              </div>
              {devCodeHint && (
                <div style={{ marginTop: '4px', fontSize: '0.78rem' }}>
                  Preview Code: <strong>{devCodeHint}</strong>
                </div>
              )}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>6-Digit Verification Code</label>
              <input
                type="text"
                className="form-input"
                required
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="Enter 6-digit code"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  required
                  style={{ paddingRight: '40px' }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-secondary-text)' }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Confirm New Password</label>
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-input"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px', fontWeight: 600 }}>
              {loading ? 'Updating Password...' : 'Verify & Reset Password'}
            </button>
          </form>
        )}

        {step === 3 && (
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ color: 'var(--color-success)', display: 'flex', justifyContent: 'center' }}>
              <CheckCircle size={48} />
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>Password Reset Successfully</div>
            <div style={{ fontSize: '0.85rem', color: 'var(--color-secondary-text)' }}>{successMessage}</div>
            <button className="btn btn-primary" onClick={onSwitchToLogin} style={{ width: '100%', padding: '11px', fontWeight: 600 }}>
              Back to Sign In
            </button>
          </div>
        )}

        {step !== 3 && (
          <div style={{ textAlign: 'center', marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--color-card-border)', fontSize: '0.84rem' }}>
            <span
              style={{ color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              onClick={onSwitchToLogin}
            >
              <ArrowLeft size={15} />
              <span>Back to Sign In</span>
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
