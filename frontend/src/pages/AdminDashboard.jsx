import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const COLORS = ['#1e3a5f', '#0ea5e9', '#16a34a', '#d97706', '#dc2626', '#7c3aed'];

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, statsRes] = await Promise.all([api.get('/auth/me/'), api.get('/stats/admin/')]);
        setUser(userRes.data);
        setStats(statsRes.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load dashboard');
      } finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const downloadReport = async (type) => {
    try {
      const url = type === 'excel' ? '/reports/tickets/excel/' : type === 'pdf' ? '/reports/tickets/pdf/' : '/reports/technicians/';
      const res = await api.get(url, { responseType: 'blob' });
      const blob = new Blob([res.data]);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = type === 'pdf' ? 'tickets_report.pdf' : type === 'tech' ? 'technician_performance.xlsx' : 'tickets_report.xlsx';
      link.click();
      toast?.success('Report downloaded!');
    } catch (e) { toast?.error('Failed to download report.'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const categoryData = stats?.by_category?.map(c => ({ name: c.category, count: c.count })) || [];
  const statusData = stats?.by_status?.map(s => ({ name: s.status.replace('_', ' '), count: s.count })) || [];
  const priorityData = stats?.by_priority?.map(p => ({ name: p.priority, count: p.count })) || [];

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Admin Dashboard</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Platform overview and analytics</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <NotificationCenter userId={user?.id} />
            <button onClick={() => downloadReport('excel')} className="btn btn-secondary btn-sm">📊 Excel</button>
            <button onClick={() => downloadReport('pdf')} className="btn btn-secondary btn-sm">📄 PDF</button>
            <button onClick={() => downloadReport('tech')} className="btn btn-secondary btn-sm">👥 Performance</button>
          </div>
        </div>

        <div className="page-content">
          {/* KPI cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {[
              { label: 'Total Tickets', value: stats?.total || 0, color: '#1e3a5f', icon: '📋', desc: 'All time' },
              { label: 'Open Tickets', value: stats?.open || 0, color: '#d97706', icon: '🔄', desc: 'Needs attention' },
              { label: 'Resolved', value: stats?.resolved || 0, color: '#16a34a', icon: '✅', desc: 'Successfully closed' },
            ].map((s, i) => (
              <div key={i} className="kpi-card fade-in" style={{ animationDelay: `${i * 0.05}s` }}>
                <div className="accent-bar" style={{ background: s.color }} />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <span style={{ fontSize: '24px' }}>{s.icon}</span>
                  <span style={{ fontSize: '11px', color: '#94a3b8' }}>{s.desc}</span>
                </div>
                <p style={{ fontSize: '36px', fontWeight: '800', color: s.color, lineHeight: 1, marginBottom: '4px' }}>{s.value}</p>
                <p style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
            <div className="card fade-in stagger-1" style={{ padding: '20px' }}>
              <h3 style={{ fontWeight: '700', fontSize: '14px', marginBottom: '16px' }}>📊 Tickets by Category</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Bar dataKey="count" fill="#1e3a5f" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card fade-in stagger-2" style={{ padding: '20px' }}>
              <h3 style={{ fontWeight: '700', fontSize: '14px', marginBottom: '16px' }}>🍩 Tickets by Status</h3>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={statusData} cx="50%" cy="50%" outerRadius={75} innerRadius={30} dataKey="count" label={({ name, count }) => count > 0 ? `${name}: ${count}` : ''} labelLine={false}>
                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card fade-in stagger-3" style={{ padding: '20px', marginBottom: '24px' }}>
            <h3 style={{ fontWeight: '700', fontSize: '14px', marginBottom: '16px' }}>⚡ Tickets by Priority</h3>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={priorityData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={65} />
                <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
                <Bar dataKey="count" radius={[0,4,4,0]}>
                  {priorityData.map((p, i) => {
                    const colors = { low: '#16a34a', medium: '#d97706', high: '#f97316', critical: '#dc2626' };
                    return <Cell key={i} fill={colors[p.name] || '#1e3a5f'} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Technician performance */}
          <div className="card fade-in stagger-4" style={{ overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ fontWeight: '700', fontSize: '15px' }}>👥 Technician Performance</h3>
              <button onClick={() => downloadReport('tech')} className="btn btn-secondary btn-sm">⬇️ Export</button>
            </div>
            {(!stats?.technician_performance || stats.technician_performance.length === 0) ? (
              <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>No technicians yet.</div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Resolution Rate</th><th>Avg Rating</th></tr></thead>
                  <tbody>
                    {stats.technician_performance.map((t, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: '600' }}>{t.name}</td>
                        <td>{t.assigned}</td>
                        <td>{t.resolved}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div style={{ flex: 1, height: '6px', background: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: t.assigned > 0 ? `${(t.resolved / t.assigned) * 100}%` : '0%', background: '#16a34a', borderRadius: '3px' }} />
                            </div>
                            <span style={{ fontSize: '12px', fontWeight: '600', color: '#16a34a' }}>
                              {t.assigned > 0 ? Math.round((t.resolved / t.assigned) * 100) + '%' : '—'}
                            </span>
                          </div>
                        </td>
                        <td>{t.avg_rating ? <span>⭐ {t.avg_rating}/5</span> : <span style={{ color: '#94a3b8' }}>—</span>}</td>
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