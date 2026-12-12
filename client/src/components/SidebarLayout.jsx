import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingBag,
  SearchX,
  PackageCheck,
  PlusCircle,
  FolderKanban,
  MessageSquare,
  ShoppingCart,
  UserCircle,
  Settings,
  LogOut,
  Bell,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useNotifications } from '../context/NotificationContext';
import AppNavbar from './AppNavbar';
import Footer from './Footer';

const WORKSPACE_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/lost-items', label: 'Lost Items', icon: SearchX },
  { to: '/found-items', label: 'Found Items', icon: PackageCheck },
  { to: '/report-lost', label: 'Report Lost', icon: PlusCircle },
  { to: '/report-found', label: 'Post Found', icon: PlusCircle },
  { to: '/my-listings', label: 'My Listings', icon: FolderKanban },
  { to: '/messages', label: 'Messages', icon: MessageSquare },
  { to: '/notifications', label: 'Notifications', icon: Bell, badgeType: 'notif' },
];

const MARKETPLACE_ITEMS = [
  { to: '/products', label: 'Campus Store', icon: ShoppingBag },
  { to: '/cart', label: 'Cart & Orders', icon: ShoppingCart, badgeType: 'cart' },
];

const ACCOUNT_ITEMS = [
  { to: '/account', label: 'Profile & Payments', icon: UserCircle },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export default function SidebarLayout() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderNavLink = (item) => {
    const Icon = item.icon;
    const badgeCount =
      item.badgeType === 'cart'
        ? cart.totalItems
        : item.badgeType === 'notif'
        ? unreadCount
        : 0;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        title={item.label}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
      >
        <span className="sidebar-link-left">
          <Icon size={17} strokeWidth={1.9} className="flex-shrink-0" />
          <span className="sidebar-link-label">{item.label}</span>
        </span>
        {badgeCount > 0 && <span className="sidebar-badge">{badgeCount}</span>}
      </NavLink>
    );
  };

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Main navigation">
        <Link to="/" className="sidebar-brand" onClick={() => setMobileOpen(false)}>
          <div className="brand-mark">LL</div>
          <div className="brand-text">
            <h1>LostLink</h1>
            <span>Lost &amp; Found System</span>
          </div>
        </Link>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Lost &amp; Found Hub</div>
          {WORKSPACE_ITEMS.map(renderNavLink)}

          <div className="nav-section-label mt-2">Campus Store</div>
          {MARKETPLACE_ITEMS.map(renderNavLink)}

          {user?.role === 'admin' && (
            <>
              <div className="nav-section-label mt-2">Administration</div>
              <NavLink
                to="/admin"
                title="Admin Dashboard"
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <span className="sidebar-link-left">
                  <ShieldAlert size={17} strokeWidth={1.9} className="flex-shrink-0" />
                  <span className="sidebar-link-label">Admin Dashboard</span>
                </span>
              </NavLink>
            </>
          )}

          <div className="nav-section-label mt-2">Account</div>
          {ACCOUNT_ITEMS.map(renderNavLink)}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user-chip">
            <div className="user-avatar-circle">{initials}</div>
            <div className="user-chip-meta">
              <div className="user-chip-name">{user?.name}</div>
              <div className="user-chip-email">{user?.email}</div>
            </div>
          </div>
          <button
            type="button"
            className="sidebar-link logout-btn"
            onClick={handleLogout}
            title="Logout"
          >
            <span className="sidebar-link-left">
              <LogOut size={17} strokeWidth={1.9} className="flex-shrink-0" />
              <span className="sidebar-link-label">Logout</span>
            </span>
          </button>
        </div>
      </aside>

      <div className="workspace-column">
        <AppNavbar
          mobileOpen={mobileOpen}
          onToggleMobile={() => setMobileOpen((prev) => !prev)}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
        />

        <main className="main-content">
          <div className="page-container">
            <Outlet />
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}
