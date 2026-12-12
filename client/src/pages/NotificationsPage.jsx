import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, Trash2, MessageSquare } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllRead,
    deleteNotification,
    fetchNotifications,
  } = useNotifications();

  const [filter, setFilter] = useState('all');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  const handleMarkRead = async (id) => {
    setError('');
    try {
      await markAsRead(id);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark notification as read.');
    }
  };

  const handleMarkAll = async () => {
    setError('');
    try {
      await markAllRead();
      setToast('All notifications marked as read.');
      setTimeout(() => setToast(''), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not mark notifications read.');
    }
  };

  const handleDelete = async (id) => {
    setError('');
    try {
      await deleteNotification(id);
      setToast('Notification removed.');
      setTimeout(() => setToast(''), 2200);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete notification.');
    }
  };

  const visibleNotifications =
    filter === 'unread' ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title d-flex align-items-center gap-2">
            <Bell size={22} className="text-primary" />
            Notifications &amp; Status Updates
          </h1>
          <p className="page-subtitle">
            Real-time alerts for claims, report status transitions, owner messages, and admin updates.
          </p>
        </div>

        <div className="header-actions">
          <Link to="/messages" className="btn btn-outline-primary btn-sm">
            <MessageSquare size={15} />
            Message Inbox
          </Link>
          {unreadCount > 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleMarkAll}>
              <CheckCheck size={16} />
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All Alerts ({notifications.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${filter === 'unread' ? 'active' : ''}`}
          onClick={() => setFilter('unread')}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {loading && visibleNotifications.length === 0 ? (
        <div className="card card-body text-center py-4 text-secondary">
          Loading notifications...
        </div>
      ) : visibleNotifications.length === 0 ? (
        <div className="empty-state">
          {filter === 'unread'
            ? 'You are all caught up! No unread notifications.'
            : 'You have no notifications yet.'}
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {visibleNotifications.map((n) => (
            <div
              key={n._id}
              className={`card card-body ${
                n.isRead ? '' : 'border-primary bg-primary bg-opacity-10'
              }`}
            >
              <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                    <span className="badge badge-found text-capitalize">
                      {n.type.replace('_', ' ')}
                    </span>
                    {!n.isRead && <span className="badge bg-primary text-white">New</span>}
                    <span className="small text-muted">
                      {new Date(n.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <h6 className="fw-bold mb-1">{n.title}</h6>
                  <p className="mb-0 small text-secondary">{n.message}</p>
                </div>

                <div className="d-flex gap-2 flex-wrap">
                  {n.relatedReport && (
                    <Link
                      to={`/reports/${n.relatedReport._id || n.relatedReport}`}
                      className="btn btn-secondary btn-sm"
                    >
                      <ExternalLink size={14} />
                      View Report
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => handleMarkRead(n._id)}
                    >
                      Mark Read
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(n._id)}
                    aria-label="Delete notification"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
