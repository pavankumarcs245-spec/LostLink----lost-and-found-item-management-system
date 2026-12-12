import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Plus, MapPin, Calendar } from 'lucide-react';
import api, { CATEGORIES } from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import SmartImage from '../components/SmartImage';
import ReportFormModal from '../components/ReportFormModal';

export default function ReportsPage({ reportType }) {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isLost = reportType === 'lost';

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [locationFilter, setLocationFilter] = useState('');
  const [sort, setSort] = useState('newest');

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/reports', {
        params: {
          type: reportType,
          category,
          status,
          search,
          location: locationFilter,
          sort,
        },
      });
      setReports(data.reports || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [reportType, category, status, search, locationFilter, sort]);

  useEffect(() => {
    const timer = setTimeout(fetchReports, 200);
    return () => clearTimeout(timer);
  }, [fetchReports]);

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setStatus('All');
    setLocationFilter('');
    setSort('newest');
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isLost ? 'Lost Items' : 'Found Items'}</h1>
          <p className="page-subtitle">
            {isLost
              ? 'Help community members recover missing belongings or report something you lost.'
              : 'Browse items turned in across campus and submit a verification claim if one is yours.'}
          </p>
        </div>

        <div className="header-actions">
          <Link
            to={isLost ? '/report-lost' : '/report-found'}
            className="btn btn-outline-primary"
          >
            <Plus size={16} />
            Full Form
          </Link>
          <button type="button" className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} />
            {isLost ? 'Report Lost Item' : 'Post Found Item'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="category-pills">
        {['All', ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            className={`category-pill ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-input-icon" />
          <input
            className="input"
            placeholder="Search by item name or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <input
          className="input"
          style={{ width: 180 }}
          placeholder="Filter location..."
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
        />

        <select
          className="select filter-select"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="All">All Statuses</option>
          <option value="open">Open</option>
          <option value="claimed">Claimed / In Review</option>
          <option value="recovered">Recovered</option>
        </select>

        <select
          className="select filter-select"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          {isLost && <option value="reward_desc">Highest Reward (₹)</option>}
        </select>

        {(search || category !== 'All' || status !== 'All' || locationFilter) && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
            Reset
          </button>
        )}
      </div>

      {loading ? (
        <div className="card card-body text-center py-4 text-secondary">
          Loading {reportType} item reports...
        </div>
      ) : reports.length === 0 ? (
        <div className="empty-state">
          <p className="mb-3 fw-semibold">No {reportType} item reports match your filters.</p>
          <button type="button" className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus size={16} />
            {isLost ? 'Report a Lost Item' : 'Post a Found Item'}
          </button>
        </div>
      ) : (
        <div className={`items-grid ${user?.settings?.compactCards ? 'compact' : ''}`}>
          {reports.map((report) => (
            <article key={report._id} className="item-card">
              <Link to={`/reports/${report._id}`} className="item-thumb">
                <SmartImage
                  src={report.image}
                  alt={report.title}
                  category={report.category}
                />
              </Link>

              <div className="item-card-body">
                <div className="item-meta-row">
                  <div className="d-flex gap-1 flex-wrap">
                    <span className={`badge badge-${report.type}`}>
                      {isLost ? 'Lost' : 'Found'}
                    </span>
                    <span className={`badge badge-${report.status}`}>{report.status}</span>
                  </div>
                  {report.reward > 0 && (
                    <span className="badge badge-claimed">Reward {formatINR(report.reward)}</span>
                  )}
                </div>

                <Link to={`/reports/${report._id}`}>
                  <h3 className="item-title">{report.title}</h3>
                </Link>
                <p className="item-desc">{report.description}</p>

                <div className="item-details-list">
                  <div className="item-detail-row">
                    <span className="d-flex align-items-center gap-1">
                      <MapPin size={13} className="text-primary" />
                      {report.location}
                    </span>
                    <span>{report.category}</span>
                  </div>
                  <div className="item-detail-row">
                    <span className="d-flex align-items-center gap-1">
                      <Calendar size={13} />
                      {new Date(report.dateOccurred).toLocaleDateString('en-IN')}
                    </span>
                    <span>By {report.reporter?.name || 'Member'}</span>
                  </div>
                </div>

                <div className="item-actions">
                  <Link to={`/reports/${report._id}`} className="btn btn-primary btn-sm">
                    {report.status === 'recovered'
                      ? 'View Case'
                      : isLost
                      ? 'I Found This / Details'
                      : 'Claim Item / Details'}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {showModal && (
        <ReportFormModal
          defaultType={reportType}
          onClose={() => setShowModal(false)}
          onSaved={fetchReports}
        />
      )}
    </div>
  );
}
