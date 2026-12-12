import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import SmartImage from '../components/SmartImage';
import ReportFormModal from '../components/ReportFormModal';
import ProductFormModal from '../components/ProductFormModal';

export default function MyListingsPage() {
  const [tab, setTab] = useState('reports');
  const [myReports, setMyReports] = useState([]);
  const [claimedReports, setClaimedReports] = useState([]);
  const [myProducts, setMyProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingReport, setEditingReport] = useState(null);
  const [creatingReportType, setCreatingReportType] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);
  const [creatingProduct, setCreatingProduct] = useState(false);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [reportsRes, productsRes] = await Promise.all([
        api.get('/reports/mine'),
        api.get('/products/mine'),
      ]);
      setMyReports(reportsRes.data.reports || []);
      setClaimedReports(reportsRes.data.claimedReports || []);
      setMyProducts(productsRes.data.products || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleDeleteReport = async (id) => {
    if (!window.confirm('Delete this report?')) return;
    setError('');
    try {
      await api.delete(`/reports/${id}`);
      await loadListings();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete report.');
    }
  };

  const handleMarkRecovered = async (id) => {
    setError('');
    try {
      await api.patch(`/reports/${id}/status`, { status: 'recovered' });
      await loadListings();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to mark report as recovered.');
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Delete this product listing?')) return;
    setError('');
    try {
      await api.delete(`/products/${id}`);
      await loadListings();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product listing.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Listings</h1>
          <p className="page-subtitle">
            Manage your lost &amp; found reports, campus products, and submitted claims.
          </p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setCreatingReportType('lost')}
          >
            <Plus size={16} />
            New Report
          </button>
          <button
            type="button"
            className="btn btn-cta"
            onClick={() => setCreatingProduct(true)}
          >
            <Plus size={16} />
            New Product
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'reports' ? 'active' : ''}`}
          onClick={() => setTab('reports')}
        >
          My Reports ({myReports.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'products' ? 'active' : ''}`}
          onClick={() => setTab('products')}
        >
          My Products ({myProducts.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'claims' ? 'active' : ''}`}
          onClick={() => setTab('claims')}
        >
          Claims I Submitted ({claimedReports.length})
        </button>
      </div>

      {loading ? (
        <div className="card card-body">Loading your listings...</div>
      ) : tab === 'reports' ? (
        myReports.length === 0 ? (
          <div className="empty-state">
            You haven&apos;t posted any lost or found reports yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {myReports.map((report) => (
              <div key={report._id} className="card card-body">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 6,
                        background: '#ffffff',
                        border: '1px solid var(--border)',
                        overflow: 'hidden',
                        flexShrink: 0,
                        padding: 4,
                      }}
                    >
                      <SmartImage
                        src={report.image}
                        alt={report.title}
                        category={report.category}
                        style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                      />
                    </div>
                    <div>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                        <span className={`badge badge-${report.type}`}>{report.type}</span>
                        <span className={`badge badge-${report.status}`}>{report.status}</span>
                        <span className="badge badge-neutral">{report.category}</span>
                        {report.reward > 0 && (
                          <span className="badge badge-claimed">
                            Reward {formatINR(report.reward)}
                          </span>
                        )}
                        {report.claims?.length > 0 && (
                          <span className="badge badge-claimed">
                            {report.claims.length} claim(s)
                          </span>
                        )}
                      </div>
                      <Link to={`/reports/${report._id}`}>
                        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{report.title}</h3>
                      </Link>
                      <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>
                        {report.location} &middot;{' '}
                        {new Date(report.dateOccurred).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link to={`/reports/${report._id}`} className="btn btn-secondary btn-sm">
                      View / Claims
                    </Link>
                    {report.status !== 'recovered' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleMarkRecovered(report._id)}
                      >
                        <CheckCircle2 size={14} />
                        Recovered
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditingReport(report)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteReport(report._id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'products' ? (
        myProducts.length === 0 ? (
          <div className="empty-state">You haven&apos;t listed any products yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {myProducts.map((product) => (
              <div key={product._id} className="card card-body">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 60,
                        height: 60,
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
                    </div>
                    <div>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                        <span className="badge badge-neutral">{product.category}</span>
                        <span className="badge badge-available">{product.condition}</span>
                        <span className="badge badge-neutral">Stock: {product.stock}</span>
                      </div>
                      <Link to={`/products/${product._id}`}>
                        <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{product.title}</h3>
                      </Link>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {formatINR(product.price)}{' '}
                        <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
                          &middot; {product.location}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditingProduct(product)}
                    >
                      <Pencil size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDeleteProduct(product._id)}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : claimedReports.length === 0 ? (
        <div className="empty-state">You haven&apos;t submitted claims on other reports yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {claimedReports.map((report) => (
            <div key={report._id} className="card card-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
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
                      src={report.image}
                      alt={report.title}
                      category={report.category}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                      <span className={`badge badge-${report.type}`}>{report.type}</span>
                      <span className={`badge badge-${report.status}`}>{report.status}</span>
                    </div>
                    <Link to={`/reports/${report._id}`}>
                      <h3 style={{ margin: '0 0 4px', fontSize: 16 }}>{report.title}</h3>
                    </Link>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                      Posted by {report.reporter?.name} &middot; {report.location}
                    </div>
                  </div>
                </div>
                <Link to={`/reports/${report._id}`} className="btn btn-secondary btn-sm">
                  View Status
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {(editingReport || creatingReportType) && (
        <ReportFormModal
          defaultType={creatingReportType || 'lost'}
          initialData={editingReport}
          onClose={() => {
            setEditingReport(null);
            setCreatingReportType(null);
          }}
          onSaved={loadListings}
        />
      )}

      {(editingProduct || creatingProduct) && (
        <ProductFormModal
          initialData={editingProduct}
          onClose={() => {
            setEditingProduct(null);
            setCreatingProduct(false);
          }}
          onSaved={loadListings}
        />
      )}
    </div>
  );
}
