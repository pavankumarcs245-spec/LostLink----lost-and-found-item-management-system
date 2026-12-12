import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Footer({ publicMode = false }) {
  const { isAuthenticated } = useAuth();

  return (
    <footer className={`ll-footer ${publicMode ? 'll-footer-public' : ''}`}>
      <div className={publicMode ? 'container' : 'container-fluid px-4'}>
        <div className="d-flex flex-column flex-md-row align-items-center justify-content-between gap-2 py-3">
          <div className="d-flex align-items-center gap-2 text-secondary small">
            <ShieldCheck size={16} className="text-primary flex-shrink-0" />
            <span>
              <strong className="text-dark">LostLink</strong> &mdash; Lost &amp; Found Management
              System &copy; {new Date().getFullYear()}
            </span>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3 small">
            {publicMode ? (
              <>
                <a href="/#features" className="ll-footer-link">
                  Features
                </a>
                <a href="/#recent-items" className="ll-footer-link">
                  Recent Reports
                </a>
                <a href="/#how-it-works" className="ll-footer-link">
                  How It Works
                </a>
                {isAuthenticated ? (
                  <Link to="/dashboard" className="ll-footer-link text-primary fw-semibold">
                    Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className="ll-footer-link">
                      Sign In
                    </Link>
                    <Link to="/register" className="ll-footer-link text-primary fw-semibold">
                      Register
                    </Link>
                  </>
                )}
              </>
            ) : (
              <>
                <Link to="/dashboard" className="ll-footer-link">
                  Dashboard
                </Link>
                <Link to="/lost-items" className="ll-footer-link">
                  Lost Items
                </Link>
                <Link to="/found-items" className="ll-footer-link">
                  Found Items
                </Link>
                <Link to="/messages" className="ll-footer-link">
                  Messages
                </Link>
                <Link to="/notifications" className="ll-footer-link">
                  Notifications
                </Link>
                <Link to="/account" className="ll-footer-link">
                  Profile
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
