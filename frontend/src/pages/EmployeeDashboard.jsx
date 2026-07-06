import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader, TableSkeleton } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function EmployeeDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    (async () => {
      try {
        const [u, t] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(u.data); setTickets(t.data);
      } catch (e) {
        if (e.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load dashboard');
      } finally { setLoading(false); }
    })();
  }, []);

  if (loading) return <div className="app-shell"><Sidebar role="employee" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const open = tickets.filter(t => !['resolved','closed'].includes(t.status)).length;
  const resolved = tickets.filter(t => ['resolved','closed'].includes(t.status)).length;
  const critical = tickets.filter(t => t.priority === 'critical' && !['resolved','closed'].includes(t.status)).length;

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Dashboard</p>
            <p className="topbar-sub">{user?.first_name ? `Welcome back, ${user.first_name}` : 'Welcome back'}</p>
          </div>
          <div className="topbar-actions">
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-primary">New ticket</a>
          </div>
        </div>

        <div className="page">
          {/* KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 24 }}>
            {[
              { label: 'Total submitted', val: tickets.length, sub: 'All time', color: 'var(--blue)' },
              { label: 'Open', val: open, sub: 'Needs attention', color: 'var(--amber)' },
              { label: 'Resolved', val: resolved, sub: 'Closed successfully', color: 'var(--green)' },
              { label: 'Critical', val: critical, sub: 'Urgent issues', color: 'var(--red)' },
            ].map((s, i) => (
              <div key={i} className={'kpi fade-up d' + (i+1)}>
                <p className="kpi-label">{s.label}</p>
                <p className="kpi-value" style={{ color: s.color }}>{s.val}</p>
                <p className="kpi-sub">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
            {[
              { href: '/tickets/new', label: 'Submit a ticket', desc: 'Report an ICT issue', icon: '✏️' },
              { href: '/tickets/mine', label: 'View my tickets', desc: 'Track all your requests', icon: '≡' },
              { href: '/knowledge', label: 'Knowledge base', desc: 'Find self-help articles', icon: '◈' },
            ].map((a, i) => (
              <a key={i} href={a.href} style={{ textDecoration: 'none' }}>
                <div className="card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, transition: 'all 0.12s', cursor: 'pointer' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow-xs)'; }}>
                  <span style={{ fontSize: 20, width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--blue-light)', borderRadius: 'var(--r-sm)', flexShrink: 0 }}>{a.icon}</span>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-1)' }}>{a.label}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 1 }}>{a.desc}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>

          {/* Recent tickets */}
          <div className="card">
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontWeight: 700, fontSize: 14 }}>Recent tickets</p>
              <a href="/tickets/mine" style={{ fontSize: 12, color: 'var(--blue)', fontWeight: 600, textDecoration: 'none' }}>View all</a>
            </div>
            <div className="overflow-x">
              {tickets.length === 0 ? (
                <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>No tickets yet. Submit your first one.</p>
                  <a href="/tickets/new" className="btn btn-primary">Submit a ticket</a>
                </div>
              ) : (
                <table className="tbl">
                  <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Date</th></tr></thead>
                  <tbody>
                    {tickets.slice(0, 8).map(t => (
                      <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)}>
                        <td>
                          <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12 }}>{t.ticket_number}</p>
                          <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 1 }} className="truncate" style={{ maxWidth: 220 }}>{t.title}</p>
                        </td>
                        <td style={{ fontSize: 12, textTransform: 'capitalize', color: 'var(--text-2)' }}>{t.category}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span className={'p-dot ' + t.priority} />
                            <span className={'badge badge-' + t.priority}>{t.priority}</span>
                          </div>
                        </td>
                        <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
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
    </div>
  );
}