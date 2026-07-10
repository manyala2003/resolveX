import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

function AvailabilityToggle() {
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  useEffect(() => {
    api.get('/auth/me/').then(r => setAvailable(r.data.is_available)).catch(() => {});
  }, []);

  const toggle = async () => {
    setLoading(true);
    try {
      const res = await api.patch('/auth/me/availability/');
      setAvailable(res.data.is_available);
      toast?.info(res.data.is_available ? 'You are now available for ticket assignment' : 'You are now set as unavailable');
    } catch (_) { toast?.error('Failed to update availability'); }
    finally { setLoading(false); }
  };

  return (
    <button onClick={toggle} disabled={loading} className="btn btn-ghost btn-sm" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: available ? '#10B981' : '#94A3B8', display: 'inline-block' }} />
      {loading ? 'Updating…' : available ? 'Available' : 'Unavailable'}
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
    (async () => {
      try {
        const [u, t, s] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/technician/'), api.get('/stats/technician/')]);
        setUser(u.data); setTickets(t.data); setStats(s.data);
      } catch (e) { navigate('/login'); } finally { setLoading(false); }
    })();
  }, []);

  const filtered = filter === 'all' ? tickets : tickets.filter(t => t.status === filter);

  if (loading) return <div className="app-shell"><Sidebar role="technician" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Dashboard</p>
            <p className="topbar-sub">Welcome back, {user?.first_name}</p>
          </div>
          <div className="topbar-actions">
            <AvailabilityToggle />
            <NotificationCenter userId={user?.id} />
            <a href="/technician/queue" className="btn btn-primary">Open queue</a>
          </div>
        </div>

        <div className="page">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 24 }}>
            {[
              { label: 'Assigned', val: stats?.assigned || 0, color: 'var(--blue)' },
              { label: 'Pending', val: stats?.pending || 0, color: 'var(--amber)' },
              { label: 'Completed', val: stats?.completed || 0, color: 'var(--green)' },
              { label: 'Avg rating', val: stats?.avg_rating ? `${stats.avg_rating}/5` : '—', color: 'var(--purple)' },
            ].map((s, i) => (
              <div key={i} className={'kpi fade-up d' + (i+1)}>
                <p className="kpi-label">{s.label}</p>
                <p className="kpi-value" style={{ color: s.color }}>{s.val}</p>
                {s.label === 'Avg rating' && <p className="kpi-sub">Based on resolved tickets</p>}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            {['all','assigned','in_progress','resolved'].map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-sm)', border: filter === s ? 'none' : '1px solid var(--border)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: filter === s ? 'var(--ink)' : '#fff',
                color: filter === s ? '#fff' : 'var(--text-2)',
              }}>{s === 'all' ? 'All' : s.replace('_',' ')}</button>
            ))}
          </div>

          <div className="card overflow-x">
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <p style={{ fontWeight: 700, fontSize: 14 }}>Assigned tickets</p>
              <span style={{ fontSize: 12, color: 'var(--text-3)' }}>{filtered.length} tickets</span>
            </div>
            {filtered.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 12 }}>No tickets here. Browse the queue.</p>
                <a href="/technician/queue" className="btn btn-primary">Browse queue →</a>
              </div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Employee</th><th>Created</th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
                      <td>
                        <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12 }}>{t.ticket_number}</p>
                        <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 200 }}>{t.title}</p>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className={'p-dot ' + t.priority} /><span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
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