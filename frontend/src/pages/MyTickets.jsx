import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

const STATUS_FILTERS = ['all', 'new', 'assigned', 'in_progress', 'resolved', 'closed'];

export default function MyTickets() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, ticketsRes] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(userRes.data);
        setTickets(ticketsRes.data);
      } catch (err) {
        if (err.response?.status === 401) navigate('/login');
        else toast?.error('Failed to load tickets');
      } finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const filtered = tickets.filter(t => {
    const matchFilter = filter === 'all' || t.status === filter;
    const matchSearch = !search || t.title.toLowerCase().includes(search.toLowerCase()) || t.ticket_number.toLowerCase().includes(search.toLowerCase());
    return matchFilter && matchSearch;
  });

  const counts = STATUS_FILTERS.reduce((acc, s) => {
    acc[s] = s === 'all' ? tickets.length : tickets.filter(t => t.status === s).length;
    return acc;
  }, {});

  if (loading) return <div className="app-shell"><Sidebar role="employee" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>My Tickets</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{tickets.length} total tickets</p>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <NotificationCenter userId={user?.id} />
            <a href="/tickets/new" className="btn btn-primary">➕ New Ticket</a>
          </div>
        </div>

        <div className="page-content">
          {/* Status tabs */}
          <div className="fade-in" style={{ display: 'flex', gap: '6px', marginBottom: '20px', overflowX: 'auto', paddingBottom: '4px' }}>
            {STATUS_FILTERS.map(s => (
              <button key={s} onClick={() => setFilter(s)} style={{
                padding: '7px 14px', borderRadius: '8px', border: 'none', cursor: 'pointer',
                fontSize: '12px', fontWeight: '600', whiteSpace: 'nowrap', transition: 'all 0.15s',
                background: filter === s ? '#1e3a5f' : 'white',
                color: filter === s ? 'white' : '#475569',
                boxShadow: filter === s ? '0 2px 8px rgba(30,58,95,0.3)' : 'none',
                border: filter === s ? 'none' : '1px solid #e2e8f0',
              }}>
                {s === 'all' ? 'All' : s.replace('_', ' ')}
                {counts[s] > 0 && <span style={{ marginLeft: '6px', background: filter === s ? 'rgba(255,255,255,0.25)' : '#f1f5f9', padding: '1px 6px', borderRadius: '999px', fontSize: '10px' }}>{counts[s]}</span>}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="search-wrapper fade-in stagger-1" style={{ marginBottom: '16px' }}>
            <span className="search-icon">🔍</span>
            <input className="input-field" placeholder="Search by ticket number or title..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          {/* Table */}
          <div className="card fade-in stagger-2" style={{ overflow: 'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: '48px', textAlign: 'center' }}>
                <p style={{ fontSize: '32px', marginBottom: '12px' }}>📭</p>
                <p style={{ color: '#64748b', marginBottom: '16px' }}>No tickets found</p>
                <a href="/tickets/new" className="btn btn-primary">Submit a ticket</a>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Assigned To</th><th>Created</th></tr>
                  </thead>
                  <tbody>
                    {filtered.map(t => (
                      <tr key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>
                        <td>
                          <p style={{ fontWeight: '600', color: '#1e3a5f', fontSize: '13px' }}>{t.ticket_number}</p>
                          <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '220px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</p>
                        </td>
                        <td><span style={{ textTransform: 'capitalize', fontSize: '12px' }}>{t.category}</span></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={'priority-dot ' + t.priority} />
                            <span className={'badge badge-' + t.priority}>{t.priority}</span>
                          </div>
                        </td>
                        <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                        <td style={{ fontSize: '12px', color: '#475569' }}>{t.assigned_to_name || <span style={{ color: '#94a3b8' }}>Unassigned</span>}</td>
                        <td style={{ fontSize: '12px', color: '#94a3b8' }}>{new Date(t.created_at).toLocaleDateString()}</td>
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