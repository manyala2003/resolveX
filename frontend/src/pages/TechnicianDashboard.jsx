import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function TechnicianDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, ticketsRes, statsRes] = await Promise.all([
          api.get('/auth/me/'), api.get('/tickets/technician/'), api.get('/stats/technician/')
        ]);
        setUser(userRes.data);
        setTickets(ticketsRes.data);
        setStats(statsRes.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load dashboard');
      } finally { setLoading(false); }
    };
    fetchData();

    const ws = new WebSocket('ws://127.0.0.1:8000/ws/tickets/');
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === 'ticket_update') {
        setTickets(prev => prev.map(t => t.id === data.ticket.id ? { ...t, ...data.ticket } : t));
        toast?.info(`Ticket ${data.ticket.ticket_number} updated`);
      }
    };
    return () => ws.close();
  }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const filtered = filter === 'all' ? tickets : tickets.filter(t => t.status === filter);

  if (loading) return <div className="app-shell"><Sidebar role="technician" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Technician Dashboard</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Welcome back, {user?.first_name}</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <NotificationCenter userId={user?.id} />
            <a href="/technician/queue" className="btn btn-primary">📥 Open Queue</a>
          </div>
        </div>

        <div className="page-content">
          {/* KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {[
              { label: 'Total Assigned', value: stats?.assigned || 0, color: '#1e3a5f', icon: '📋' },
              { label: 'Pending', value: stats?.pending || 0, color: '#d97706', icon: '⏳' },
              { label: 'Completed', value: stats?.completed || 0, color: '#16a34a', icon: '✅' },
              { label: 'Avg Rating', value: stats?.avg_rating ? `${stats.avg_rating}/5` : '—', color: '#7c3aed', icon: '⭐' },
            ].map((s, i) => (
              <div key={i} className="kpi-card fade-in" style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="accent-bar" style={{ background: s.color }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '22px' }}>{s.icon}</span>
                </div>
                <p style={{ fontSize: '30px', fontWeight: '800', color: s.color, lineHeight: 1, marginBottom: '4px' }}>{s.value}</p>
                <p style={{ fontSize: '12px', color: '#64748b' }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Avg resolution time */}
          {stats?.avg_resolution_hours && (
            <div className="card fade-in" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span style={{ fontSize: '24px' }}>⏱️</span>
              <div>
                <p style={{ fontWeight: '700', fontSize: '14px' }}>Average Resolution Time</p>
                <p style={{ fontSize: '13px', color: '#64748b' }}>{stats.avg_resolution_hours} hours per ticket</p>
              </div>
            </div>
          )}

          {/* Filter tabs */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '16px' }}>
            {['all', 'assigned', 'in_progress', 'resolved'].map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '7px 14px', borderRadius: '8px', border: filter === s ? 'none' : '1px solid #e2e8f0',
                cursor: 'pointer', fontSize: '12px', fontWeight: '600',
                background: filter === s ? '#1e3a5f' : 'white',
                color: filter === s ? 'white' : '#475569',
              }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Tickets table */}
          <div className="card fade-in" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
              <h3 style={{ fontWeight: '700', fontSize: '15px' }}>Assigned Tickets</h3>
              <span style={{ fontSize: '12px', color: '#64748b' }}>{filtered.length} tickets</span>
            </div>
            {filtered.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>🎉</p>
                <p style={{ color: '#64748b', marginBottom: '16px' }}>No tickets here. Check the queue!</p>
                <a href="/technician/queue" className="btn btn-primary">Browse open queue →</a>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Employee</th><th>Created</th></tr></thead>
                  <tbody>
                    {filtered.map(t => (
                      <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>
                        <td>
                          <p style={{ fontWeight: '600', color: '#1e3a5f' }}>{t.ticket_number}</p>
                          <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</p>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={'priority-dot ' + t.priority} />
                            <span className={'badge badge-' + t.priority}>{t.priority}</span>
                          </div>
                        </td>
                        <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                        <td style={{ fontSize: '12px' }}>{t.created_by_name}</td>
                        <td style={{ fontSize: '12px', color: '#94a3b8' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}