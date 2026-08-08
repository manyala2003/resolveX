import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { DashboardSkeleton, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

function AvailabilityToggle() {
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  useEffect(() => { api.get('/auth/me/').then(r => setAvailable(r.data.is_available)).catch(() => {}); }, []);

  const toggle = async () => {
    setLoading(true);
    try {
      const res = await api.patch('/auth/me/availability/');
      setAvailable(res.data.is_available);
      toast?.info(res.data.is_available ? 'You are now available' : 'Set as unavailable');
    } catch (_) { toast?.error('Failed to update'); }
    finally { setLoading(false); }
  };

  return (
    <button onClick={toggle} disabled={loading} className="btn btn-ghost btn-sm" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {loading ? <Spinner size={12} /> : <span style={{ width: 7, height: 7, borderRadius: '50%', background: available ? 'var(--green)' : 'var(--text-3)', display: 'inline-block' }} />}
      {available ? 'Available' : 'Unavailable'}
    </button>
  );
}

export default function TechnicianDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, tk, st] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/technician/'), api.get('/stats/technician/')]);
        setUser(u.data); setTickets(tk.data); setStats(st.data);
      } catch (e) { navigate('/login'); }
      finally { setLoading(false); }
    })();
    const ws = (() => { try { const w = new WebSocket('ws://127.0.0.1:8000/ws/tickets/'); w.onmessage = e => { const d = JSON.parse(e.data); if (d.ticket) setTickets(p => p.map(t => t.id === d.ticket.id ? { ...t, ...d.ticket } : t)); }; return w; } catch (_) {} })();
    return () => ws?.close();
  }, []);

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="technician" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div>
    </div>
  );

  const filtered = filter === 'all' ? tickets : tickets.filter(t => t.status === filter);

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Technician Dashboard</p>
            <p className="topbar-sub">Welcome back, {user?.first_name || user?.username}</p>
          </div>
          <div className="topbar-right">
            <AvailabilityToggle />
            <NotificationCenter userId={user?.id} />
            <a href="/technician/queue" className="btn btn-amber">Open queue</a>
          </div>
        </div>

        <div className="page">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
            {[
              { label: 'Assigned', value: stats?.assigned || 0, color: 'var(--text-1)' },
              { label: 'Pending', value: stats?.pending || 0, color: 'var(--amber)' },
              { label: 'Completed', value: stats?.completed || 0, color: 'var(--green)' },
              { label: 'Avg rating', value: stats?.avg_rating ? `${stats.avg_rating}/5` : '—', color: 'var(--text-1)' },
            ].map((k, i) => (
              <div key={i} className="kpi-card fade-up" style={{ '--kpi-color': k.color, animationDelay: `${i * 0.05}s` }}>
                <p className="kpi-label">{k.label}</p>
                <p className="kpi-value" style={{ color: k.color, marginTop: 10 }}>{k.value}</p>
              </div>
            ))}
          </div>

          {/* Filter */}
          <div style={{ display: 'flex', gap: 4, marginBottom: 14, padding: 3, background: 'var(--surface)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)', width: 'fit-content' }}>
            {['all','assigned','in_progress','resolved'].map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-xs)', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 500, fontFamily: 'var(--font)', transition: 'all var(--t)',
                background: filter === s ? 'var(--card)' : 'transparent',
                color: filter === s ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: filter === s ? 'var(--shadow-xs)' : 'none',
              }}>{s === 'all' ? 'All' : s.replace('_', ' ')}</button>
            ))}
          </div>

          <div className="card overflow-x">
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontSize: 13, fontWeight: 600 }}>Assigned tickets</p>
              <span style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{filtered.length} tickets</span>
            </div>
            {filtered.length === 0 ? (
              <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 12 }}>No tickets here.</p>
                <a href="/technician/queue" className="btn btn-amber">Browse queue →</a>
              </div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Ticket</th><th>Title</th><th>Priority</th><th>Status</th><th>Employee</th><th>SLA</th><th>Created</th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} className="clickable" onClick={() => navigate(`/tickets/${t.id}`)}>
                      <td><span className="ticket-num-link">{t.ticket_number}</span></td>
                      <td><p className="truncate" style={{ maxWidth: 200, fontSize: 13 }}>{t.title}</p></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span className={'p-dot ' + t.priority} />
                          <span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
                      <td>
                        {t.sla_status && (
                          <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', fontWeight: 600, color: t.sla_status === 'breached' ? 'var(--red)' : t.sla_status === 'at_risk' ? 'var(--amber)' : 'var(--green)' }}>
                            {t.sla_status === 'breached' ? 'BREACHED' : t.sla_remaining_hours ? `${t.sla_remaining_hours}h` : t.sla_status}
                          </span>
                        )}
                      </td>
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