import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { DashboardSkeleton, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function TechnicianQueue() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(null);
  const [pFilter, setPFilter] = useState('all');
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, tk] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/unassigned/')]);
      setUser(u.data); setTickets(tk.data);
    } catch (_) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { const t = localStorage.getItem('theme') || 'light'; document.documentElement.setAttribute('data-theme', t); load(); }, []);

  const pickUp = async (id, num) => {
    setPicking(id);
    try {
      await api.patch(`/tickets/${id}/self-assign/`);
      setTickets(p => p.filter(t => t.id !== id));
      toast?.success(`Ticket ${num} assigned to you`);
    } catch (_) { toast?.error('Failed to assign ticket'); }
    finally { setPicking(null); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="technician" user={null} onLogout={logout} /><div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div></div>;

  const filtered = pFilter === 'all' ? tickets : tickets.filter(t => t.priority === pFilter);

  return (
    <div className="app-shell">
      <Sidebar role="technician" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Open Queue</p>
            <p className="topbar-sub">{tickets.length} unassigned ticket{tickets.length !== 1 ? 's' : ''}</p>
          </div>
          <div className="topbar-right">
            <button onClick={load} className="btn btn-ghost btn-sm">Refresh</button>
          </div>
        </div>

        <div className="page">
          <div style={{ display: 'flex', gap: 4, marginBottom: 14, padding: 3, background: 'var(--surface)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)', width: 'fit-content' }}>
            {['all','critical','high','medium','low'].map(p => (
              <button key={p} onClick={() => setPFilter(p)} style={{
                padding: '5px 12px', borderRadius: 'var(--r-xs)', border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 500, fontFamily: 'var(--font)', transition: 'all var(--t)',
                background: pFilter === p ? 'var(--card)' : 'transparent',
                color: pFilter === p ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: pFilter === p ? 'var(--shadow-xs)' : 'none',
              }}>{p === 'all' ? 'All priorities' : p.charAt(0).toUpperCase() + p.slice(1)}</button>
            ))}
          </div>

          <div className="card overflow-x">
            {filtered.length === 0 ? (
              <div style={{ padding: '56px 20px', textAlign: 'center' }}>
                <p style={{ fontSize: 24, marginBottom: 10 }}>✓</p>
                <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Queue is clear</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No unassigned tickets right now.</p>
              </div>
            ) : (
              <table className="tbl">
                <thead><tr><th>Ticket</th><th>Title</th><th>Category</th><th>Priority</th><th>Submitted by</th><th>Created</th><th></th></tr></thead>
                <tbody>
                  {filtered.map(t => (
                    <tr key={t.id}>
                      <td><span className="ticket-num-link" onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>{t.ticket_number}</span></td>
                      <td><p className="truncate" style={{ maxWidth: 200, fontSize: 13 }}>{t.title}</p></td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)', textTransform: 'capitalize' }}>{t.category}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <span className={'p-dot ' + t.priority} />
                          <span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
                      <td style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                      <td>
                        <button onClick={() => pickUp(t.id, t.ticket_number)} disabled={picking === t.id} className="btn btn-amber btn-sm">
                          {picking === t.id ? <Spinner size={12} color="var(--black)" /> : 'Assign to me'}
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