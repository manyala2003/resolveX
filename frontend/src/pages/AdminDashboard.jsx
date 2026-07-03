import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const COLORS = ['#1e3a5f', '#0ea5e9', '#16a34a', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#374151'];

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, statsRes] = await Promise.all([
          api.get('/auth/me/'),
          api.get('/stats/admin/'),
        ]);
        setUser(userRes.data);
        setStats(statsRes.data);
      } catch (err) { navigate('/login'); }
      finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const categoryData = stats?.by_category?.map(c => ({ name: c.category, count: c.count })) || [];
  const priorityData = stats?.by_priority?.map(p => ({ name: p.priority, count: p.count })) || [];
  const statusData = stats?.by_status?.map(s => ({ name: s.status.replace('_', ' '), count: s.count })) || [];

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: '700' }}>Admin Dashboard</h1>
            <p style={{ fontSize: '13px', color: '#64748b' }}>Platform overview and analytics</p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {[
            { label: 'Total Tickets', value: stats?.total || 0, color: '#1e3a5f' },
            { label: 'Open Tickets', value: stats?.open || 0, color: '#d97706' },
            { label: 'Resolved', value: stats?.resolved || 0, color: '#16a34a' },
          ].map((s, i) => (
            <div key={i} className="card">
              <p style={{ fontSize: '32px', fontWeight: '700', color: s.color }}>{s.value}</p>
              <p style={{ fontSize: '13px', color: '#64748b' }}>{s.label}</p>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
          <div className="card">
            <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '16px' }}>Tickets by Category</h3>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={categoryData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1e3a5f" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="card">
            <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '16px' }}>Tickets by Status</h3>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusData} cx="50%" cy="50%" outerRadius={75} dataKey="count" label={({ name, count }) => count > 0 ? name : ''}>
                  {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '16px' }}>Tickets by Priority</h3>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={priorityData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
              <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={70} />
              <Tooltip />
              <Bar dataKey="count" radius={[0,4,4,0]}>
                {priorityData.map((p, i) => {
                  const colors = { low: '#16a34a', medium: '#d97706', high: '#ea580c', critical: '#dc2626' };
                  return <Cell key={i} fill={colors[p.name] || '#1e3a5f'} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ fontSize: '14px', fontWeight: '700', marginBottom: '14px' }}>Technician Performance</h3>
          {stats?.technician_performance?.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '13px' }}>No technicians yet.</p>
          ) : (
            <table>
              <thead><tr><th>Technician</th><th>Assigned</th><th>Resolved</th><th>Resolution Rate</th></tr></thead>
              <tbody>
                {stats?.technician_performance?.map((t, i) => (
                  <tr key={i}>
                    <td>{t.name}</td>
                    <td>{t.assigned}</td>
                    <td>{t.resolved}</td>
                    <td>{t.assigned > 0 ? Math.round((t.resolved / t.assigned) * 100) + '%' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}