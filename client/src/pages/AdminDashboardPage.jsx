import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  FileText,
  CheckCircle2,
  ShieldAlert,
  Trash2,
  Search,
  ExternalLink,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const [tab, setTab] = useState('users');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);

  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('All');
  const [userActiveFilter, setUserActiveFilter] = useState('All');

  const [reportSearch, setReportSearch] = useState('');
  const [reportTypeFilter, setReportTypeFilter] = useState('All');
  const [reportStatusFilter, setReportStatusFilter] = useState('All');
  const [adminNotes, setAdminNotes] = useState({});

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userParams = { search: userSearch };
      if (userRoleFilter !== 'All') userParams.role = userRoleFilter;
      if (userActiveFilter !== 'All') userParams.isActive = userActiveFilter;

      const reportParams = { search: reportSearch, status: reportStatusFilter };
      if (reportTypeFilter !== 'All') reportParams.type = reportTypeFilter;

      const [overviewRes, usersRes, reportsRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users', { params: userParams }),
        api.get('/admin/reports', { params: reportParams }),
      ]);
      setStats(overviewRes.data.stats);
      setUsers(usersRes.data.users || []);
      setReports(reportsRes.data.reports || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [userSearch, userRoleFilter, userActiveFilter, reportSearch, reportTypeFilter, reportStatusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadAdminData, 180);
    return () => clearTimeout(timer);
  }, [loadAdminData]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const handleToggleRole = async (target) => {
    const nextRole = target.role === 'admin' ? 'member' : 'admin';
    setError('');
    try {
      await api.patch(`/admin/users/${target._id}`, { role: nextRole });
      showToast(`${target.name} is now ${nextRole}.`);
      loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user role.');
    }
  };

  const handleToggleActive = async (target) => {
    const nextActive = target.isActive === false;
    setError('');
    try {
      await api.patch(`/admin/users/${target._id}`, { isActive: nextActive });
      showToast(`${target.name} ${nextActive ? 'activated' : 'suspended'}.`);
      loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user status.');
    }
  };

  const handleDeleteUser = async (target) => {
    if (!window.confirm(`Delete user "${target.name}" and all their listings?`)) return;
    setError('');
    try {
      await api.delete(`/admin/users/${target._id}`);
      showToast('User removed.');
      loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete user.');
    }
  };

  const handleReportStatus = async (reportId, status) => {
    setError('');
    try {
      const note = adminNotes[reportId]?.trim();
      await api.patch(`/admin/reports/${reportId}/status`, {
        status,
        adminNote: note || undefined,
      });
      setAdminNotes((prev) => ({ ...prev, [reportId]: '' }));
      showToast(`Report updated to ${status} and stakeholders notified.`);
      loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update report status.');
    }
  };

  const handleDeleteReport = async (reportId) => {
    if (!window.confirm('Delete this report permanently?')) return;
    setError('');
    try {
      await api.delete(`/admin/reports/${reportId}`);
      showToast('Report deleted.');
      loadAdminData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete report.');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title d-flex align-items-center gap-2">
            <ShieldAlert size={22} className="text-primary" />
            Admin Dashboard
          </h1>
          <p className="page-subtitle">
            Manage registered users, moderate lost &amp; found reports, and trigger status updates.
          </p>
        </div>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">
              <span>Total Users</span>
              <Users size={17} className="text-primary" />
            </div>
            <div className="stat-value">{stats.totalUsers}</div>
            <div className="stat-hint">
              Active: {stats.activeUsers} &middot; Admins: {stats.adminUsers}
              {typeof stats.suspendedUsers === 'number' && stats.suspendedUsers > 0
                ? ` · Suspended: ${stats.suspendedUsers}`
                : ''}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <span>Total Reports</span>
              <FileText size={17} className="text-primary" />
            </div>
            <div className="stat-value">{stats.totalReports}</div>
            <div className="stat-hint">
              Lost: {stats.openLostReports} &middot; Found: {stats.openFoundReports}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <span>Recovered Cases</span>
              <CheckCircle2 size={17} className="text-success" />
            </div>
            <div className="stat-value">{stats.recoveredReports}</div>
            <div className="stat-hint">
              Inquiries: {stats.totalMessages}
              {typeof stats.pendingClaimsCount === 'number'
                ? ` · Pending claims: ${stats.pendingClaimsCount}`
                : ''}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-label">
              <span>Store &amp; Orders</span>
              <ShieldAlert size={17} className="text-primary" />
            </div>
            <div className="stat-value">{stats.totalProducts}</div>
            <div className="stat-hint">Completed Orders: {stats.totalOrders}</div>
          </div>
        </div>
      )}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'users' ? 'active' : ''}`}
          onClick={() => setTab('users')}
        >
          Manage Users ({users.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'reports' ? 'active' : ''}`}
          onClick={() => setTab('reports')}
        >
          Manage Reports ({reports.length})
        </button>
      </div>

      {tab === 'users' ? (
        <div className="card">
          <div className="card-header flex-wrap gap-2">
            <h2 className="card-title">Registered Accounts</h2>
            <div className="d-flex gap-2 flex-wrap">
              <div className="search-input-wrap" style={{ minWidth: 220 }}>
                <Search size={15} className="search-input-icon" />
                <input
                  className="input"
                  placeholder="Search name, email, campus..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
              </div>
              <select
                className="select filter-select"
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                aria-label="Filter users by role"
              >
                <option value="All">All Roles</option>
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <select
                className="select filter-select"
                value={userActiveFilter}
                onChange={(e) => setUserActiveFilter(e.target.value)}
                aria-label="Filter users by status"
              >
                <option value="All">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Suspended</option>
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Campus</th>
                  <th>Reports</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-4">
                      Loading users...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-4 text-secondary">
                      No matching users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelf = u._id === currentUser?._id;
                    return (
                      <tr key={u._id}>
                        <td className="fw-semibold">{u.name}</td>
                        <td className="small text-secondary">{u.email}</td>
                        <td className="small">{u.campusLocation}</td>
                        <td className="small">{u.reportCount ?? '—'}</td>
                        <td>
                          <span
                            className={`badge ${
                              u.role === 'admin' ? 'bg-primary text-white' : 'badge-neutral'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              u.isActive === false ? 'badge-lost' : 'badge-available'
                            }`}
                          >
                            {u.isActive === false ? 'Suspended' : 'Active'}
                          </span>
                        </td>
                        <td className="text-end">
                          <div className="d-inline-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isSelf}
                              onClick={() => handleToggleRole(u)}
                            >
                              {u.role === 'admin' ? 'Make Member' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={isSelf}
                              onClick={() => handleToggleActive(u)}
                            >
                              {u.isActive === false ? 'Activate' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              disabled={isSelf}
                              onClick={() => handleDeleteUser(u)}
                              aria-label="Delete user"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header flex-wrap gap-2">
            <h2 className="card-title">All Lost &amp; Found Reports</h2>
            <div className="d-flex gap-2 flex-wrap">
              <div className="search-input-wrap" style={{ minWidth: 220 }}>
                <Search size={15} className="search-input-icon" />
                <input
                  className="input"
                  placeholder="Search title, location..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                />
              </div>
              <select
                className="select filter-select"
                value={reportTypeFilter}
                onChange={(e) => setReportTypeFilter(e.target.value)}
                aria-label="Filter reports by type"
              >
                <option value="All">All Types</option>
                <option value="lost">Lost</option>
                <option value="found">Found</option>
              </select>
              <select
                className="select filter-select"
                value={reportStatusFilter}
                onChange={(e) => setReportStatusFilter(e.target.value)}
                aria-label="Filter reports by status"
              >
                <option value="All">All Statuses</option>
                <option value="open">Open</option>
                <option value="claimed">Claimed</option>
                <option value="recovered">Recovered</option>
              </select>
            </div>
          </div>
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Item Title</th>
                  <th>Type</th>
                  <th>Reporter</th>
                  <th>Location</th>
                  <th>Admin Note</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-4 text-secondary">
                      No matching reports found.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r._id}>
                      <td className="fw-semibold">{r.title}</td>
                      <td>
                        <span className={`badge badge-${r.type}`}>{r.type}</span>
                      </td>
                      <td className="small">{r.reporter?.name || 'Member'}</td>
                      <td className="small">{r.location}</td>
                      <td>
                        <input
                          className="form-control form-control-sm"
                          style={{ minWidth: 150 }}
                          placeholder={r.adminNote || 'Optional admin note...'}
                          value={adminNotes[r._id] || ''}
                          onChange={(e) =>
                            setAdminNotes((prev) => ({ ...prev, [r._id]: e.target.value }))
                          }
                        />
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          style={{ width: 130 }}
                          value={r.status}
                          onChange={(e) => handleReportStatus(r._id, e.target.value)}
                        >
                          <option value="open">open</option>
                          <option value="claimed">claimed</option>
                          <option value="recovered">recovered</option>
                        </select>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-2">
                          <Link
                            to={`/reports/${r._id}`}
                            className="btn btn-secondary btn-sm"
                            aria-label="View report"
                          >
                            <ExternalLink size={14} />
                          </Link>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteReport(r._id)}
                            aria-label="Delete report"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
