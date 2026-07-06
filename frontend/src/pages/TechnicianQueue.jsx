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
  const [priorityFilter, setPriorityFilter] = useState('all');
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, t] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/unassigned/')]);
      setUser(u.data); setTickets(t.data);
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const pickUp = async (id, num) => {
    setPicking(id);
    try {
      await api.patch(`/tickets/${id}/self-assign/`);
      setTickets(p => p.filter(t => t.id !== id));
      toast?.success(`Ticket ${num} assigned to you`);
    } catch (_) { toast?.error('Failed to assign ticket'); }
    finally { setPicking(null); }
  };

  const filtered = priorityFilter === 'all' ? tickets : tickets.filter(t => t.priority === priorityFilter);

  if (loading) return <div className="app-shell"><Sidebar role="technician" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Open Queue</p>
            <p className="topbar-sub">{tickets.length} unassigned tickets</p>
          </div>
          <button onClick={load} className="btn btn-ghost btn-sm">Refresh</button>
        </div>

        <div className="page">
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            {['all','critical','high','medium','low'].map(p => (
              <button key={p} onClick={() => setPriorityFilter(p)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-sm)', border: priorityFilter === p ? 'none' : '1px solid var(--border)',
                fontSize: 12, fontWeight: 600, cursor: 'pointer',
                background: priorityFilter === p ? 'var(--ink)' : '#fff',
                color: priorityFilter === p ? '#fff' : 'var(--text-2)',
              }}>{p === 'all' ? 'All priorities' : p.charAt(0).toUpperCase() + p.slice(1)}</button>
            ))}
          </div>

          <div className="card overflow-x">
            {filtered.length === 0 ? (
              <div style={{ padding: '48px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 22, marginBottom: 8 }}>✓</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)' }}>Queue is empty. Great work!</p>
              </div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Submitted by</th><th>Created</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id}>
                      <td>
                        <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12, cursor: 'pointer' }} onClick={() => navigate(`/tickets/${t.id}`)}>{t.ticket_number}</p>
                        <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 180 }}>{t.title}</p>
                      </td>
                      <td style={{ fontSize: 12, textTransform: 'capitalize', color: 'var(--text-2)' }}>{t.category}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className={'p-dot ' + t.priority} /><span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                      <td>
                        <button onClick={() => pickUp(t.id, t.ticket_number)} disabled={picking === t.id} className="btn btn-primary btn-sm">
                          {picking === t.id ? <Spinner size={12} color="#fff" /> : 'Assign to me'}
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
    </div>
  );
}