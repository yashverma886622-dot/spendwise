import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const fillDemoUser = () => {
    setEmail('user@spendwise.com');
    setPassword('password123');
    setError('');
  };

  const fillDemoAdmin = () => {
    setEmail('admin@spendwise.com');
    setPassword('admin123');
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(email, password);
      navigate(loggedUser.role === 'admin' ? '/dashboard' : '/dashboard', {
        replace: true,
      });
    } catch (err) {
      setError(err.message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <div className="auth-hero">
        <div className="auth-hero-inner">
          <div className="auth-brand">
            <div className="brand-logo">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M12 2L2 7l10 5 10-5-10-5z" strokeLinejoin="round" />
                <path d="M2 17l10 5 10-5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 12l10 5 10-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span>SpendWise</span>
          </div>

          <h1>Clarity for every rupee you earn and spend.</h1>
          <p>
            Track cashflow, enforce monthly category budgets, and surface
            real-time spending insights in a workspace built for speed.
          </p>

          <div className="hero-preview-card">
            <div className="preview-row">
              <span>Net Monthly Savings</span>
              <strong className="text-income">+₹63,400</strong>
            </div>
            <div className="preview-row">
              <span>Savings Rate</span>
              <strong>44.6%</strong>
            </div>
            <div className="preview-bar">
              <span style={{ width: '68%' }} />
            </div>
            <div className="preview-caption">
              Automated budget health &amp; aggregation analytics
            </div>
          </div>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-card">
          <div className="auth-header">
            <h2>Welcome back</h2>
            <p>Sign in to your SpendWise account</p>
          </div>

          <div className="demo-fill-row">
            <button
              type="button"
              className="btn btn-demo"
              onClick={fillDemoUser}
            >
              Fill Demo User
            </button>
            <button
              type="button"
              className="btn btn-demo"
              onClick={fillDemoAdmin}
            >
              Fill Demo Admin
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            {error && <div className="form-error">{error}</div>}

            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
