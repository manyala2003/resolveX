import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const C = ['#1A56DB','#059669','#D97706','#DC2626','#7C3AED','#0891B2'];

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    (async () => {
      try {
        const [u, s] = await Promise.all([api.get('/auth/me/'), api.get('/stats/admin/')]);
        setUser(u.data); setStats(s.data);
      } catch (e) { navigate('/login'); } finally { setLoading(false); }
    })();
  }, []);

  const dl = async type => {
    try {
      const url = { excel: '/reports/tickets/excel/', pdf: '/reports/tickets/pdf/', tech: '/reports/technicians/' }[type];
      const r = await api.get(url, { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.data]));
      a.download = { excel: 'tickets.xlsx', pdf: 'tickets.pdf', tech: 'technician_performance.xlsx' }[type];
      a.click();
      toast?.success('Report downloaded');
    } catch (_) { toast?.error('Download failed'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const catData = stats?.by_category?.map(c => ({ name: c.category, count: c.count })) || [];
  const statusData = stats?.by_status?.map(s => ({ name: s.status.replace('_',' '), count: s.count })) || [];
  const priData = stats?.by_priority?.map(p => ({ name: p.priority, count: p.count })) || [];

  const priColors = { low: '#059669', medium: '#D97706', high: '#EA580C', critical: '#DC2626' };

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Admin Dashboard</p>
            <p className="topbar-sub">Platform analytics and management</p>
          </div>
          <div className="topbar-actions">
            <NotificationCenter userId={user?.id} />
            <button onClick={() => dl('excel')} className="btn btn-ghost btn-sm">Excel</button>
            <button onClick={() => dl('pdf')} className="btn btn-ghost btn-sm">PDF</button>
            <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Performance</button>
          </div>
        </div>

        <div className="page">
          {/* KPIs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, marginBottom: 24 }}>
            {[
              { label: 'Total tickets', val: stats?.total || 0, sub: 'All time', color: 'var(--blue)' },
              { label: 'Open tickets', val: stats?.open || 0, sub: 'Needs attention', color: 'var(--amber)' },
              { label: 'Resolved', val: stats?.resolved || 0, sub: 'Closed successfully', color: 'var(--green)' },
            ].map((s, i) => (
              <div key={i} className={'kpi fade-up d' + (i+1)}>
                <p className="kpi-label">{s.label}</p>
                <p className="kpi-value" style={{ color: s.color }}>{s.val}</p>
                <p className="kpi-sub">{s.sub}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
            <div className="card" style={{ padding: 16 }}>
              <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Tickets by category</p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={catData} barSize={22}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                  <Bar dataKey="count" fill="var(--blue)" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card" style={{ padding: 16 }}>
              <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Tickets by status</p>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" outerRadius={70} innerRadius={28} dataKey="count" paddingAngle={2}>
                    {statusData.map((_, i) => <Cell key={i} fill={C[i % C.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Tickets by priority</p>
            <ResponsiveContainer width="100%" height={140}>
              <BarChart data={priData} layout="vertical" barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} width={60} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12 }} />
                <Bar dataKey="count" radius={[0,4,4,0]}>
                  {priData.map((p, i) => <Cell key={i} fill={priColors[p.name] || 'var(--blue)'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Technician performance */}
          <div className="card overflow-x">
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontWeight: 700, fontSize: 14 }}>Technician performance</p>
              <button onClick={() => dl('tech')} className="btn btn-ghost btn-sm">Export</button>
            </div>
            {(!stats?.technician_performance?.length) ? (
              <div style={{ padding: '28px 16px', textAlign: 'center', fontSize: 13, color: 'var(--text-3)' }}>No technicians yet.</div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Rate</th><th>Avg rating</th></tr></thead>
                <tbody>
                  {stats.technician_performance.map((t, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600, fontSize: 13 }}>{t.name}</td>
                      <td style={{ fontSize: 13 }}>{t.assigned}</td>
                      <td style={{ fontSize: 13 }}>{t.resolved}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div style={{ flex: 1, height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden', maxWidth: 80 }}>
                            <div style={{ height: '100%', width: t.assigned > 0 ? `${(t.resolved/t.assigned)*100}%` : '0%', background: 'var(--green)', borderRadius: 3 }} />
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)', minWidth: 32 }}>
                            {t.assigned > 0 ? Math.round((t.resolved/t.assigned)*100) + '%' : '—'}
                          </span>
                        </div>
                      </td>
                      <td style={{ fontSize: 13, color: t.avg_rating ? 'var(--amber)' : 'var(--text-3)' }}>
                        {t.avg_rating ? `★ ${t.avg_rating}` : '—'}
                      </td>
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