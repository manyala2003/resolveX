import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function MyTickets() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    (async () => {
      try {
        const [u, t] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(u.data); setTickets(t.data);
      } catch (e) { navigate('/login'); } finally { setLoading(false); }
    })();
  }, []);

  const FILTERS = ['all','new','assigned','in_progress','resolved','closed'];
  const filtered = tickets.filter(t => {
    const ms = filter === 'all' || t.status === filter;
    const mq = !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.ticket_number.includes(search);
    return ms && mq;
  });

  if (loading) return <div className="app-shell"><Sidebar role="employee" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">My Tickets</p>
            <p className="topbar-sub">{tickets.length} total</p>
          </div>
          <div className="topbar-actions">
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-primary">New ticket</a>
          </div>
        </div>

        <div className="page">
          {/* Filters */}
          <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
            {FILTERS.map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-sm)', border: filter === s ? 'none' : '1px solid var(--border)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.12s',
                background: filter === s ? 'var(--ink)' : '#fff', color: filter === s ? '#fff' : 'var(--text-2)',
              }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
                <span style={{ marginLeft: 5, opacity: 0.6, fontSize: 11 }}>
                  {s === 'all' ? tickets.length : tickets.filter(t => t.status === s).length}
                </span>
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="search-box" style={{ marginBottom: 14 }}>
            <input className="input-field" placeholder="Search tickets…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
          </div>

          <div className="card overflow-x">
            {filtered.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No tickets match your filter.</p>
              </div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Assigned to</th><th>Date</th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
                      <td>
                        <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12 }}>{t.ticket_number}</p>
                        <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 220 }}>{t.title}</p>
                      </td>
                      <td style={{ fontSize: 12, textTransform: 'capitalize', color: 'var(--text-2)' }}>{t.category}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className={'p-dot ' + t.priority} />
                          <span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.assigned_to_name || <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}