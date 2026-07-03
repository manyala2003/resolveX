import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function EmployeeDashboard() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, ticketsRes] = await Promise.all([
          api.get('/auth/me/'),
          api.get('/tickets/mine/'),
        ]);
        setUser(userRes.data);
        setTickets(ticketsRes.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
      } finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  const open = tickets.filter(t => !['resolved', 'closed'].includes(t.status));
  const resolved = tickets.filter(t => ['resolved', 'closed'].includes(t.status));

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: '700' }}>Welcome, {user?.first_name}</h1>
            <p style={{ fontSize: '13px', color: '#64748b' }}>Track your ICT support requests</p>
          </div>
          <a href="/tickets/new" className="btn-primary" style={{ textDecoration: 'none' }}>+ New Ticket</a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
          {[
            { label: 'Total Submitted', value: tickets.length, color: '#1e3a5f' },
            { label: 'Open Tickets', value: open.length, color: '#d97706' },
            { label: 'Resolved', value: resolved.length, color: '#16a34a' },
          ].map((s, i) => (
            <div key={i} className="card">
              <p style={{ fontSize: '28px', fontWeight: '700', color: s.color }}>{s.value}</p>
              <p style={{ fontSize: '13px', color: '#64748b' }}>{s.label}</p>
            </div>
          ))}
        </div>

        <div className="card">
          <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '14px' }}>Recent Tickets</h3>
          {tickets.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', padding: '20px 0' }}>No tickets yet.</p>
          ) : (
            <table>
              <thead>
                <tr><th>Ticket #</th><th>Title</th><th>Priority</th><th>Status</th><th>Created</th></tr>
              </thead>
              <tbody>
                {tickets.slice(0, 10).map(t => (
                  <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>
                    <td>{t.ticket_number}</td>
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