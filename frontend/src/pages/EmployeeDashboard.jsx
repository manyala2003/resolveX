import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { DashboardSkeleton } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

function StatusPips({ status }) {
  const steps = ['new','assigned','in_progress','resolved','closed'];
  const cur = steps.indexOf(status);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
      {steps.map((_, i) => (
        <div key={i} style={{ width: i === cur ? 14 : 6, height: 6, borderRadius: 3, background: i <= cur ? 'var(--amber)' : 'var(--border)', transition: 'all 0.2s' }} />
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
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, tk] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(u.data); setTickets(tk.data);
      } catch (e) {
        if (e.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load dashboard');
      } finally { setLoading(false); }
    })();
  }, []);

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="employee" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240 }}>
        <div className="topbar"><div className="topbar-left"><div className="skel" style={{ height: 14, width: 100 }} /></div></div>
        <DashboardSkeleton />
      </div>
    </div>
  );

  const open = tickets.filter(t => !['resolved','closed'].includes(t.status));
  const resolved = tickets.filter(t => ['resolved','closed'].includes(t.status));
  const critical = tickets.filter(t => t.priority === 'critical' && !['resolved','closed'].includes(t.status));
  const unrated = tickets.filter(t => t.status === 'resolved' && !t.rating);

  const kpis = [
    { label: 'Total tickets', value: tickets.length, color: 'var(--text-1)', sub: 'All time' },
    { label: 'Open', value: open.length, color: 'var(--amber)', sub: 'Awaiting resolution' },
    { label: 'Resolved', value: resolved.length, color: 'var(--green)', sub: 'Successfully closed' },
    { label: 'Critical', value: critical.length, color: 'var(--red)', sub: 'Needs immediate attention' },
  ];

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Dashboard</p>
            <p className="topbar-sub">{new Date().toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
          <div className="topbar-right">
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-amber">New ticket</a>
          </div>
        </div>

        <div className="page">
          {/* Rate prompt */}
          {unrated.length > 0 && (
            <div className="ticket-stub" style={{ padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1)', marginBottom: 2 }}>
                  {unrated.length} ticket{unrated.length > 1 ? 's' : ''} resolved — awaiting your rating
                </p>
                <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Help us improve by rating the support you received</p>
              </div>
              <a href={`/tickets/${unrated[0].id}`} className="btn btn-ghost btn-sm">Rate →</a>
            </div>
          )}

          {/* KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
            {kpis.map((k, i) => (
              <div key={i} className="kpi-card fade-up" style={{ '--kpi-color': k.color, animationDelay: `${i * 0.05}s` }}>
                <p className="kpi-label">{k.label}</p>
                <p className="kpi-value" style={{ color: k.color, marginTop: 10 }}>{k.value}</p>
                <p className="kpi-sub">{k.sub}</p>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16 }}>
            {/* Recent tickets */}
            <div className="card">
              <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <p style={{ fontSize: 13, fontWeight: 600 }}>Recent tickets</p>
                <a href="/tickets/mine" style={{ fontSize: 12, color: 'var(--amber)', textDecoration: 'none', fontWeight: 500 }}>View all</a>
              </div>
              {tickets.length === 0 ? (
                <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>No tickets yet.</p>
                  <a href="/tickets/new" className="btn btn-amber">Submit your first ticket</a>
                </div>
              ) : (
                <div className="overflow-x">
                  <table className="tbl">
                    <thead>
                      <tr>
                        <th>Ticket</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Progress</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.slice(0, 10).map(t => (
                        <tr key={t.id} className="clickable" onClick={() => navigate(`/tickets/${t.id}`)}>
                          <td>
                            <p className="ticket-num-link">{t.ticket_number}</p>
                            <p className="truncate" style={{ fontSize: 12, color: 'var(--text-2)', maxWidth: 220, marginTop: 2 }}>{t.title}</p>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span className={'p-dot ' + t.priority} />
                              <span className={'badge badge-' + t.priority}>{t.priority}</span>
                            </div>
                          </td>
                          <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                          <td><StatusPips status={t.status} /></td>
                          <td style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick actions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="card-flat" style={{ padding: '14px 16px' }}>
                <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12, fontFamily: 'var(--font-mono)' }}>Quick actions</p>
                {[
                  { href: '/tickets/new', label: 'Submit a ticket', desc: 'Report an ICT issue' },
                  { href: '/tickets/mine', label: 'My tickets', desc: 'Track your requests' },
                  { href: '/knowledge', label: 'Knowledge base', desc: 'Find self-help articles' },
                ].map((a, i) => (
                  <a key={i} href={a.href} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 0', borderBottom: i < 2 ? '1px solid var(--border)' : 'none', textDecoration: 'none', transition: 'opacity var(--t)' }}
                    onMouseEnter={e => e.currentTarget.style.opacity = '0.7'}
                    onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)', marginBottom: 1 }}>{a.label}</p>
                      <p style={{ fontSize: 11.5, color: 'var(--text-3)' }}>{a.desc}</p>
                    </div>
                    <span style={{ color: 'var(--amber)', fontSize: 14 }}>→</span>
                  </a>
                ))}
              </div>

              {/* Status breakdown */}
              <div className="card-flat" style={{ padding: '14px 16px' }}>
                <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12, fontFamily: 'var(--font-mono)' }}>Status breakdown</p>
                {['new','assigned','in_progress','resolved'].map(s => {
                  const count = tickets.filter(t => t.status === s).length;
                  const pct = tickets.length > 0 ? (count / tickets.length) * 100 : 0;
                  return (
                    <div key={s} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-2)', textTransform: 'capitalize' }}>{s.replace('_', ' ')}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{count}</span>
                      </div>
                      <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: 'var(--amber)', borderRadius: 2, transition: 'width 0.5s ease' }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}