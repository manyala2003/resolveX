import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

function StatusTimeline({ status }) {
  const steps = ['new', 'assigned', 'in_progress', 'resolved', 'closed'];
  const labels = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed'];
  const current = steps.indexOf(status);
  return (
    <div className="timeline">
      {steps.map((s, i) => (
        <div key={s} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <div className={'timeline-dot' + (i <= current ? ' active' : '')}>
              {i <= current ? '✓' : i + 1}
            </div>
            <span style={{ fontSize: '9px', color: i <= current ? '#1e3a5f' : '#94a3b8', fontWeight: '600', whiteSpace: 'nowrap' }}>{labels[i]}</span>
          </div>
          {i < steps.length - 1 && <div className={'timeline-line' + (i < current ? ' active' : '')} />}
        </div>
      ))}
    </div>
  );
}

export default function EmployeeDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, ticketsRes] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(userRes.data);
        setTickets(ticketsRes.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load dashboard');
      } finally { setLoading(false); }
    };
    fetchData();

    // WebSocket for live ticket updates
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

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  if (loading) return <div className="app-shell"><Sidebar role="employee" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const open = tickets.filter(t => !['resolved', 'closed'].includes(t.status));
  const resolved = tickets.filter(t => ['resolved', 'closed'].includes(t.status));
  const critical = tickets.filter(t => t.priority === 'critical' && !['resolved', 'closed'].includes(t.status));

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Employee Dashboard</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>
              {new Date().toLocaleDateString('en-KE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-primary">
              <span>➕</span> New Ticket
            </a>
          </div>
        </div>

        <div className="page-content">
          {/* Welcome banner */}
          <div className="fade-in" style={{ background: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)', borderRadius: '16px', padding: '24px 28px', marginBottom: '24px', color: 'white', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', right: '-20px', top: '-20px', width: '150px', height: '150px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
            <div style={{ position: 'absolute', right: '60px', bottom: '-40px', width: '100px', height: '100px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.7)', marginBottom: '4px' }}>Welcome back 👋</p>
            <h2 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '6px' }}>
              {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
            </h2>
            <p style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)' }}>
              {user?.department_name ? `${user.department_name} · ` : ''}{user?.email}
            </p>
          </div>

          {/* KPI cards */}
          <div className="fade-in stagger-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {[
              { label: 'Total Submitted', value: tickets.length, color: '#1e3a5f', icon: '📋', change: null },
              { label: 'Open Tickets', value: open.length, color: '#d97706', icon: '🔄', change: null },
              { label: 'Resolved', value: resolved.length, color: '#16a34a', icon: '✅', change: null },
              { label: 'Critical', value: critical.length, color: '#dc2626', icon: '🚨', change: null },
            ].map((s, i) => (
              <div key={i} className="kpi-card">
                <div className="accent-bar" style={{ background: s.color }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <span style={{ fontSize: '22px' }}>{s.icon}</span>
                  <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: '500' }}>All time</span>
                </div>
                <p style={{ fontSize: '32px', fontWeight: '800', color: s.color, lineHeight: 1, marginBottom: '4px' }}>{s.value}</p>
                <p style={{ fontSize: '12px', color: '#64748b', fontWeight: '500' }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Quick actions */}
          <div className="fade-in stagger-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '24px' }}>
            {[
              { href: '/tickets/new', icon: '🎫', label: 'Submit a Ticket', desc: 'Report an ICT issue', color: '#1e3a5f' },
              { href: '/tickets/mine', icon: '📋', label: 'View All Tickets', desc: 'Track your requests', color: '#2563eb' },
              { href: '/knowledge', icon: '📚', label: 'Knowledge Base', desc: 'Find self-help articles', color: '#7c3aed' },
            ].map((item, i) => (
              <a key={i} href={item.href} style={{ textDecoration: 'none' }}>
                <div className="card" style={{ padding: '16px 18px', display: 'flex', alignItems: 'center', gap: '14px', cursor: 'pointer', transition: 'all 0.15s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = item.color; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; }}>
                  <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: item.color + '15', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 }}>
                    {item.icon}
                  </div>
                  <div>
                    <p style={{ fontWeight: '600', fontSize: '13px', color: '#0f172a', marginBottom: '2px' }}>{item.label}</p>
                    <p style={{ fontSize: '12px', color: '#64748b' }}>{item.desc}</p>
                  </div>
                </div>
              </a>
            ))}
          </div>

          {/* Recent tickets */}
          <div className="card fade-in stagger-3" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontWeight: '700', fontSize: '15px' }}>Recent Tickets</h3>
              <a href="/tickets/mine" style={{ fontSize: '12px', color: '#2563eb', fontWeight: '600', textDecoration: 'none' }}>View all →</a>
            </div>
            {tickets.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>📭</p>
                <p style={{ color: '#64748b', fontSize: '14px', marginBottom: '16px' }}>No tickets yet</p>
                <a href="/tickets/new" className="btn btn-primary">Submit your first ticket →</a>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Ticket</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Progress</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.slice(0, 8).map(t => (
                      <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>
                        <td>
                          <p style={{ fontWeight: '600', color: '#1e3a5f', fontSize: '13px' }}>{t.ticket_number}</p>
                          <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</p>
                        </td>
                        <td><span style={{ textTransform: 'capitalize', fontSize: '12px', color: '#475569' }}>{t.category}</span></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={'priority-dot ' + t.priority} />
                            <span className={'badge badge-' + t.priority}>{t.priority}</span>
                          </div>
                        </td>
                        <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                        <td style={{ minWidth: '160px' }}>
                          <StatusTimeline status={t.status} />
                        </td>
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