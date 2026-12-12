import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import AppNavbar from '../components/AppNavbar';
import Footer from '../components/Footer';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    campusLocation: 'Main Campus',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: form.name,
        email: form.email,
        phone: form.phone,
        campusLocation: form.campusLocation,
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <AppNavbar publicMode />

      <div className="flex-grow-1 d-flex justify-content-center align-items-center p-3 py-5">
        <div className="auth-card fade-up" style={{ maxWidth: 490 }}>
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
              <h1 className="h5 fw-bold mb-0">Create a LostLink Account</h1>
              <p className="mb-0 text-secondary small">
                Join your campus &amp; community recovery network
              </p>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          <form onSubmit={handleSubmit} className="row g-3">
            <div className="col-12">
              <label className="form-label mb-1">Full Name *</label>
              <input
                className="form-control"
                required
                placeholder="Aarav Sharma"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="col-12">
              <label className="form-label mb-1">Email Address *</label>
              <input
                type="email"
                className="form-control"
                required
                placeholder="aarav@university.edu"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label mb-1">Phone Number</label>
              <input
                className="form-control"
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label mb-1">Campus / Area</label>
              <input
                className="form-control"
                placeholder="Main Campus"
                value={form.campusLocation}
                onChange={(e) => setForm({ ...form, campusLocation: e.target.value })}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label mb-1">Password *</label>
              <input
                type="password"
                className="form-control"
                required
                minLength={6}
                placeholder="Min 6 characters"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            <div className="col-md-6">
              <label className="form-label mb-1">Confirm Password *</label>
              <input
                type="password"
                className="form-control"
                required
                minLength={6}
                placeholder="Repeat password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              />
            </div>

            <div className="col-12 mt-3">
              <button type="submit" className="btn btn-primary w-100 py-2" disabled={submitting}>
                {submitting ? 'Creating account...' : 'Create Account'}
              </button>
            </div>
          </form>

          <p className="mt-3 mb-0 small text-secondary">
            Already registered?{' '}
            <Link to="/login" className="text-primary fw-semibold">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <Footer publicMode />
    </div>
  );
}
