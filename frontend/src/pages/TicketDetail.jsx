import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

function StarRating({ value, onChange, readonly }) {
  const [hover, setHover] = useState(0);
  return (
    <div style={{ display: 'flex', gap: '4px' }}>
      {[1,2,3,4,5].map(s => (
        <span key={s}
          onClick={() => !readonly && onChange && onChange(s)}
          onMouseEnter={() => !readonly && setHover(s)}
          onMouseLeave={() => !readonly && setHover(0)}
          style={{ fontSize: readonly ? '18px' : '26px', cursor: readonly ? 'default' : 'pointer', color: s <= (hover || value) ? '#f59e0b' : '#e2e8f0', transition: 'color 0.1s' }}>
          ★
        </span>
      ))}
    </div>
  );
}

function StatusUpdateForm({ ticket, onUpdated }) {
  const [status, setStatus] = useState(ticket.status);
  const [notes, setNotes] = useState(ticket.resolution_notes || '');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      await api.patch(`/tickets/${ticket.id}/status/`, { status, resolution_notes: notes });
      onUpdated();
    } catch (err) { console.error(err); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <select className="input-field" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="new">New</option>
        <option value="assigned">Assigned</option>
        <option value="in_progress">In Progress</option>
        <option value="resolved">Resolved</option>
        <option value="closed">Closed</option>
      </select>
      <textarea className="input-field" rows={2} placeholder="Resolution notes..." value={notes} onChange={e => setNotes(e.target.value)} />
      <button type="submit" className="btn-primary" disabled={saving} style={{ alignSelf: 'flex-start' }}>{saving ? 'Saving...' : 'Update Status'}</button>
    </form>
  );
}

export default function TicketDetail() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [queue, setQueue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');
  const [file, setFile] = useState(null);
  const [sending, setSending] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveNotes, setResolveNotes] = useState('');
  const [showResolveForm, setShowResolveForm] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);
  const navigate = useNavigate();

  const fetchTicket = async () => {
    try {
      const res = await api.get(`/tickets/${id}/`);
      setTicket(res.data);
      if (res.data.status === 'new') {
        const qRes = await api.get(`/tickets/${id}/queue/`);
        setQueue(qRes.data);
      } else {
        setQueue(null);
      }
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const userRes = await api.get('/auth/me/');
        setUser(userRes.data);
        await fetchTicket();
      } catch (err) { navigate('/login'); } finally { setLoading(false); }
    };
    init();

    // Poll queue position every 30 seconds
    const interval = setInterval(() => {
      if (ticket?.status === 'new') fetchTicket();
    }, 30000);
    return () => clearInterval(interval);
  }, [id]);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSending(true);
    try {
      await api.post('/comments/', { ticket: id, message: comment });
      setComment('');
      await fetchTicket();
    } catch (err) { console.error(err); } finally { setSending(false); }
  };

  const uploadFile = async () => {
    if (!file) return;
    const formData = new FormData();
    formData.append('ticket', id);
    formData.append('file', file);
    try {
      await api.post('/attachments/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFile(null);
      await fetchTicket();
    } catch (err) { console.error(err); }
  };

  const resolveTicket = async () => {
    setResolving(true);
    try {
      await api.patch(`/tickets/${id}/resolve/`, { resolution_notes: resolveNotes });
      setShowResolveForm(false);
      await fetchTicket();
    } catch (err) { console.error(err); } finally { setResolving(false); }
  };

  const submitRating = async () => {
    if (!rating) return;
    try {
      await api.patch(`/tickets/${id}/rate/`, { rating, comment: ratingComment });
      setRatingSubmitted(true);
      await fetchTicket();
    } catch (err) { console.error(err); }
  };

  if (loading || !ticket) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const isOwner = user?.id === ticket.created_by;
  const isTechOrAdmin = user?.role === 'technician' || user?.role === 'admin';
  const canRate = isOwner && ticket.status === 'resolved' && !ticket.rating;

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <button onClick={() => navigate(-1)} className="btn-secondary" style={{ marginBottom: '16px' }}>← Back</button>

        {/* Queue position banner */}
        {ticket.status === 'new' && queue && (
          <div style={{
            background: queue.position === 1 ? '#dcfce7' : '#eff6ff',
            border: `1px solid ${queue.position === 1 ? '#bbf7d0' : '#bfdbfe'}`,
            borderRadius: '10px', padding: '14px 18px', marginBottom: '16px',
            display: 'flex', alignItems: 'center', gap: '12px',
          }}>
            <div style={{ fontSize: '28px' }}>{queue.position === 1 ? '🔔' : '⏳'}</div>
            <div>
              <p style={{ fontWeight: '700', fontSize: '14px', color: queue.position === 1 ? '#15803d' : '#1e40af' }}>
                {queue.position === 1 ? "You're next in queue!" : `Position ${queue.position} in queue`}
              </p>
              <p style={{ fontSize: '12px', color: '#64748b' }}>
                {queue.ahead === 0 ? 'Your ticket is being picked up soon' : `${queue.ahead} ticket${queue.ahead !== 1 ? 's' : ''} ahead of you · ${queue.total_new} total in queue`}
              </p>
            </div>
          </div>
        )}

        {/* Ticket info */}
        <div className="card" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '14px' }}>
            <div>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>{ticket.ticket_number}</p>
              <h1 style={{ fontSize: '20px', fontWeight: '700' }}>{ticket.title}</h1>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <span className={`badge badge-${ticket.priority}`}>{ticket.priority}</span>
              <span className={`badge badge-${ticket.status}`}>{ticket.status.replace('_', ' ')}</span>
            </div>
          </div>

          {/* Reported for someone else */}
          {!ticket.reported_for_self && (
            <div style={{ background: '#fef9c3', border: '1px solid #fde68a', borderRadius: '8px', padding: '10px 14px', marginBottom: '12px', fontSize: '13px', color: '#92400e' }}>
              👥 Reported on behalf of: <strong>{ticket.reported_for_name}</strong>
              {ticket.reported_for_location && ` · ${ticket.reported_for_location}`}
            </div>
          )}

          <p style={{ fontSize: '14px', color: '#334155', lineHeight: '1.6', marginBottom: '14px' }}>{ticket.description}</p>
          <div style={{ display: 'flex', gap: '20px', fontSize: '12px', color: '#64748b', flexWrap: 'wrap' }}>
            <span>📁 {ticket.category}</span>
            <span>👤 {ticket.created_by_name}</span>
            {ticket.assigned_to_name && <span>🔧 {ticket.assigned_to_name}</span>}
            <span>📅 {new Date(ticket.created_at).toLocaleDateString()}</span>
            {ticket.resolved_at && <span>✅ Resolved {new Date(ticket.resolved_at).toLocaleDateString()}</span>}
          </div>

          {ticket.resolution_notes && (
            <div style={{ marginTop: '14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px' }}>
              <p style={{ fontSize: '11px', fontWeight: '700', color: '#15803d', marginBottom: '4px' }}>RESOLUTION NOTES</p>
              <p style={{ fontSize: '13px', color: '#166534' }}>{ticket.resolution_notes}</p>
            </div>
          )}

          {/* Rating display */}
          {ticket.rating && (
            <div style={{ marginTop: '14px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px' }}>
              <p style={{ fontSize: '11px', fontWeight: '700', color: '#92400e', marginBottom: '6px' }}>EMPLOYEE RATING</p>
              <StarRating value={ticket.rating} readonly />
              {ticket.rating_comment && <p style={{ fontSize: '13px', color: '#78350f', marginTop: '6px' }}>"{ticket.rating_comment}"</p>}
            </div>
          )}

          {/* Resolve button for technician/admin */}
          {isTechOrAdmin && !['resolved', 'closed'].includes(ticket.status) && (
            <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
              {!showResolveForm ? (
                <button onClick={() => setShowResolveForm(true)} style={{
                  background: '#16a34a', color: 'white', padding: '10px 20px',
                  borderRadius: '8px', border: 'none', cursor: 'pointer',
                  fontSize: '14px', fontWeight: '600',
                }}>
                  ✅ Mark as Resolved
                </button>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <p style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>RESOLUTION NOTES</p>
                  <textarea className="input-field" rows={3} placeholder="Describe what was done to resolve the issue..." value={resolveNotes} onChange={e => setResolveNotes(e.target.value)} />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={resolveTicket} disabled={resolving} style={{ background: '#16a34a', color: 'white', padding: '8px 18px', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>
                      {resolving ? 'Resolving...' : 'Confirm Resolution'}
                    </button>
                    <button onClick={() => setShowResolveForm(false)} className="btn-secondary">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Status update form */}
          {isTechOrAdmin && ticket.status !== 'closed' && (
            <div style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid #e2e8f0' }}>
              <p style={{ fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '8px' }}>UPDATE STATUS</p>
              <StatusUpdateForm ticket={ticket} onUpdated={fetchTicket} />
            </div>
          )}
        </div>

        {/* Rating form for employee */}
        {canRate && !ratingSubmitted && (
          <div className="card" style={{ marginBottom: '20px', background: '#fffbeb', border: '1px solid #fde68a' }}>
            <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '10px' }}>⭐ Rate the support you received</h3>
            <StarRating value={rating} onChange={setRating} />
            <textarea className="input-field" style={{ marginTop: '10px' }} rows={2} placeholder="Optional comment..." value={ratingComment} onChange={e => setRatingComment(e.target.value)} />
            <button onClick={submitRating} disabled={!rating} className="btn-primary" style={{ marginTop: '10px', opacity: !rating ? 0.5 : 1 }}>
              Submit Rating →
            </button>
          </div>
        )}

        {/* Attachments */}
        <div className="card" style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '12px' }}>📎 Attachments</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '12px' }}>
            {ticket.attachments?.map(a => (
              <a key={a.id} href={'http://127.0.0.1:8000' + a.file} target="_blank" rel="noopener noreferrer" style={{ fontSize: '13px', color: '#1e3a5f' }}>
                📄 {a.file.split('/').pop()}
              </a>
            ))}
            {(!ticket.attachments || ticket.attachments.length === 0) && <p style={{ fontSize: '13px', color: '#94a3b8' }}>No attachments.</p>}
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input type="file" onChange={e => setFile(e.target.files[0])} style={{ fontSize: '13px' }} />
            <button onClick={uploadFile} className="btn-secondary" disabled={!file}>Upload</button>
          </div>
        </div>

        {/* Comments */}
        <div className="card">
          <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '14px' }}>💬 Comments ({ticket.comment_count})</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
            {ticket.comments?.map(c => (
              <div key={c.id} style={{ background: '#f8fafc', borderRadius: '10px', padding: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: '600' }}>{c.user_name} <span style={{ color: '#94a3b8', fontWeight: '400', textTransform: 'capitalize' }}>({c.user_role})</span></span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{new Date(c.timestamp).toLocaleString()}</span>
                </div>
                <p style={{ fontSize: '13px', color: '#334155' }}>{c.message}</p>
              </div>
            ))}
            {(!ticket.comments || ticket.comments.length === 0) && <p style={{ fontSize: '13px', color: '#94a3b8' }}>No comments yet.</p>}
          </div>
          <form onSubmit={submitComment} style={{ display: 'flex', gap: '8px' }}>
            <input className="input-field" placeholder="Write a comment..." value={comment} onChange={e => setComment(e.target.value)} />
            <button type="submit" className="btn-primary" disabled={sending || !comment.trim()}>Send</button>
          </form>
        </div>
      </div>
    </div>
  );
}