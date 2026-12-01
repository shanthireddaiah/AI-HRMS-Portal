import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Eye, EyeOff, ShieldCheck, Sparkles, FileSearch, Users, Sun, Moon } from 'lucide-react';

export default function Login({ onSwitchToSignup, onSwitchToForgot }) {
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showEmail, setShowEmail] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (demoEmail, demoPwd) => {
    setEmail(demoEmail);
    setPassword(demoPwd);
    setError('');
  };

  return (
    <div className="auth-split-shell">
      {/* Left Enterprise Showcase Panel */}
      <div className="auth-brand-panel">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '36px' }}>
            <div className="innowell-logo-badge" style={{ width: '44px', height: '44px', fontSize: '1.05rem' }}>AI</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '1.15rem' }}>AI HRMS Portal</div>
              <div style={{ fontSize: '0.78rem', opacity: 0.78, letterSpacing: '0.6px', textTransform: 'uppercase' }}>
                Simple Smart HR Platform
              </div>
            </div>
          </div>

          <h1 style={{ fontSize: '2.15rem', fontWeight: 700, lineHeight: 1.2, marginBottom: '16px' }}>
            Manage Your Team & Daily Work Easily.
          </h1>
          <p style={{ fontSize: '0.98rem', opacity: 0.85, maxWidth: '480px', lineHeight: 1.6 }}>
            One simple place for leave requests, attendance, payslips, hiring, goals, and instant answers to company policy questions.
          </p>
        </div>

        <div style={{ display: 'grid', gap: '14px', maxWidth: '480px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,255,255,0.08)', padding: '12px 16px', borderRadius: '12px' }}>
            <Sparkles size={20} color="#93C5FD" />
            <div style={{ fontSize: '0.86rem' }}>
              <strong>Smart AI Helper</strong> — Apply for leave, book meetings, and sort help requests in seconds.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,255,255,0.08)', padding: '12px 16px', borderRadius: '12px' }}>
            <FileSearch size={20} color="#A5B4FC" />
            <div style={{ fontSize: '0.86rem' }}>
              <strong>Instant Policy Answers</strong> — Ask about company rules and get clear answers from HR files.
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,255,255,0.08)', padding: '12px 16px', borderRadius: '12px' }}>
            <ShieldCheck size={20} color="#6EE7B7" />
            <div style={{ fontSize: '0.86rem' }}>
              <strong>Private & Role-Safe</strong> — Employees only see their own salary and attendance; HR and Admins manage the team.
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.78rem', opacity: 0.68 }}>
          © {new Date().getFullYear()} AI HRMS Portal
        </div>
      </div>

      {/* Right Sign-In Form Panel */}
      <div className="auth-form-panel">
        <div className="card" style={{ width: '100%', maxWidth: '430px', padding: '32px', boxShadow: 'var(--shadow-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
            <div>
              <div className="d-flex align-items-center gap-2 mb-2">
                <div className="innowell-logo-badge" style={{ width: '36px', height: '36px', fontSize: '0.88rem' }}>AI</div>
                <span style={{ fontWeight: 700, fontSize: '1.15rem', color: 'var(--color-heading)' }}>Sign in</span>
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-secondary-text)', margin: 0 }}>
                Sign in to your AI HRMS Portal account
              </p>
            </div>
            <button type="button" className="icon-btn" onClick={toggleTheme} title="Toggle Theme">
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>

          {error && (
            <div
              style={{
                backgroundColor: 'var(--color-error-tint)',
                color: 'var(--color-error)',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.84rem',
                marginBottom: '16px',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Corporate Email ID</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showEmail ? 'text' : 'password'}
                  className="form-input"
                  required
                  style={{ paddingRight: '40px' }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@innowell.com"
                />
                <button
                  type="button"
                  onClick={() => setShowEmail(!showEmail)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-secondary-text)',
                  }}
                >
                  {showEmail ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ margin: 0 }}>Password</label>
                <span
                  style={{ fontSize: '0.78rem', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 500 }}
                  onClick={onSwitchToForgot}
                >
                  Forgot Password?
                </span>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  required
                  style={{ paddingRight: '40px' }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '10px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--color-secondary-text)',
                  }}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: '100%', padding: '11px', fontSize: '0.94rem', fontWeight: 600 }}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Quick Demo Role Switcher */}
          <div style={{ marginTop: '18px', paddingTop: '14px', borderTop: '1px solid var(--color-card-border)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-secondary-text)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Users size={13} />
              <span>Quick Demo Logins:</span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.74rem', padding: '4px 9px' }} onClick={() => quickFill('Shanthi@innowell.com', 'Shanthi@123')}>
                Admin
              </button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.74rem', padding: '4px 9px' }} onClick={() => quickFill('Janani@innowell.com', 'Janani@123')}>
                HR Specialist
              </button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.74rem', padding: '4px 9px' }} onClick={() => quickFill('Kannan@innowell.com', 'Kannan@123')}>
                Manager
              </button>
              <button type="button" className="btn btn-secondary" style={{ fontSize: '0.74rem', padding: '4px 9px' }} onClick={() => quickFill('ravi@innowell.com', 'Employee123!')}>
                Employee
              </button>
            </div>
          </div>

          <div style={{ textAlign: 'center', marginTop: '18px', fontSize: '0.84rem', color: 'var(--color-secondary-text)' }}>
            New to AI HRMS Portal?{' '}
            <span style={{ color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer' }} onClick={onSwitchToSignup}>
              Create an Account
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
