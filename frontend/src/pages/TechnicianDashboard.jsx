import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function TechnicianDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, ticketsRes, statsRes] = await Promise.all([
          api.get('/auth/me/'),
          api.get('/tickets/technician/'),
          api.get('/stats/technician/'),
        ]);
        setUser(userRes.data);
        setTickets(ticketsRes.data);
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

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: '700' }}>Welcome, {user?.first_name}</h1>
            <p style={{ fontSize: '13px', color: '#64748b' }}>ICT Technician Dashboard</p>
          </div>
          <a href="/technician/queue" className="btn-primary" style={{ textDecoration: 'none' }}>📥 Open Queue</a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {[
            { label: 'Total Assigned', value: stats?.assigned || 0, color: '#1e3a5f' },
            { label: 'Pending', value: stats?.pending || 0, color: '#d97706' },
            { label: 'Completed', value: stats?.completed || 0, color: '#16a34a' },
            { label: 'Avg Hours', value: stats?.avg_resolution_hours || '—', color: '#2563eb' },
          ].map((s, i) => (
            <div key={i} className="card">
              <p style={{ fontSize: '26px', fontWeight: '700', color: s.color }}>{s.value}</p>
              <p style={{ fontSize: '12px', color: '#64748b' }}>{s.label}</p>
            </div>
          ))}
        </div>

        <div className="card">
          <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>My Assigned Tickets</h3>
          {tickets.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', padding: '20px 0' }}>
              No tickets assigned. <a href="/technician/queue" style={{ color: '#1e3a5f' }}>Check the open queue →</a>
            </p>
          ) : (
            <table>
              <thead>
                <tr><th>Ticket #</th><th>Title</th><th>Priority</th><th>Status</th><th>Created</th></tr>
              </thead>
              <tbody>
                {tickets.map(t => (
                  <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>
                    <td style={{ color: '#1e3a5f', fontWeight: '600' }}>{t.ticket_number}</td>
                    <td>{t.title}</td>
                    <td><span className={`badge badge-${t.priority}`}>{t.priority}</span></td>
                    <td><span className={`badge badge-${t.status}`}>{t.status.replace('_', ' ')}</span></td>
                    <td>{new Date(t.created_at).toLocaleDateString()}</td>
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