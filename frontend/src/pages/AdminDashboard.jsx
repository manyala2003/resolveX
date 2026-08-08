import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { DashboardSkeleton, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const C = ['#F59E0B','#2563EB','#16A34A','#DC2626','#7C3AED','#0891B2'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--black)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 'var(--r-sm)', padding: '8px 12px', color: '#fff', fontSize: 12, fontFamily: 'var(--font)' }}>
      {label && <p style={{ color: 'rgba(255,255,255,0.5)', marginBottom: 4, fontSize: 11 }}>{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color || '#fff' }}>{p.name}: <strong>{p.value}</strong></p>
      ))}
    </div>
  );
};

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [liveStats, setLiveStats] = useState(null);
  const [slaData, setSlaData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, s, ls] = await Promise.all([api.get('/auth/me/'), api.get('/stats/admin/'), api.get('/stats/live/')]);
        setUser(u.data); setStats(s.data); setLiveStats(ls.data);
      } catch (e) { navigate('/login'); }
      finally { setLoading(false); }
    })();
    const interval = setInterval(async () => {
      try { const r = await api.get('/stats/live/'); setLiveStats(r.data); } catch (_) {}
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const checkSLA = async () => {
    try {
      const res = await api.get('/sla/monitor/');
      setSlaData(res.data);
      toast?.info(`SLA check complete. ${res.data.newly_breached} new breaches.`);
    } catch (_) { toast?.error('SLA check failed'); }
  };

  const dl = async type => {
    try {
      const urls = { excel: '/reports/tickets/excel/', pdf: '/reports/tickets/pdf/', tech: '/reports/technicians/' };
      const names = { excel: 'tickets.xlsx', pdf: 'tickets.pdf', tech: 'technician_performance.xlsx' };
      const r = await api.get(urls[type], { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.data]));
      a.download = names[type]; a.click();
      toast?.success('Report downloaded');
    } catch (_) { toast?.error('Download failed'); }
  };

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="admin" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div>
    </div>
  );

  const catData = stats?.by_category?.map(c => ({ name: c.category, value: c.count })) || [];
  const statusData = stats?.by_status?.map(s => ({ name: s.status.replace('_',' '), value: s.count })) || [];
  const priData = stats?.by_priority?.map(p => ({ name: p.priority, value: p.count })) || [];
  const dailyData = stats?.daily_trend || [];
  const priColors = { low: '#16A34A', medium: '#F59E0B', high: '#EA580C', critical: '#DC2626' };

  const TABS = ['overview', 'sla', 'technicians', 'trends'];

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Admin Dashboard</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#16A34A', display: 'inline-block' }} />
              <p className="topbar-sub">Live · Updates every 10s</p>
            </div>
          </div>
          <div className="topbar-right">
            <NotificationCenter userId={user?.id} />
            <button onClick={checkSLA} className="btn btn-ghost btn-sm">Check SLA</button>
            <button onClick={() => dl('excel')} className="btn btn-ghost btn-sm">Excel</button>
            <button onClick={() => dl('pdf')} className="btn btn-ghost btn-sm">PDF</button>
            <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Performance</button>
          </div>
        </div>

        <div className="page">
          {/* Live KPI strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10, marginBottom: 20 }}>
            {[
              { label: 'Total', val: liveStats?.total ?? stats?.total ?? 0, color: 'var(--text-1)' },
              { label: 'New', val: liveStats?.new ?? 0, color: '#0891B2' },
              { label: 'In Progress', val: liveStats?.in_progress ?? 0, color: 'var(--amber)' },
              { label: 'Resolved Today', val: liveStats?.resolved_today ?? 0, color: 'var(--green)' },
              { label: 'SLA Breached', val: liveStats?.sla_breached ?? 0, color: 'var(--red)' },
              { label: 'Critical Open', val: liveStats?.critical_open ?? 0, color: 'var(--purple)' },
            ].map((k, i) => (
              <div key={i} className="kpi-card fade-up" style={{ '--kpi-color': k.color, animationDelay: `${i * 0.04}s`, padding: '14px 16px' }}>
                <p className="kpi-label" style={{ fontSize: 10 }}>{k.label}</p>
                <p className="kpi-value" style={{ color: k.color, fontSize: 22, marginTop: 8 }}>{k.val}</p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--border)', marginBottom: 20 }}>
            {TABS.map(t => (
              <button key={t} onClick={() => setActiveTab(t)} style={{
                padding: '9px 18px', border: 'none', cursor: 'pointer', fontFamily: 'var(--font)',
                fontSize: 13, fontWeight: 500, background: 'transparent', transition: 'all var(--t)',
                color: activeTab === t ? 'var(--text-1)' : 'var(--text-3)',
                borderBottom: activeTab === t ? '2px solid var(--amber)' : '2px solid transparent',
                marginBottom: -1, textTransform: 'capitalize',
              }}>{t}</button>
            ))}
          </div>

          {activeTab === 'overview' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div className="card" style={{ padding: 18 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>Tickets by category</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={catData} barSize={18}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-3)', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" name="Tickets" fill="var(--amber)" radius={[3,3,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="card" style={{ padding: 18 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>Status distribution</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={statusData} cx="50%" cy="50%" outerRadius={72} innerRadius={30} dataKey="value" paddingAngle={2}>
                        {statusData.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'var(--font-mono)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Technician performance table */}
              <div className="card overflow-x">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>Technician performance</p>
                  <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Export</button>
                </div>
                {!stats?.technician_performance?.length ? (
                  <div style={{ padding: '32px', textAlign: 'center', fontSize: 13, color: 'var(--text-3)' }}>No technicians yet.</div>
                ) : (
                  <table className="tbl">
                    <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Rate</th><th>Avg Rating</th><th>SLA</th></tr></thead>
                    <tbody>
                      {stats.technician_performance.map((t, i) => (
                        <tr key={i}>
                          <td style={{ fontWeight: 600, fontSize: 13 }}>{t.name}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{t.assigned}</td>
                          <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--green)' }}>{t.resolved}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <div style={{ width: 48, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                                <div style={{ height: '100%', width: `${t.resolution_rate || 0}%`, background: 'var(--amber)', borderRadius: 2 }} />
                              </div>
                              <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>{t.resolution_rate ?? (t.assigned > 0 ? Math.round((t.resolved/t.assigned)*100) : 0)}%</span>
                            </div>
                          </td>
                          <td style={{ fontSize: 12, color: 'var(--amber)' }}>{t.avg_rating ? `★ ${t.avg_rating}` : '—'}</td>
                          <td style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: t.sla_breached > 0 ? 'var(--red)' : 'var(--green)' }}>{t.sla_breached ?? 0} breached</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}

          {activeTab === 'sla' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12, marginBottom: 20 }}>
                {[
                  { priority: 'Critical', hours: 2, color: 'var(--red)' },
                  { priority: 'High', hours: 8, color: 'var(--orange)' },
                  { priority: 'Medium', hours: 24, color: 'var(--amber)' },
                  { priority: 'Low', hours: 48, color: 'var(--green)' },
                ].map(s => (
                  <div key={s.priority} className="ticket-stub" style={{ padding: '16px 18px', borderLeftColor: s.color }}>
                    <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.priority}</p>
                    <p style={{ fontSize: 28, fontWeight: 700, fontFamily: 'var(--font-mono)', color: s.color, lineHeight: 1 }}>{s.hours}h</p>
                    <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>SLA window</p>
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: '18px 20px', marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>SLA scan results</p>
                  <button onClick={checkSLA} className="btn btn-amber btn-sm">Run SLA check</button>
                </div>
                {!slaData ? (
                  <p style={{ fontSize: 13, color: 'var(--text-3)' }}>Click "Run SLA check" to scan all open tickets.</p>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
                    <div style={{ padding: '14px', background: 'var(--surface)', borderRadius: 'var(--r)' }}>
                      <p style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Tickets checked</p>
                      <p style={{ fontSize: 24, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{slaData.checked}</p>
                    </div>
                    <div style={{ padding: '14px', background: 'var(--red-bg)', borderRadius: 'var(--r)', border: '1px solid var(--red-border)' }}>
                      <p style={{ fontSize: 10, color: 'var(--red)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Newly breached</p>
                      <p style={{ fontSize: 24, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--red)' }}>{slaData.newly_breached}</p>
                    </div>
                    <div style={{ padding: '14px', background: 'var(--amber-bg)', borderRadius: 'var(--r)', border: '1px solid rgba(245,158,11,0.2)' }}>
                      <p style={{ fontSize: 10, color: 'var(--amber)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>At risk</p>
                      <p style={{ fontSize: 24, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--amber)' }}>{slaData.at_risk?.length ?? 0}</p>
                    </div>
                  </div>
                )}
              </div>

              {slaData?.at_risk?.length > 0 && (
                <div className="card overflow-x">
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                    <p style={{ fontSize: 13, fontWeight: 600 }}>At-risk tickets</p>
                  </div>
                  <table className="tbl">
                    <thead><tr><th>Ticket</th><th>Title</th><th>Priority</th><th>SLA Status</th><th>Remaining</th></tr></thead>
                    <tbody>
                      {slaData.at_risk.map((t, i) => (
                        <tr key={i}>
                          <td><span className="ticket-num">{t.ticket_number}</span></td>
                          <td><p className="truncate" style={{ maxWidth: 240, fontSize: 13 }}>{t.title}</p></td>
                          <td><span className={'badge badge-' + t.priority}>{t.priority}</span></td>
                          <td><span style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 600 }}>{t.sla_status?.replace('_',' ')}</span></td>
                          <td><span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--red)' }}>{t.sla_remaining_hours}h</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {activeTab === 'technicians' && (
            <div className="card overflow-x">
              <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                <p style={{ fontSize: 13, fontWeight: 600 }}>Full performance breakdown</p>
                <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Export Excel</button>
              </div>
              <table className="tbl">
                <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Pending</th><th>Resolution rate</th><th>Avg resolution</th><th>Rating</th><th>SLA breaches</th></tr></thead>
                <tbody>
                  {stats?.technician_performance?.map((t, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600 }}>{t.name}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{t.assigned}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--green)' }}>{t.resolved}</td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--amber)' }}>{t.pending}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ width: 56, height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${t.resolution_rate ?? (t.assigned > 0 ? Math.round((t.resolved/t.assigned)*100) : 0)}%`, background: 'var(--amber)', borderRadius: 2 }} />
                          </div>
                          <span style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>{t.resolution_rate ?? (t.assigned > 0 ? Math.round((t.resolved/t.assigned)*100) : 0)}%</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: 'var(--text-2)' }}>{t.avg_resolution_hours ? `${t.avg_resolution_hours}h` : '—'}</td>
                      <td style={{ fontSize: 12, color: 'var(--amber)' }}>{t.avg_rating ? `★ ${t.avg_rating}` : '—'}</td>
                      <td style={{ fontSize: 12, fontFamily: 'var(--font-mono)', color: (t.sla_breached ?? 0) > 0 ? 'var(--red)' : 'var(--green)' }}>{t.sla_breached ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'trends' && (
            <>
              <div className="card" style={{ padding: 18, marginBottom: 14 }}>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>7-day ticket activity</p>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={dailyData}>
                    <defs>
                      <linearGradient id="gAmber" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16A34A" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#16A34A" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-3)', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontFamily: 'var(--font-mono)' }} />
                    <Area type="monotone" dataKey="created" stroke="#F59E0B" strokeWidth={2} fill="url(#gAmber)" name="Created" dot={{ fill: '#F59E0B', r: 3, strokeWidth: 0 }} />
                    <Area type="monotone" dataKey="resolved" stroke="#16A34A" strokeWidth={2} fill="url(#gGreen)" name="Resolved" dot={{ fill: '#16A34A', r: 3, strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div className="card" style={{ padding: 18 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Priority breakdown</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={priData} barSize={20}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-3)', fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="value" name="Tickets" radius={[3,3,0,0]}>
                        {priData.map((p, i) => <Cell key={i} fill={priColors[p.name] || 'var(--amber)'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="card" style={{ padding: 18 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 14 }}>Category breakdown</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={catData} cx="50%" cy="50%" outerRadius={70} dataKey="value" paddingAngle={2}>
                        {catData.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'var(--font-mono)' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}