import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';

export default function Signup({ onSwitchToLogin }) {
  const { signup } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await signup(formData);
    } catch (err) {
      setError(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-split-shell">
      <div className="auth-brand-panel">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '36px' }}>
            <div className="innowell-logo-badge" style={{ width: '44px', height: '44px', fontSize: '1.05rem' }}>AI</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>AI HRMS Portal</div>
              <div style={{ fontSize: '0.78rem', opacity: 0.78, textTransform: 'uppercase' }}>Employee Onboarding</div>
            </div>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 700, lineHeight: 1.25, marginBottom: '14px' }}>
            Join Your Team Workspace
          </h1>
          <p style={{ fontSize: '0.96rem', opacity: 0.85, maxWidth: '460px', lineHeight: 1.6 }}>
            Get instant access to your leave balance, salary slips, daily attendance, goals, and AI HR helper.
          </p>
        </div>
        <div style={{ fontSize: '0.78rem', opacity: 0.68 }}>
          © {new Date().getFullYear()} AI HRMS Portal
        </div>
      </div>

      <div className="auth-form-panel">
        <div className="card" style={{ width: '100%', maxWidth: '440px', padding: '32px', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div className="innowell-logo-badge" style={{ margin: '0 auto 12px auto', width: '44px', height: '44px', fontSize: '1.05rem' }}>AI</div>
            <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--color-heading)' }}>Create Account</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', marginTop: '4px' }}>
              Sign up with your work email address
            </p>
          </div>

          {error && (
            <div style={{ backgroundColor: 'var(--color-error-tint)', color: 'var(--color-error)', padding: '10px 14px', borderRadius: 'var(--radius-md)', fontSize: '0.85rem', marginBottom: '16px' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Full Name</label>
              <input
                type="text"
                className="form-input"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Aarav Mehta"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Corporate Email ID</label>
              <input
                type="email"
                className="form-input"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@innowell.com"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Phone (Optional)</label>
              <input
                type="text"
                className="form-input"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+91 98765 00000"
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  required
                  minLength={6}
                  style={{ paddingRight: '40px' }}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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

            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', padding: '11px', fontWeight: 600, marginTop: '4px' }}>
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--color-card-border)', fontSize: '0.84rem' }}>
            Already registered?{' '}
            <span style={{ color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer' }} onClick={onSwitchToLogin}>
              Sign In
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
