import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function TechnicianQueue() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(null);
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [userRes, ticketsRes] = await Promise.all([
        api.get('/auth/me/'),
        api.get('/tickets/unassigned/'),
      ]);
      setUser(userRes.data);
      setTickets(ticketsRes.data);
    } catch (err) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const selfAssign = async (id) => {
    setPicking(id);
    try {
      await api.patch(`/tickets/${id}/self-assign/`);
      setTickets(tickets.filter(t => t.id !== id));
    } catch (err) { console.error(err); }
    finally { setPicking(null); }
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '20px' }}>
          Open Ticket Queue
          <span style={{ fontSize: '14px', fontWeight: '400', color: '#64748b', marginLeft: '10px' }}>
            {tickets.length} unassigned
          </span>
        </h1>
        <div className="card">
          {tickets.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '13px', textAlign: 'center', padding: '32px 0' }}>
              🎉 No unassigned tickets right now.
            </p>
          ) : (
            <table>
              <thead>
                <tr><th>Ticket #</th><th>Title</th><th>Category</th><th>Priority</th><th>Submitted by</th><th>Created</th><th></th></tr>
              </thead>
              <tbody>
                {tickets.map(t => (
                  <tr key={t.id}>
                    <td onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer', color: '#1e3a5f', fontWeight: '600' }}>{t.ticket_number}</td>
                    <td onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>{t.title}</td>
                    <td style={{ textTransform: 'capitalize' }}>{t.category}</td>
                    <td><span className={`badge badge-${t.priority}`}>{t.priority}</span></td>
                    <td>{t.created_by_name}</td>
                    <td>{new Date(t.created_at).toLocaleDateString()}</td>
                    <td>
                      <button onClick={() => selfAssign(t.id)} disabled={picking === t.id} className="btn-primary" style={{ padding: '6px 14px', fontSize: '12px' }}>
                        {picking === t.id ? '...' : 'Pick up'}
                      </button>
                    </td>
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