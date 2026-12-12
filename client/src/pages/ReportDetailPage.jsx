import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Calendar,
  CheckCircle2,
  Pencil,
  Trash2,
  MessageSquare,
  Send,
  ShieldAlert,
} from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import SmartImage from '../components/SmartImage';
import ReportFormModal from '../components/ReportFormModal';

export default function ReportDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [report, setReport] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [recoveryNote, setRecoveryNote] = useState('');

  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const [showEdit, setShowEdit] = useState(false);

  const fetchThread = useCallback(async (reportId) => {
    try {
      const { data } = await api.get(`/messages/report/${reportId}`);
      setThreadMessages(data.messages || []);
    } catch {
      // Gracefully ignore if thread endpoint unavailable
    }
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/reports/${id}`);
      setReport(data.report);
      setContactSubject(`Inquiry regarding "${data.report.title}"`);
      fetchThread(id);
    } catch (err) {
      setError(err.response?.data?.message || 'Report not found.');
    } finally {
      setLoading(false);
    }
  }, [id, fetchThread]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmittingClaim(true);
    try {
      const { data } = await api.post(`/reports/${report._id}/claims`, { note: claimNote });
      setReport(data.report);
      setClaimNote('');
      setToast(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit claim.');
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    setError('');
    setSendingMsg(true);
    try {
      const { data } = await api.post('/messages', {
        reportId: report._id,
        subject: contactSubject,
        message: contactMessage,
      });
      setContactMessage('');
      setToast(data.message || 'Message sent to item owner.');
      fetchThread(report._id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReplyInThread = async (msgId) => {
    const replyText = replyDrafts[msgId]?.trim();
    if (!replyText) return;
    setError('');
    try {
      await api.patch(`/messages/${msgId}/reply`, { reply: replyText });
      setReplyDrafts((prev) => ({ ...prev, [msgId]: '' }));
      setToast('Reply sent and requester notified.');
      fetchThread(report._id);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send reply.');
    }
  };

  const handleResolveClaim = async (claimId, action) => {
    setError('');
    try {
      const { data } = await api.put(`/reports/${report._id}/claims/${claimId}`, { action });
      setReport(data.report);
      setToast(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update claim.');
    }
  };

  const handleMarkStatus = async (status) => {
    setError('');
    try {
      await api.patch(`/reports/${report._id}/status`, {
        status,
        recoveryNote: status === 'recovered' ? recoveryNote.trim() : undefined,
      });
      setToast(`Marked report as ${status}.`);
      setRecoveryNote('');
      fetchReport();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update status.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this report permanently?')) return;
    try {
      await api.delete(`/reports/${report._id}`);
      navigate(report.type === 'lost' ? '/lost-items' : '/found-items');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete report.');
    }
  };

  if (loading) {
    return (
      <div className="card card-body text-center py-4 text-secondary">
        Loading report details...
      </div>
    );
  }
  if (!report) {
    return (
      <div className="card card-body">
        <p className="mb-3">{error || 'Report not found.'}</p>
        <Link to="/lost-items" className="btn btn-secondary">
          Back to Reports
        </Link>
      </div>
    );
  }

  const isOwner = user?._id === report.reporter?._id;
  const backPath = report.type === 'lost' ? '/lost-items' : '/found-items';

  return (
    <div>
      <div className="mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <Link to={backPath} className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} />
          Back to {report.type === 'lost' ? 'Lost Items' : 'Found Items'}
        </Link>
        <Link to="/messages" className="btn btn-outline-primary btn-sm">
          <MessageSquare size={14} />
          Open Full Inbox
        </Link>
      </div>

      {toast && <div className="alert alert-success">{toast}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="detail-grid">
        <div className="detail-image-box">
          <SmartImage
            src={report.image}
            alt={report.title}
            category={report.category}
          />
        </div>

        <div className="d-flex flex-column gap-3">
          <div className="card card-body">
            <div className="d-flex gap-2 mb-2 flex-wrap">
              <span className={`badge badge-${report.type}`}>
                {report.type === 'lost' ? 'Lost Item' : 'Found Item'}
              </span>
              <span className={`badge badge-${report.status}`}>{report.status}</span>
              <span className="badge badge-neutral">{report.category}</span>
              {report.reward > 0 && (
                <span className="badge badge-claimed">Reward: {formatINR(report.reward)}</span>
              )}
            </div>

            <h1 className="h4 fw-bold mb-2">{report.title}</h1>

            <p className="text-secondary mb-3" style={{ whiteSpace: 'pre-line' }}>
              {report.description}
            </p>

            <div className="p-3 rounded border bg-light d-flex flex-column gap-2 small mb-3">
              <div className="d-flex align-items-center gap-2">
                <MapPin size={14} className="text-primary flex-shrink-0" />
                <span>
                  <strong>Location:</strong> {report.location}
                </span>
              </div>
              <div className="d-flex align-items-center gap-2">
                <Calendar size={14} className="text-primary flex-shrink-0" />
                <span>
                  <strong>Date:</strong> {new Date(report.dateOccurred).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div>
                <strong>Reported by:</strong> {report.reporter?.name} (
                {report.reporter?.campusLocation})
              </div>
              {report.reporter?.email && (
                <div>
                  <strong>Contact Email:</strong> {report.reporter.email}
                </div>
              )}
              {report.reporter?.phone && (
                <div>
                  <strong>Contact Phone:</strong> {report.reporter.phone}
                </div>
              )}
              {report.identifyingDetails && (
                <div>
                  <strong>Identifying Note:</strong> {report.identifyingDetails}
                </div>
              )}
              {report.status === 'recovered' && report.recoveredAt && (
                <div className="text-success fw-medium">
                  <strong>Recovered on:</strong>{' '}
                  {new Date(report.recoveredAt).toLocaleString('en-IN')}
                </div>
              )}
              {report.recoveryNote && (
                <div>
                  <strong>Recovery Note:</strong> {report.recoveryNote}
                </div>
              )}
              {report.adminNote && (
                <div className="d-flex align-items-start gap-1 text-primary">
                  <ShieldAlert size={14} className="mt-1 flex-shrink-0" />
                  <span>
                    <strong>Admin Note:</strong> {report.adminNote}
                  </span>
                </div>
              )}
            </div>

            {isOwner ? (
              <div>
                {report.status !== 'recovered' && (
                  <div className="p-3 rounded border bg-light mb-3">
                    <label className="form-label mb-1">Optional Recovery Handoff Note</label>
                    <div className="d-flex gap-2 flex-wrap">
                      <input
                        className="form-control form-control-sm flex-grow-1"
                        style={{ minWidth: 180 }}
                        placeholder="e.g., Returned to owner at Main Library desk"
                        value={recoveryNote}
                        onChange={(e) => setRecoveryNote(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => handleMarkStatus('recovered')}
                      >
                        <CheckCircle2 size={15} />
                        Mark as Recovered
                      </button>
                    </div>
                  </div>
                )}

                <div className="d-flex gap-2 flex-wrap mb-3">
                  {report.status === 'recovered' && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleMarkStatus('open')}
                    >
                      Reopen Report
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowEdit(true)}
                  >
                    <Pencil size={15} />
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger btn-sm" onClick={handleDelete}>
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>

                <h6 className="fw-bold mb-2">
                  Incoming Verification Claims ({report.claims?.length || 0})
                </h6>
                {!report.claims || report.claims.length === 0 ? (
                  <p className="text-secondary small mb-0">No claims submitted yet.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {report.claims.map((claim) => (
                      <div key={claim._id} className="p-3 border rounded bg-light">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <strong>{claim.claimant?.name || 'Member'}</strong>
                          <span
                            className={`badge badge-${
                              claim.status === 'approved'
                                ? 'recovered'
                                : claim.status === 'rejected'
                                ? 'lost'
                                : 'pending'
                            }`}
                          >
                            {claim.status}
                          </span>
                        </div>
                        <p className="mb-2 small text-secondary">{claim.note}</p>
                        {claim.status === 'pending' && (
                          <div className="d-flex gap-2">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleResolveClaim(claim._id, 'approved')}
                            >
                              Approve &amp; Mark Recovered
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleResolveClaim(claim._id, 'rejected')}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                {report.status === 'recovered' ? (
                  <div className="alert alert-success mb-3">
                    This item has already been recovered and closed.
                  </div>
                ) : (
                  <form onSubmit={handleClaimSubmit} className="mb-2">
                    <h6 className="fw-bold mb-2">
                      {report.type === 'lost' ? 'Did you find this item?' : 'Is this your item?'}
                    </h6>
                    <div className="mb-2">
                      <textarea
                        className="textarea"
                        rows={3}
                        required
                        placeholder={
                          report.type === 'lost'
                            ? 'Describe where you found it and where the owner can pick it up...'
                            : 'Provide a detail only the owner would know (contents, sticker, serial, etc.)...'
                        }
                        value={claimNote}
                        onChange={(e) => setClaimNote(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={submittingClaim}>
                      {submittingClaim ? 'Submitting...' : 'Submit Verification Claim'}
                    </button>
                  </form>
                )}

                {report.claims?.length > 0 && (
                  <div className="mt-3 pt-3 border-top">
                    <h6 className="fw-bold small mb-2">Your Submitted Claims</h6>
                    <div className="d-flex flex-column gap-2">
                      {report.claims.map((claim) => (
                        <div key={claim._id} className="p-2 rounded border bg-light small">
                          <div className="d-flex justify-content-between align-items-center">
                            <span>{claim.note}</span>
                            <span
                              className={`badge badge-${
                                claim.status === 'approved'
                                  ? 'recovered'
                                  : claim.status === 'rejected'
                                  ? 'lost'
                                  : 'pending'
                              }`}
                            >
                              {claim.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Direct Contact Item Owner / Reporter Form */}
          {!isOwner && (
            <div className="card card-body">
              <h6 className="fw-bold d-flex align-items-center gap-2 mb-2">
                <MessageSquare size={16} className="text-primary" />
                Contact Item {report.type === 'lost' ? 'Owner' : 'Finder'}
              </h6>
              <p className="small text-secondary mb-3">
                Send an in-app message directly to <strong>{report.reporter?.name}</strong>. They
                will receive an instant notification and can reply right on this thread or in their
                inbox.
              </p>
              <form onSubmit={handleSendMessage} className="d-flex flex-column gap-2">
                <input
                  className="input"
                  required
                  placeholder="Subject"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                />
                <textarea
                  className="textarea"
                  rows={3}
                  required
                  placeholder="Write your message, contact timing, or handoff question..."
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                />
                <div>
                  <button type="submit" className="btn btn-outline-primary" disabled={sendingMsg}>
                    <Send size={15} />
                    {sendingMsg ? 'Sending...' : 'Send Message'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Report Conversation Thread */}
          {threadMessages.length > 0 && (
            <div className="card card-body">
              <h6 className="fw-bold d-flex align-items-center gap-2 mb-3">
                <MessageSquare size={16} className="text-primary" />
                Conversation Thread ({threadMessages.length})
              </h6>
              <div className="d-flex flex-column gap-3">
                {threadMessages.map((msg) => {
                  const isRecipient = user?._id === msg.recipient?._id;
                  return (
                    <div key={msg._id} className="p-3 rounded border bg-light small">
                      <div className="d-flex justify-content-between align-items-center mb-1 flex-wrap gap-1">
                        <strong>
                          {msg.sender?.name} &rarr; {msg.recipient?.name}
                        </strong>
                        <span className="text-muted">
                          {new Date(msg.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="fw-semibold mb-1">{msg.subject}</div>
                      <p className="mb-2 text-secondary">{msg.message}</p>

                      {msg.reply ? (
                        <div className="p-2 rounded border border-primary bg-white">
                          <strong className="text-primary">Reply:</strong> {msg.reply}
                        </div>
                      ) : (
                        isRecipient && (
                          <div className="d-flex gap-2 mt-2">
                            <input
                              className="form-control form-control-sm"
                              placeholder="Write a reply..."
                              value={replyDrafts[msg._id] || ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [msg._id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleReplyInThread(msg._id)}
                            >
                              <Send size={13} />
                              Reply
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {showEdit && (
        <ReportFormModal
          initialData={report}
          onClose={() => setShowEdit(false)}
          onSaved={fetchReport}
        />
      )}
    </div>
  );
}
