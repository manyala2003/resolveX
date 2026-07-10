import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';
import SLABadge from '../components/SLABadge';

function MergeTicketPanel({ ticketId, ticketNumber, onMerged }) {
  const [show, setShow] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [merging, setMerging] = useState(false);
  const toast = useToast();

  const merge = async () => {
    if (!targetId) return;
    setMerging(true);
    try {
      await api.post('/tickets/merge/', { primary_id: Number(targetId), duplicate_id: ticketId });
      toast?.success(`Ticket ${ticketNumber} merged successfully`);
      onMerged();
      setShow(false);
    } catch (_) { toast?.error('Merge failed'); }
    finally { setMerging(false); }
  };

  return (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: show ? 10 : 0 }}>
        <p style={{ fontWeight: 700, fontSize: 13 }}>Merge ticket</p>
        <button onClick={() => setShow(s => !s)} className="btn btn-ghost btn-sm">{show ? 'Cancel' : 'Merge'}</button>
      </div>
      {show && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Enter the ID of the primary ticket to merge this into:</p>
          <input className="input-field" placeholder="Primary ticket ID (number)" value={targetId} onChange={e => setTargetId(e.target.value)} type="number" />
          <button onClick={merge} disabled={!targetId || merging} className="btn btn-danger btn-sm">
            {merging ? <Spinner size={12} color="#fff" /> : '⚠️ Merge & close this ticket'}
          </button>
        </div>
      )}
    </div>
  );
}

function AiResolutionButton({ ticketId, existing, onLoad }) {
  const [loading, setLoading] = useState(false);
  const [dots, setDots] = useState('');
  const toast = useToast();

  useEffect(() => {
    if (!loading) return;
    const t = setInterval(() => setDots(d => d.length >= 3 ? '' : d + '.'), 500);
    return () => clearInterval(t);
  }, [loading]);

  const get = async (force = false) => {
    setLoading(true);
    try {
      await api.post(`/tickets/${ticketId}/ai-resolution/`, { force: force ? 'true' : 'false' });
      await onLoad();
      toast?.success('AI resolution ready!');
    } catch (e) {
      if (e.code === 'ECONNABORTED' || e.message?.includes('timeout')) {
        toast?.warning('AI is taking long. Using smart fallback resolution.');
        await onLoad();
      } else {
        toast?.error('Failed. Is Ollama running? (ollama serve)');
      }
    } finally { setLoading(false); }
  };

  return (
    <div style={{ display: 'flex', gap: 6 }}>
      <button onClick={() => get(false)} disabled={loading} className="btn btn-sm"
        style={{ background: 'var(--purple)', color: '#fff', fontSize: 11, minWidth: 120 }}>
        {loading ? `Thinking${dots}` : existing ? '↺ Refresh' : '🤖 Get AI resolution'}
      </button>
      {existing && !loading && (
        <button onClick={() => get(true)} disabled={loading} className="btn btn-sm btn-ghost"
          style={{ fontSize: 11 }} title="Force regenerate with Ollama">
          ↺
        </button>
      )}
    </div>
  );
}

function Stars({ value, onChange, readonly }) {
  const [hov, setHov] = useState(0);
  return (
    <div style={{ display: 'flex', gap: 3 }}>
      {[1,2,3,4,5].map(s => (
        <span key={s} onClick={() => !readonly && onChange?.(s)} onMouseEnter={() => !readonly && setHov(s)} onMouseLeave={() => !readonly && setHov(0)}
          style={{ fontSize: readonly ? 16 : 24, cursor: readonly ? 'default' : 'pointer', color: s <= (hov || value) ? '#F59E0B' : 'var(--border)', transition: 'color 0.1s' }}>★</span>
      ))}
    </div>
  );
}

const STATUSES = ['new','assigned','in_progress','resolved','closed'];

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
  const [showResolve, setShowResolve] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [statusNotes, setStatusNotes] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, t] = await Promise.all([api.get('/auth/me/'), api.get(`/tickets/${id}/`)]);
      setUser(u.data);
      setTicket(t.data);
      setNewStatus(t.data.status);
      if (t.data.status === 'new') {
        const q = await api.get(`/tickets/${id}/queue/`);
        setQueue(q.data);
      } else { setQueue(null); }
    } catch (e) { if (e.response?.status === 401) navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [id]);

  const addComment = async e => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSending(true);
    try {
      await api.post('/comments/', { ticket: id, message: comment });
      setComment(''); await load(); toast?.success('Comment added');
    } catch (_) { toast?.error('Failed to add comment'); }
    finally { setSending(false); }
  };

  const uploadFile = async () => {
    if (!file) return;
    const fd = new FormData(); fd.append('ticket', id); fd.append('file', file);
    try {
      await api.post('/attachments/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setFile(null); await load(); toast?.success('File uploaded');
    } catch (_) { toast?.error('Upload failed'); }
  };

  const resolveTicket = async () => {
    setResolving(true);
    try {
      await api.patch(`/tickets/${id}/resolve/`, { resolution_notes: resolveNotes });
      toast?.success('Ticket resolved'); setShowResolve(false); await load();
    } catch (_) { toast?.error('Failed to resolve'); }
    finally { setResolving(false); }
  };

  const updateStatus = async () => {
    setUpdatingStatus(true);
    try {
      await api.patch(`/tickets/${id}/status/`, { status: newStatus, resolution_notes: statusNotes });
      toast?.success('Status updated'); await load();
    } catch (_) { toast?.error('Update failed'); }
    finally { setUpdatingStatus(false); }
  };

  const submitRating = async () => {
    if (!rating) { toast?.error('Please select a star rating'); return; }
    try {
      await api.patch(`/tickets/${id}/rate/`, { rating, comment: ratingComment });
      toast?.success('Rating submitted — thank you!'); await load();
    } catch (_) { toast?.error('Rating failed'); }
  };

  if (loading || !ticket) return <div className="app-shell"><Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const isTechAdmin = ['technician','admin'].includes(user?.role);
  const isOwner = user?.id === ticket.created_by;
  const canRate = isOwner && ticket.status === 'resolved' && !ticket.rating;

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button onClick={() => navigate(-1)} className="btn btn-ghost btn-sm">←</button>
            <div>
              <p className="topbar-title">{ticket.ticket_number}</p>
              <p className="topbar-sub">{ticket.title}</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <span className={'badge badge-' + ticket.priority}>{ticket.priority}</span>
            <span className={'badge badge-' + ticket.status}>{ticket.status.replace('_',' ')}</span>
          </div>
        </div>

        <div className="page">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
            {/* Main column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

              {/* Queue position */}
              {ticket.status === 'new' && queue?.position && (
                <div className="card-accent" style={{ padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'center' }}>
                  <span style={{ fontSize: 20 }}>{queue.position === 1 ? '🔔' : '⏳'}</span>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 13 }}>
                      {queue.position === 1 ? "You're next in queue" : `Position ${queue.position} in queue`}
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-3)' }}>
                      {queue.ahead} ticket{queue.ahead !== 1 ? 's' : ''} ahead · {queue.total_new} total waiting
                    </p>
                  </div>
                </div>
              )}

              {/* Reported for */}
              {!ticket.reported_for_self && (
                <div className="card-accent accent-amber" style={{ padding: '10px 14px', fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>Reported on behalf of: </span>
                  {ticket.reported_for_name}{ticket.reported_for_location ? ` · ${ticket.reported_for_location}` : ''}
                </div>
              )}

              {/* Ticket body */}
              <div className="card" style={{ padding: 20 }}>
                <p style={{ fontSize: 18, fontWeight: 700, marginBottom: 12, letterSpacing: '-0.3px' }}>{ticket.title}</p>
                <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.7, marginBottom: 16, whiteSpace: 'pre-wrap' }}>{ticket.description}</p>

                {ticket.resolution_notes && (
                  <div style={{ background: 'var(--green-bg)', border: '1px solid #A7F3D0', borderRadius: 'var(--r-sm)', padding: '12px 14px', marginTop: 12 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--green)', textTransform: 'uppercase', marginBottom: 4 }}>Resolution</p>
                    <p style={{ fontSize: 13, color: '#065F46' }}>{ticket.resolution_notes}</p>
                  </div>
                )}

                {ticket.rating && (
                  <div style={{ background: 'var(--amber-bg)', border: '1px solid #FDE68A', borderRadius: 'var(--r-sm)', padding: '12px 14px', marginTop: 12 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--amber)', textTransform: 'uppercase', marginBottom: 6 }}>User rating</p>
                    <Stars value={ticket.rating} readonly />
                    {ticket.rating_comment && <p style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 6 }}>"{ticket.rating_comment}"</p>}
                  </div>
                )}
              </div>

              {/* Resolve */}
              {isTechAdmin && !['resolved','closed'].includes(ticket.status) && (
                <div className="card" style={{ padding: 16 }}>
                  {!showResolve ? (
                    <button onClick={() => setShowResolve(true)} className="btn btn-success">Mark as resolved</button>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <label className="form-label">Resolution notes</label>
                      <textarea className="input-field" rows={3} placeholder="Describe what was done to fix the issue…" value={resolveNotes} onChange={e => setResolveNotes(e.target.value)} />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button onClick={resolveTicket} disabled={resolving} className="btn btn-success">
                          {resolving ? <Spinner size={13} color="#fff" /> : 'Confirm resolution'}
                        </button>
                        <button onClick={() => setShowResolve(false)} className="btn btn-ghost">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* AI suggested resolution for technicians */}
              {isTechAdmin && (
                <div className="card" style={{ padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <p style={{ fontWeight: 600, fontSize: 13 }}>🤖 AI Resolution Assistant</p>
                    <AiResolutionButton ticketId={ticket.id} existing={ticket.ai_suggested_resolution} onLoad={load} />
                  </div>
                  {ticket.ai_suggested_resolution && (
                    <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: 8, padding: '12px 14px' }}>
                      <p style={{ fontSize: 12, color: 'var(--purple)', fontWeight: 600, marginBottom: 6 }}>Suggested resolution steps:</p>
                      <p style={{ fontSize: 12, color: '#4C1D95', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>{ticket.ai_suggested_resolution}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Status update */}
              {isTechAdmin && ticket.status !== 'closed' && (
                <div className="card" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>Update status</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {STATUSES.map(s => (
                      <button key={s} onClick={() => setNewStatus(s)} style={{
                        padding: '5px 12px', borderRadius: 'var(--r-sm)', cursor: 'pointer',
                        fontSize: 12, fontWeight: 600, border: 'none',
                        background: newStatus === s ? 'var(--ink)' : 'var(--surface)',
                        color: newStatus === s ? '#fff' : 'var(--text-2)',
                      }}>{s.replace('_',' ')}</button>
                    ))}
                  </div>
                  <textarea className="input-field" rows={2} placeholder="Optional notes…" value={statusNotes} onChange={e => setStatusNotes(e.target.value)} style={{ marginTop: 10 }} />
                  <button onClick={updateStatus} disabled={updatingStatus} className="btn btn-primary" style={{ marginTop: 10 }}>
                    {updatingStatus ? <Spinner size={13} color="#fff" /> : 'Update'}
                  </button>
                </div>
              )}

              {/* Rating */}
              {canRate && (
                <div className="card-accent accent-amber" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 600, fontSize: 13, marginBottom: 10 }}>Rate the support you received</p>
                  <Stars value={rating} onChange={setRating} />
                  <textarea className="input-field" rows={2} placeholder="Optional comment…" value={ratingComment} onChange={e => setRatingComment(e.target.value)} style={{ marginTop: 10 }} />
                  <button onClick={submitRating} disabled={!rating} className="btn btn-primary" style={{ marginTop: 10, opacity: !rating ? 0.4 : 1 }}>Submit rating</button>
                </div>
              )}

              {/* Comments */}
              <div className="card" style={{ padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>
                  Comments <span style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 400 }}>({ticket.comment_count})</span>
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
                  {ticket.comments?.length === 0 && <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No comments yet.</p>}
                  {ticket.comments?.map(c => (
                    <div key={c.id} style={{ background: 'var(--surface)', borderRadius: 'var(--r-sm)', padding: '10px 12px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <p style={{ fontWeight: 600, fontSize: 12 }}>{c.user_name} <span style={{ color: 'var(--text-3)', fontWeight: 400, textTransform: 'capitalize' }}>({c.user_role})</span></p>
                        <p style={{ fontSize: 11, color: 'var(--text-3)' }}>{new Date(c.timestamp).toLocaleString()}</p>
                      </div>
                      <p style={{ fontSize: 13, color: 'var(--text-2)' }}>{c.message}</p>
                    </div>
                  ))}
                </div>
                <form onSubmit={addComment} style={{ display: 'flex', gap: 8 }}>
                  <input className="input-field" placeholder="Write a comment…" value={comment} onChange={e => setComment(e.target.value)} />
                  <button type="submit" className="btn btn-primary" disabled={sending || !comment.trim()}>
                    {sending ? <Spinner size={13} color="#fff" /> : 'Send'}
                  </button>
                </form>
              </div>
            </div>

            {/* Side column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* SLA indicator */}
<div style={{ marginBottom: 12 }}>
  <SLABadge slaStatus={ticket.sla_status} remainingHours={ticket.sla_remaining_hours} />
</div>
              {/* Details */}
              <div className="card" style={{ padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Details</p>
                {[
                  ['Status', <span className={'badge badge-' + ticket.status}>{ticket.status.replace('_',' ')}</span>],
                  ['Priority', <span className={'badge badge-' + ticket.priority}>{ticket.priority}</span>],
                  ['Category', <span style={{ textTransform: 'capitalize', fontSize: 13 }}>{ticket.category}</span>],
                  ['Submitted by', ticket.created_by_name],
                  ['Assigned to', ticket.assigned_to_name || '—'],
                  ['Department', ticket.department_name || '—'],
                  ['Created', new Date(ticket.created_at).toLocaleDateString()],
                  ticket.resolved_at && ['Resolved', new Date(ticket.resolved_at).toLocaleDateString()],
                ].filter(Boolean).map(([label, val], i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, marginBottom: 8, borderBottom: '1px solid var(--border)' }}>
                    <p style={{ fontSize: 12, color: 'var(--text-3)' }}>{label}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-1)', fontWeight: 500 }}>{val}</p>
                  </div>
                ))}
              </div>

              {/* Attachments */}
              <div className="card" style={{ padding: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Attachments</p>
                {(!ticket.attachments || ticket.attachments.length === 0) && (
                  <p style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10 }}>None uploaded yet.</p>
                )}
                {ticket.attachments?.map(a => (
                  <a key={a.id} href={'http://127.0.0.1:8000' + a.file} target="_blank" rel="noopener noreferrer"
                    style={{ display: 'block', fontSize: 12, color: 'var(--blue)', marginBottom: 6, textDecoration: 'none' }}>
                    ↓ {a.file.split('/').pop()}
                  </a>
                ))}
                {/* Export & Share */}
<div className="card" style={{ padding: 16 }}>
  <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Export & Share</p>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
    <button onClick={async () => {
      try {
        const r = await api.get(`/tickets/${id}/export-pdf/`, { responseType: 'blob' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([r.data]));
        a.download = `ticket_${ticket.ticket_number}.pdf`;
        a.click();
        toast?.success('PDF downloaded');
      } catch (_) { toast?.error('Export failed'); }
    }} className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>
      📄 Export as PDF
    </button>
    <button onClick={() => {
      const url = `${window.location.origin}/status/${ticket.view_token}`;
      navigator.clipboard.writeText(url);
      toast?.success('Public link copied to clipboard');
    }} className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start' }}>
      🔗 Copy public status link
    </button>
  </div>
</div>

{/* Merge (admin/technician only) */}
{isTechAdmin && (
  <MergeTicketPanel ticketId={ticket.id} ticketNumber={ticket.ticket_number} onMerged={load} />
)}
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <input type="file" onChange={e => setFile(e.target.files[0])} style={{ fontSize: 12, flex: 1 }} />
                  <button onClick={uploadFile} disabled={!file} className="btn btn-ghost btn-sm">Upload</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}