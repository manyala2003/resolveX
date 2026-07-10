import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import { useLiveDashboard } from '../hooks/useLiveDashboard';
import api from '../api/axios';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area, RadarChart,
  PolarGrid, PolarAngleAxis, Radar,
} from 'recharts';

const C = ['#1A56DB','#059669','#D97706','#DC2626','#7C3AED','#0891B2'];

function LiveIndicator({ lastUpdated }) {
  const [tick, setTick] = useState(false);
  useEffect(() => {
    setTick(true);
    const t = setTimeout(() => setTick(false), 600);
    return () => clearTimeout(t);
  }, [lastUpdated]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{
        width: 8, height: 8, borderRadius: '50%', background: '#10B981',
        display: 'inline-block',
        boxShadow: tick ? '0 0 0 4px rgba(16,185,129,0.3)' : 'none',
        transition: 'box-shadow 0.3s',
      }} />
      <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
        Live · {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Connecting…'}
      </span>
    </div>
  );
}

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [slaData, setSlaData] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const navigate = useNavigate();
  const toast = useToast();
  const { stats: liveStats, lastUpdated, refresh } = useLiveDashboard(10000);
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    (async () => {
      try {
        const [u, s] = await Promise.all([api.get('/auth/me/'), api.get('/stats/admin/')]);
        setUser(u.data); setStats(s.data);
      } catch (e) { navigate('/login'); } finally { setLoading(false); }
    })();
  }, []);

  const checkSLA = async () => {
    try {
      const res = await api.get('/sla/monitor/');
      setSlaData(res.data);
      toast?.info(`SLA check: ${res.data.newly_breached} newly breached, ${res.data.at_risk.length} at risk`);
    } catch (_) { toast?.error('SLA check failed'); }
  };

  const dl = async type => {
    try {
      const url = { excel: '/reports/tickets/excel/', pdf: '/reports/tickets/pdf/', tech: '/reports/technicians/' }[type];
      const r = await api.get(url, { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.data]));
      a.download = { excel: 'tickets.xlsx', pdf: 'tickets.pdf', tech: 'technician_performance.xlsx' }[type];
      a.click(); toast?.success('Report downloaded');
    } catch (_) { toast?.error('Download failed'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const catData = stats?.by_category?.map(c => ({ name: c.category, count: c.count })) || [];
  const statusData = stats?.by_status?.map(s => ({ name: s.status.replace('_',' '), count: s.count })) || [];
  const priData = stats?.by_priority?.map(p => ({ name: p.priority, count: p.count })) || [];
  const dailyData = stats?.daily_trend || [];
  const priColors = { low: '#059669', medium: '#D97706', high: '#EA580C', critical: '#DC2626' };

  const TABS = ['overview', 'sla', 'technicians', 'trends'];

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Admin Dashboard</p>
            <LiveIndicator lastUpdated={lastUpdated} />
          </div>
          <div className="topbar-actions">
            <NotificationCenter userId={user?.id} />
            <button onClick={checkSLA} className="btn btn-ghost btn-sm">🔍 Check SLA</button>
            <button onClick={() => dl('excel')} className="btn btn-ghost btn-sm">Excel</button>
            <button onClick={() => dl('pdf')} className="btn btn-ghost btn-sm">PDF</button>
            <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Performance</button>
          </div>
        </div>

        <div className="page">
          {/* Live KPI strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 10, marginBottom: 20 }}>
            {[
              { label: 'Total', val: liveStats?.total ?? stats?.total ?? 0, color: 'var(--blue)' },
              { label: 'New', val: liveStats?.new ?? 0, color: '#0891B2' },
              { label: 'In Progress', val: liveStats?.in_progress ?? 0, color: 'var(--amber)' },
              { label: 'Resolved Today', val: liveStats?.resolved_today ?? 0, color: 'var(--green)' },
              { label: 'SLA Breached', val: liveStats?.sla_breached ?? stats?.sla_breached ?? 0, color: 'var(--red)' },
              { label: 'Critical Open', val: liveStats?.critical_open ?? 0, color: '#7C3AED' },
            ].map((s, i) => (
              <div key={i} className="kpi" style={{ padding: '14px 16px' }}>
                <p className="kpi-label">{s.label}</p>
                <p className="kpi-value" style={{ color: s.color, fontSize: 26 }}>{s.val}</p>
              </div>
            ))}
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 2, background: '#F1F5F9', borderRadius: 8, padding: 3, marginBottom: 20, width: 'fit-content' }}>
            {TABS.map(t => (
              <button key={t} onClick={() => setActiveTab(t)} style={{
                padding: '7px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 600, transition: 'all 0.12s',
                background: activeTab === t ? '#fff' : 'transparent',
                color: activeTab === t ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: activeTab === t ? 'var(--shadow-xs)' : 'none',
                textTransform: 'capitalize',
              }}>{t}</button>
            ))}
          </div>

          {/* Overview tab */}
          {activeTab === 'overview' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                <div className="card" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Tickets by category</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={catData} barSize={20}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                      <Bar dataKey="count" fill="var(--blue)" radius={[4,4,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="card" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Status distribution</p>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie data={statusData} cx="50%" cy="50%" outerRadius={75} innerRadius={30} dataKey="count" paddingAngle={2}>
                        {statusData.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card" style={{ padding: 16, marginBottom: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>7-day ticket trend</p>
                <ResponsiveContainer width="100%" height={180}>
                  <AreaChart data={dailyData}>
                    <defs>
                      <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1A56DB" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#1A56DB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Area type="monotone" dataKey="created" stroke="#1A56DB" strokeWidth={2} fill="url(#colorCreated)" name="Created" />
                    <Area type="monotone" dataKey="resolved" stroke="#059669" strokeWidth={2} fill="url(#colorResolved)" name="Resolved" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </>
          )}

          {/* SLA tab */}
          {activeTab === 'sla' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, marginBottom: 20 }}>
                {[
                  { label: 'SLA Breached', val: stats?.sla_breached || 0, color: 'var(--red)', desc: 'Exceeded deadline' },
                  { label: 'Escalated', val: stats?.escalated || 0, color: 'var(--orange)', desc: 'Auto-escalated tickets' },
                  { label: 'At Risk', val: slaData?.at_risk?.length ?? '—', color: 'var(--amber)', desc: 'SLA at risk tickets' },
                ].map((s, i) => (
                  <div key={i} className="kpi">
                    <p className="kpi-label">{s.label}</p>
                    <p className="kpi-value" style={{ color: s.color }}>{s.val}</p>
                    <p className="kpi-sub">{s.desc}</p>
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 16, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <p style={{ fontWeight: 700, fontSize: 14 }}>SLA Policy</p>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
                  {[
                    { priority: 'Critical', hours: 2, color: 'var(--red)' },
                    { priority: 'High', hours: 8, color: 'var(--orange)' },
                    { priority: 'Medium', hours: 24, color: 'var(--amber)' },
                    { priority: 'Low', hours: 48, color: 'var(--green)' },
                  ].map(s => (
                    <div key={s.priority} style={{ padding: '14px', background: 'var(--surface)', borderRadius: 8, textAlign: 'center', border: `1px solid ${s.color}20` }}>
                      <p style={{ fontSize: 11, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>{s.priority}</p>
                      <p style={{ fontSize: 28, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.hours}h</p>
                      <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>SLA window</p>
                    </div>
                  ))}
                </div>
              </div>

              {slaData?.at_risk?.length > 0 && (
                <div className="card" style={{ overflow: 'hidden' }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: '#FFFBEB' }}>
                    <p style={{ fontWeight: 700, fontSize: 13, color: 'var(--amber)' }}>⚠️ Tickets at SLA Risk ({slaData.at_risk.length})</p>
                  </div>
                  <table className="tbl">
                    <thead><tr><th>Ticket</th><th>Priority</th><th>SLA Status</th><th>Remaining</th></tr></thead>
                    <tbody>
                      {slaData.at_risk.map((t, i) => (
                        <tr key={i}>
                          <td>
                            <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12 }}>{t.ticket_number}</p>
                            <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 200 }}>{t.title}</p>
                          </td>
                          <td><span className={'badge badge-' + t.priority}>{t.priority}</span></td>
                          <td><span style={{ fontSize: 11, fontWeight: 600, color: 'var(--amber)' }}>⚠️ {t.sla_status.replace('_',' ')}</span></td>
                          <td style={{ fontSize: 12, fontWeight: 600, color: 'var(--red)' }}>{t.sla_remaining_hours}h left</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {!slaData && (
                <div className="card" style={{ padding: '32px 16px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 12 }}>Click "Check SLA" to analyse current SLA status for all open tickets.</p>
                  <button onClick={checkSLA} className="btn btn-primary">🔍 Check SLA Now</button>
                </div>
              )}
            </>
          )}

          {/* Technicians tab */}
          {activeTab === 'technicians' && (
            <>
              {/* Radar chart for top technician */}
              {stats?.technician_performance?.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                  <div className="card" style={{ padding: 16 }}>
                    <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Technician workload</p>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={stats.technician_performance} barSize={16} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={80} />
                        <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="assigned" name="Assigned" fill="#1A56DB" radius={[0,4,4,0]} stackId="a" />
                        <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[0,4,4,0]} stackId="b" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="card" style={{ padding: 16 }}>
                    <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Resolution rates</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {stats.technician_performance.map((t, i) => (
                        <div key={i}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <p style={{ fontSize: 12, fontWeight: 500 }}>{t.name}</p>
                            <p style={{ fontSize: 12, fontWeight: 700, color: t.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)' }}>{t.resolution_rate}%</p>
                          </div>
                          <div style={{ height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${t.resolution_rate}%`, background: t.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)', borderRadius: 3, transition: 'width 0.5s ease' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="card overflow-x">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                  <p style={{ fontWeight: 700, fontSize: 14 }}>Technician performance</p>
                  <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Export</button>
                </div>
                <table className="tbl">
                  <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Pending</th><th>Avg Resolution</th><th>Avg Rating</th><th>SLA Breaches</th><th>Rate</th></tr></thead>
                  <tbody>
                    {stats?.technician_performance?.map((t, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 600 }}>{t.name}</td>
                        <td>{t.assigned}</td>
                        <td style={{ color: 'var(--green)', fontWeight: 600 }}>{t.resolved}</td>
                        <td style={{ color: 'var(--amber)' }}>{t.pending}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.avg_resolution_hours ? `${t.avg_resolution_hours}h` : '—'}</td>
                        <td style={{ color: 'var(--amber)' }}>{t.avg_rating ? `★ ${t.avg_rating}` : '—'}</td>
                        <td style={{ color: t.sla_breached > 0 ? 'var(--red)' : 'var(--green)', fontWeight: 600 }}>{t.sla_breached}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 50, height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${t.resolution_rate}%`, background: t.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)', borderRadius: 3 }} />
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: t.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)' }}>{t.resolution_rate}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Trends tab */}
          {activeTab === 'trends' && (
            <>
              <div className="card" style={{ padding: 16, marginBottom: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Daily ticket activity (last 7 days)</p>
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={dailyData}>
                    <defs>
                      <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1A56DB" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#1A56DB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area type="monotone" dataKey="created" stroke="#1A56DB" strokeWidth={2.5} fill="url(#gc)" name="Created" dot={{ fill: '#1A56DB', r: 4 }} />
                    <Area type="monotone" dataKey="resolved" stroke="#059669" strokeWidth={2.5} fill="url(#gr)" name="Resolved" dot={{ fill: '#059669', r: 4 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div className="card" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Priority breakdown</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={priData} barSize={22}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                      <Bar dataKey="count" radius={[4,4,0,0]}>
                        {priData.map((p, i) => <Cell key={i} fill={priColors[p.name] || 'var(--blue)'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="card" style={{ padding: 16 }}>
                  <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Category breakdown</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie data={catData} cx="50%" cy="50%" outerRadius={70} dataKey="count" paddingAngle={2} label={({ name, count }) => count > 0 ? name : ''} labelLine={false}>
                        {catData.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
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