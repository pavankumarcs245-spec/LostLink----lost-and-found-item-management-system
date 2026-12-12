import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  Search,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  UserCircle,
  Settings,
  ShieldAlert,
  LogOut,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';

export default function AppNavbar({
  publicMode = false,
  mobileOpen = false,
  onToggleMobile,
  collapsed = false,
  onToggleCollapse,
}) {
  const { user, isAuthenticated, logout } = useAuth();
  const { notifications, unreadCount, markAsRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  const [quickSearch, setQuickSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navActionsRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (navActionsRef.current && !navActionsRef.current.contains(event.target)) {
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const q = quickSearch.trim();
    navigate(q ? `/lost-items?search=${encodeURIComponent(q)}` : '/lost-items');
    setQuickSearch('');
  };

  const handleLogout = () => {
    setUserMenuOpen(false);
    logout();
    navigate('/login');
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (publicMode) {
    return (
      <nav className="navbar navbar-expand-lg navbar-light bg-white border-bottom sticky-top py-2 shadow-sm">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center gap-2 fw-bold text-primary" to="/">
            <span
              className="d-inline-grid rounded-3 bg-primary text-white fw-bold"
              style={{ width: 36, height: 36, placeItems: 'center', fontSize: 14 }}
            >
              LL
            </span>
            <span className="text-dark">LostLink</span>
          </Link>

          <button
            className="navbar-toggler"
            type="button"
            data-bs-toggle="collapse"
            data-bs-target="#publicNavbar"
            aria-controls="publicNavbar"
            aria-expanded="false"
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className="collapse navbar-collapse" id="publicNavbar">
            <ul className="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-3 gap-lg-2">
              <li className="nav-item">
                <a className="nav-link fw-medium" href="/#features">
                  Features
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link fw-medium" href="/#recent-items">
                  Recent Reports
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link fw-medium" href="/#how-it-works">
                  How It Works
                </a>
              </li>
            </ul>

            <div className="d-flex flex-wrap align-items-center gap-2">
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" className="btn btn-primary px-3">
                    Go to Dashboard <ArrowRight size={15} />
                  </Link>
                  <button
                    type="button"
                    className="btn btn-outline-secondary px-3"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline-primary px-3">
                    Sign In
                  </Link>
                  <Link to="/register" className="btn btn-primary px-3">
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <header className="top-navbar">
      <div className="d-flex align-items-center gap-2 gap-md-3 flex-grow-1 min-w-0">
        <button
          type="button"
          className="btn btn-secondary btn-sm d-lg-none"
          onClick={onToggleMobile}
          aria-label="Toggle navigation drawer"
        >
          {mobileOpen ? <X size={17} /> : <Menu size={17} />}
        </button>

        <button
          type="button"
          className="btn btn-secondary btn-sm d-none d-lg-inline-flex"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>

        <form className="navbar-search-form" onSubmit={handleQuickSearch}>
          <Search size={15} className="navbar-search-icon" />
          <input
            type="search"
            className="form-control"
            placeholder="Search lost items by name or location..."
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            aria-label="Global search"
          />
        </form>
      </div>

      <div ref={navActionsRef} className="d-flex align-items-center gap-2 position-relative">
        <Link to="/report-lost" className="btn btn-outline-primary btn-sm d-none d-xl-inline-flex">
          <Plus size={14} />
          Report Lost
        </Link>
        <Link to="/report-found" className="btn btn-primary btn-sm d-none d-md-inline-flex">
          <Plus size={14} />
          Post Found
        </Link>

        {/* Notifications Bell Popover */}
        <div className="position-relative">
          <button
            type="button"
            className="btn btn-secondary btn-sm position-relative"
            onClick={() => {
              setNotifOpen((prev) => !prev);
              setUserMenuOpen(false);
            }}
            aria-label="Notifications"
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span
                className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-primary text-white"
                style={{ fontSize: 10 }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="notif-dropdown p-2">
              <div className="d-flex align-items-center justify-content-between px-2 py-1 border-bottom mb-1">
                <strong className="small">Notifications ({unreadCount} unread)</strong>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-decoration-none"
                    onClick={markAllRead}
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="p-3 text-center small text-secondary">No notifications yet.</div>
              ) : (
                <div style={{ maxHeight: 270, overflowY: 'auto' }}>
                  {notifications.slice(0, 6).map((n) => (
                    <button
                      key={n._id}
                      type="button"
                      className={`w-100 text-start btn btn-sm border-0 rounded-2 p-2 mb-1 d-block ${
                        n.isRead ? 'bg-white' : 'bg-primary bg-opacity-10'
                      }`}
                      style={{ whiteSpace: 'normal' }}
                      onClick={async () => {
                        if (!n.isRead) await markAsRead(n._id);
                        setNotifOpen(false);
                        navigate(
                          n.relatedReport
                            ? `/reports/${n.relatedReport._id || n.relatedReport}`
                            : '/notifications'
                        );
                      }}
                    >
                      <div className="fw-semibold small text-dark">{n.title}</div>
                      <div className="text-secondary" style={{ fontSize: 11.5 }}>
                        {n.message}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="border-top pt-2 mt-1 d-flex justify-content-between px-2">
                <Link
                  to="/notifications"
                  className="small fw-semibold text-primary"
                  onClick={() => setNotifOpen(false)}
                >
                  All Notifications
                </Link>
                <Link
                  to="/messages"
                  className="small fw-semibold text-secondary"
                  onClick={() => setNotifOpen(false)}
                >
                  Inbox &rarr;
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Menu Dropdown */}
        <div className="position-relative ps-1 border-start">
          <button
            type="button"
            className="btn btn-sm border-0 bg-transparent d-flex align-items-center gap-2 px-2"
            onClick={() => {
              setUserMenuOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            aria-expanded={userMenuOpen}
          >
            <span className="user-avatar-circle" style={{ width: 32, height: 32, fontSize: 12 }}>
              {initials}
            </span>
            <span className="d-none d-sm-inline small fw-semibold text-dark">
              {user?.name?.split(' ')[0]}
            </span>
            {user?.role === 'admin' && (
              <span className="badge bg-primary text-white d-none d-md-inline-flex">Admin</span>
            )}
            <ChevronDown size={14} className="text-secondary" />
          </button>

          {userMenuOpen && (
            <div className="user-menu-dropdown">
              <div className="px-3 py-2 border-bottom mb-1">
                <div className="fw-semibold small text-dark text-truncate">{user?.name}</div>
                <div className="text-muted text-truncate" style={{ fontSize: 11.5 }}>
                  {user?.email}
                </div>
              </div>

              <Link
                to="/account"
                className="dropdown-item rounded-2 px-3 py-2 d-flex align-items-center gap-2 small"
                onClick={() => setUserMenuOpen(false)}
              >
                <UserCircle size={15} className="text-primary" />
                My Profile
              </Link>
              <Link
                to="/settings"
                className="dropdown-item rounded-2 px-3 py-2 d-flex align-items-center gap-2 small"
                onClick={() => setUserMenuOpen(false)}
              >
                <Settings size={15} className="text-primary" />
                Settings
              </Link>
              {user?.role === 'admin' && (
                <Link
                  to="/admin"
                  className="dropdown-item rounded-2 px-3 py-2 d-flex align-items-center gap-2 small"
                  onClick={() => setUserMenuOpen(false)}
                >
                  <ShieldAlert size={15} className="text-primary" />
                  Admin Dashboard
                </Link>
              )}
              <div className="border-top my-1" />
              <button
                type="button"
                className="dropdown-item rounded-2 px-3 py-2 d-flex align-items-center gap-2 small text-danger w-100"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
