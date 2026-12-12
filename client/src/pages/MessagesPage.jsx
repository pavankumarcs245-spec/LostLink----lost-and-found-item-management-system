import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Send, Inbox, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import api from '../api/client';

export default function MessagesPage() {
  const [tab, setTab] = useState('received');
  const [statusFilter, setStatusFilter] = useState('all');
  const [received, setReceived] = useState([]);
  const [sent, setSent] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/messages/mine');
      setReceived(data.received || []);
      setSent(data.sent || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handleReply = async (msgId) => {
    const replyText = replyDrafts[msgId]?.trim();
    if (!replyText) return;
    setError('');
    try {
      await api.patch(`/messages/${msgId}/reply`, { reply: replyText });
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
      setToast('Reply sent and sender notified.');
      setTimeout(() => setToast(''), 2500);
      loadMessages();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send reply.');
    }
  };

  const openReceivedCount = received.filter((m) => m.status === 'open').length;
  const activeList = (tab === 'received' ? received : sent).filter((m) =>
    statusFilter === 'all' ? true : m.status === statusFilter
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title d-flex align-items-center gap-2">
            <MessageSquare size={22} className="text-primary" />
            Owner Contact Inbox
          </h1>
          <p className="page-subtitle">
            Manage incoming inquiries on your reports and track messages you sent to item owners.
          </p>
        </div>

        <div className="header-actions">
          <select
            className="select filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter messages by status"
          >
            <option value="all">All Messages</option>
            <option value="open">Awaiting Reply</option>
            <option value="replied">Replied</option>
          </select>
        </div>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${tab === 'received' ? 'active' : ''}`}
          onClick={() => setTab('received')}
        >
          <Inbox size={15} />
          Received ({received.length})
          {openReceivedCount > 0 && (
            <span className="badge badge-claimed ms-1">{openReceivedCount} open</span>
          )}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'sent' ? 'active' : ''}`}
          onClick={() => setTab('sent')}
        >
          <ArrowUpRight size={15} />
          Sent ({sent.length})
        </button>
      </div>

      {loading ? (
        <div className="card card-body text-center py-4 text-secondary">Loading messages...</div>
      ) : activeList.length === 0 ? (
        <div className="empty-state">
          {tab === 'received'
            ? 'No incoming messages match this filter.'
            : 'No sent messages match this filter.'}
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {activeList.map((msg) => (
            <div key={msg._id} className="card card-body">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                <div>
                  <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                    <span
                      className={`badge ${
                        msg.status === 'replied' ? 'badge-recovered' : 'badge-claimed'
                      }`}
                    >
                      {msg.status === 'replied' ? 'Replied' : 'Open Inquiry'}
                    </span>
                    {msg.report && (
                      <span className={`badge badge-${msg.report.type}`}>
                        {msg.report.type} &middot; {msg.report.status}
                      </span>
                    )}
                    <span className="small text-muted">
                      {new Date(msg.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <h6 className="fw-bold mb-1">{msg.subject}</h6>
                  <div className="small text-secondary">
                    {tab === 'received' ? (
                      <>
                        From: <strong>{msg.sender?.name || 'Member'}</strong>
                        {msg.sender?.campusLocation ? ` (${msg.sender.campusLocation})` : ''}
                        {msg.sender?.email ? ` · ${msg.sender.email}` : ''}
                      </>
                    ) : (
                      <>
                        To: <strong>{msg.recipient?.name || 'Reporter'}</strong>
                        {msg.recipient?.campusLocation ? ` (${msg.recipient.campusLocation})` : ''}
                      </>
                    )}
                  </div>
                </div>

                {msg.report && (
                  <Link to={`/reports/${msg.report._id}`} className="btn btn-secondary btn-sm">
                    Open Report
                  </Link>
                )}
              </div>

              <p className="p-3 rounded bg-light border mb-2 small">{msg.message}</p>

              {msg.reply ? (
                <div className="p-3 rounded border border-success bg-success bg-opacity-10 small d-flex align-items-start gap-2">
                  <CheckCircle2 size={16} className="text-success flex-shrink-0 mt-1" />
                  <div>
                    <strong>{tab === 'received' ? 'Your Reply:' : 'Owner Reply:'}</strong>{' '}
                    {msg.reply}
                  </div>
                </div>
              ) : (
                tab === 'received' && (
                  <div className="d-flex gap-2 mt-2">
                    <input
                      className="form-control"
                      placeholder="Write a reply with verification or campus pickup details..."
                      value={replyDrafts[msg._id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [msg._id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleReply(msg._id)}
                    >
                      <Send size={14} />
                      Reply
                    </button>
                  </div>
                )
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
