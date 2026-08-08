import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { DashboardSkeleton } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

const FILTERS = ['all','new','assigned','in_progress','resolved','closed'];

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
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, tk] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(u.data); setTickets(tk.data);
      } catch (e) { navigate('/login'); }
      finally { setLoading(false); }
    })();
  }, []);

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="employee" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div>
    </div>
  );

  const filtered = tickets.filter(t => {
    const ms = filter === 'all' || t.status === filter;
    const mq = !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.ticket_number.includes(search);
    return ms && mq;
  });

  const counts = FILTERS.reduce((acc, s) => {
    acc[s] = s === 'all' ? tickets.length : tickets.filter(t => t.status === s).length;
    return acc;
  }, {});

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">My Tickets</p>
            <p className="topbar-sub">{tickets.length} total</p>
          </div>
          <div className="topbar-right">
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-amber">New ticket</a>
          </div>
        </div>

        <div className="page">
          {/* Filter bar */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 14, padding: '3px', background: 'var(--surface)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)', width: 'fit-content', flexWrap: 'wrap' }}>
            {FILTERS.map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-xs)', border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
                fontSize: 12, fontWeight: 500, transition: 'all var(--t)', display: 'flex', alignItems: 'center', gap: 5,
                background: filter === s ? 'var(--card)' : 'transparent',
                color: filter === s ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: filter === s ? 'var(--shadow-xs)' : 'none',
              }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, opacity: 0.6 }}>{counts[s]}</span>
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="search-wrap" style={{ marginBottom: 14, maxWidth: 320 }}>
            <span className="search-ico">⌕</span>
            <input className="input-field" placeholder="Search tickets…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
          </div>

          <div className="card overflow-x">
            {filtered.length === 0 ? (
              <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>No tickets match your filter.</p>
                <a href="/tickets/new" className="btn btn-amber">Submit a ticket</a>
              </div>
            ) : (
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Assigned to</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} className="clickable" onClick={() => navigate(`/tickets/${t.id}`)}>
                      <td><span className="ticket-num-link">{t.ticket_number}</span></td>
                      <td><p className="truncate" style={{ maxWidth: 220, fontSize: 13 }}>{t.title}</p></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)', textTransform: 'capitalize' }}>{t.category}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span className={'p-dot ' + t.priority} />
                          <span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.assigned_to_name || <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
                      <td style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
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