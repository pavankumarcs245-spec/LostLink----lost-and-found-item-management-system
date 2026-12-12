import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AppNavbar from '../components/AppNavbar';
import Footer from '../components/Footer';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to sign in. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <AppNavbar publicMode />

      <div className="flex-grow-1 d-flex justify-content-center align-items-center p-3 py-5">
        <div className="auth-card fade-up">
          <div className="mb-3">
            <Link
              to="/"
              className="small fw-semibold text-primary d-inline-flex align-items-center gap-1"
            >
              <ArrowLeft size={14} /> Back to Home
            </Link>
          </div>

          <div className="auth-header">
            <div
              className="brand-mark bg-primary text-white"
              style={{ boxShadow: '0 4px 12px rgba(13,110,253,0.25)' }}
            >
              LL
            </div>
            <div>
              <h1 className="h5 fw-bold mb-0">Sign in to LostLink</h1>
              <p className="mb-0 text-secondary small">Lost &amp; Found Management System</p>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
            <div>
              <label className="form-label mb-1">Email Address</label>
              <input
                type="email"
                className="form-control"
                required
                placeholder="you@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label mb-1">Password</label>
              <input
                type="password"
                className="form-control"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary w-100 py-2" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-3 p-2 rounded bg-light border small text-secondary">
            <div>
              <strong>Member Demo:</strong> <code>aarav@lostlink.edu</code> /{' '}
              <code>password123</code>
            </div>
            <div>
              <strong>Admin Demo:</strong> <code>admin@lostlink.edu</code> / <code>admin123</code>
            </div>
          </div>

          <p className="mt-3 mb-0 small text-secondary">
            New to LostLink?{' '}
            <Link to="/register" className="text-primary fw-semibold">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <Footer publicMode />
    </div>
  );
}
