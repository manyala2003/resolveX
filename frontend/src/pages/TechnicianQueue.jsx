import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function TechnicianQueue() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(null);
  const [filter, setFilter] = useState('all');
  const navigate = useNavigate();
  const toast = useToast();

  const fetchData = async () => {
    try {
      const [userRes, ticketsRes] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/unassigned/')]);
      setUser(userRes.data);
      setTickets(ticketsRes.data);
    } catch (err) {
      if (err.response?.status === 401) navigate('/login');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const selfAssign = async (id, number) => {
    setPicking(id);
    try {
      await api.patch(`/tickets/${id}/self-assign/`);
      setTickets(tickets.filter(t => t.id !== id));
      toast?.success(`Ticket ${number} assigned to you!`);
    } catch (err) {
      toast?.error('Failed to assign ticket.');
    } finally { setPicking(null); }
  };

  const filtered = filter === 'all' ? tickets : tickets.filter(t => t.priority === filter);

  if (loading) return <div className="app-shell"><Sidebar role="technician" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Open Queue</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{tickets.length} unassigned tickets waiting</p>
          </div>
          <button onClick={fetchData} className="btn btn-secondary btn-sm">🔄 Refresh</button>
        </div>

        <div className="page-content">
          {/* Priority filter */}
          <div style={{ display: 'flex', gap: '6px', marginBottom: '16px' }}>
            {['all', 'critical', 'high', 'medium', 'low'].map(p => (
              <button key={p} onClick={() => setFilter(p)} style={{
                padding: '7px 14px', borderRadius: '8px', cursor: 'pointer',
                fontSize: '12px', fontWeight: '600',
                border: filter === p ? 'none' : '1px solid #e2e8f0',
                background: filter === p ? '#1e3a5f' : 'white',
                color: filter === p ? 'white' : '#475569',
              }}>
                {p === 'all' ? 'All priorities' : p.charAt(0).toUpperCase() + p.slice(1)}
              </button>
            ))}
          </div>

          <div className="card fade-in" style={{ overflow: 'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>🎉</p>
                <p style={{ color: '#64748b', fontSize: '14px' }}>No unassigned tickets. Great work!</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Submitted by</th><th>Created</th><th>Action</th></tr></thead>
                  <tbody>
                    {filtered.map(t => (
                      <tr key={t.id}>
                        <td>
                          <p style={{ fontWeight: '600', color: '#1e3a5f', cursor: 'pointer' }} onClick={() => navigate(`/tickets/${t.id}`)}>{t.ticket_number}</p>
                          <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</p>
                        </td>
                        <td style={{ textTransform: 'capitalize', fontSize: '12px' }}>{t.category}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={'priority-dot ' + t.priority} />
                            <span className={'badge badge-' + t.priority}>{t.priority}</span>
                          </div>
                        </td>
                        <td style={{ fontSize: '12px' }}>{t.created_by_name}</td>
                        <td style={{ fontSize: '12px', color: '#94a3b8' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                        <td>
                          <button onClick={() => selfAssign(t.id, t.ticket_number)} disabled={picking === t.id} className="btn btn-primary btn-sm">
                            {picking === t.id ? <Spinner size={12} color="white" /> : '📌 Pick up'}
                          </button>
                        </td>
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