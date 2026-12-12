import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  SearchX,
  PackageCheck,
  CheckCircle2,
  ShoppingBag,
  Plus,
  MapPin,
  ArrowRight,
  ShoppingCart,
  Bell,
  MessageSquare,
} from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useNotifications } from '../context/NotificationContext';
import SmartImage from '../components/SmartImage';
import ProductFormModal from '../components/ProductFormModal';

export default function HomePage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { unreadCount } = useNotifications();

  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [showProductModal, setShowProductModal] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/reports/dashboard');
      setDashboard(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickAdd = async (productId) => {
    try {
      await addToCart(productId, 1);
      setToast('Item added to your cart.');
      setTimeout(() => setToast(''), 2500);
      loadDashboard();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to add item.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome back, {user?.name?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Monitor live lost &amp; found cases, respond to messages, and browse campus essentials.
          </p>
        </div>

        <div className="header-actions">
          <Link to="/report-lost" className="btn btn-outline-primary">
            <Plus size={16} />
            Report Lost
          </Link>
          <Link to="/report-found" className="btn btn-primary">
            <Plus size={16} />
            Post Found
          </Link>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowProductModal(true)}
          >
            <Plus size={16} />
            List Product
          </button>
        </div>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div className="card card-body text-center py-4 text-secondary">
          Loading live community &amp; personal statistics...
        </div>
      ) : dashboard ? (
        <>
          {/* Community & Personal Statistics */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">
                <span>Active Lost Reports</span>
                <SearchX size={17} color="var(--danger)" />
              </div>
              <div className="stat-value">{dashboard.community.openLostCount}</div>
              <div className="stat-hint">
                Reported by you: <strong>{dashboard.personal.myLostCount}</strong>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">
                <span>Found Items Waiting</span>
                <PackageCheck size={17} color="var(--info)" />
              </div>
              <div className="stat-value">{dashboard.community.openFoundCount}</div>
              <div className="stat-hint">
                Posted by you: <strong>{dashboard.personal.myFoundCount}</strong>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">
                <span>Items Recovered</span>
                <CheckCircle2 size={17} color="var(--success)" />
              </div>
              <div className="stat-value">{dashboard.community.recoveredTotalCount}</div>
              <div className="stat-hint">
                Your recovered: <strong>{dashboard.personal.myRecoveredCount}</strong>
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-label">
                <span>Store &amp; Activity</span>
                <ShoppingBag size={17} color="var(--accent)" />
              </div>
              <div className="stat-value">{dashboard.community.availableProductsCount}</div>
              <div className="stat-hint">
                Cart: {dashboard.personal.cartItemsCount} &middot; Orders:{' '}
                {dashboard.personal.myOrdersCount}
              </div>
            </div>
          </div>

          {/* Personal Alerts & Inbox Strip */}
          <div className="row g-3 mb-4">
            <div className="col-md-6">
              <Link
                to="/notifications"
                className="card card-body d-flex flex-row align-items-center justify-content-between text-decoration-none hover-row"
              >
                <div className="d-flex align-items-center gap-3">
                  <div className="trust-icon">
                    <Bell size={18} />
                  </div>
                  <div>
                    <div className="fw-bold text-dark">Unread Notifications</div>
                    <div className="small text-secondary">
                      Claims, recovery status changes, and admin alerts
                    </div>
                  </div>
                </div>
                <span className="badge badge-found fs-6 px-3 py-2">
                  {dashboard.personal.unreadNotificationsCount ?? unreadCount}
                </span>
              </Link>
            </div>

            <div className="col-md-6">
              <Link
                to="/messages"
                className="card card-body d-flex flex-row align-items-center justify-content-between text-decoration-none hover-row"
              >
                <div className="d-flex align-items-center gap-3">
                  <div className="trust-icon">
                    <MessageSquare size={18} />
                  </div>
                  <div>
                    <div className="fw-bold text-dark">Open Owner Messages</div>
                    <div className="small text-secondary">
                      Direct inquiries awaiting reply in your inbox
                    </div>
                  </div>
                </div>
                <span className="badge badge-claimed fs-6 px-3 py-2">
                  {dashboard.personal.unreadMessagesCount ?? 0}
                </span>
              </Link>
            </div>
          </div>

          <div className="dashboard-split">
            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Recent Lost &amp; Found Reports</h2>
                <Link
                  to="/lost-items"
                  style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}
                >
                  Browse all{' '}
                  <ArrowRight size={13} style={{ display: 'inline', verticalAlign: 'middle' }} />
                </Link>
              </div>
              <div className="card-body p-0">
                {dashboard.recentReports.length === 0 ? (
                  <div className="p-4 text-secondary">
                    No lost or found reports yet. Use the buttons above to create the first report.
                  </div>
                ) : (
                  dashboard.recentReports.map((report) => (
                    <Link
                      key={report._id}
                      to={`/reports/${report._id}`}
                      className="hover-row"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '12px 18px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <div
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 6,
                            background: '#ffffff',
                            border: '1px solid var(--border)',
                            overflow: 'hidden',
                            flexShrink: 0,
                            padding: 3,
                          }}
                        >
                          <SmartImage
                            src={report.image}
                            alt={report.title}
                            category={report.category}
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="d-flex align-items-center gap-1 flex-wrap mb-1">
                            <span className={`badge badge-${report.type}`}>
                              {report.type === 'lost' ? 'Lost' : 'Found'}
                            </span>
                            <span className={`badge badge-${report.status}`}>{report.status}</span>
                            {report.reward > 0 && (
                              <span className="badge badge-claimed">
                                Reward {formatINR(report.reward)}
                              </span>
                            )}
                          </div>
                          <div className="fw-semibold text-truncate text-dark">{report.title}</div>
                          <div className="small text-secondary d-flex align-items-center gap-1 mt-1">
                            <MapPin size={12} className="text-primary" />
                            <span>{report.location}</span>
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={16} color="var(--text-muted)" className="flex-shrink-0" />
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">Trending Campus Products</h2>
                <Link
                  to="/products"
                  style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}
                >
                  View all{' '}
                  <ArrowRight size={13} style={{ display: 'inline', verticalAlign: 'middle' }} />
                </Link>
              </div>
              <div className="card-body d-flex flex-column gap-3">
                {dashboard.recentProducts.length === 0 ? (
                  <div className="text-secondary">
                    No products listed yet. List stationery, books, or electronics to share with your
                    campus.
                  </div>
                ) : (
                  dashboard.recentProducts.map((product) => (
                    <div
                      key={product._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        paddingBottom: 12,
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <Link
                          to={`/products/${product._id}`}
                          style={{
                            width: 56,
                            height: 56,
                            borderRadius: 6,
                            background: '#ffffff',
                            border: '1px solid var(--border)',
                            overflow: 'hidden',
                            flexShrink: 0,
                            padding: 4,
                          }}
                        >
                          <SmartImage
                            src={product.image}
                            alt={product.title}
                            category={product.category}
                            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          />
                        </Link>
                        <div style={{ minWidth: 0 }}>
                          <Link
                            to={`/products/${product._id}`}
                            className="fw-semibold d-block text-truncate text-dark"
                          >
                            {product.title}
                          </Link>
                          <div className="small fw-bold text-dark">
                            {formatINR(product.price)}{' '}
                            <span className="fw-normal text-secondary">
                              &middot; {product.category}
                            </span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleQuickAdd(product._id)}
                      >
                        <ShoppingCart size={14} />
                        Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      ) : null}

      {showProductModal && (
        <ProductFormModal
          onClose={() => setShowProductModal(false)}
          onSaved={loadDashboard}
        />
      )}
    </div>
  );
}
