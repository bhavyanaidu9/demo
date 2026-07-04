import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import './Login.css';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useApp();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email, password);
      // The context loads user details, we can pull the decoded token to redirect immediately
      // or we check the loaded user context. For simplicity, we just fetch /auth/me or reload.
      // Since AppContext's login action updates user profile, we can fetch that state.
      // Let's redirect based on user role.
      // Wait, we can fetch the user profile right after login is finished from AppContext.
      // Let's check user in a tiny interval or simply wait for it:
      const res = await fetch('http://localhost:8000/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('buildconnect_token')}`
        }
      });
      if (res.ok) {
        const u = await res.json();
        if (u.role === 'customer') {
          navigate('/dashboard/customer');
        } else {
          navigate('/dashboard/builder');
        }
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-container">
        <form className="auth-card" onSubmit={handleSubmit}>
          <h2 className="auth-title">Log In to BuildConnect</h2>
          <p className="auth-subtitle">Welcome back! Please enter your details.</p>

          {error && <div className="auth-error-banner">{error}</div>}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="e.g. alice@example.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
            {submitting ? 'Logging in...' : 'Log In'}
          </button>

          <p className="auth-switch-text">
            Don't have an account? <Link to="/signup">Sign Up</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
