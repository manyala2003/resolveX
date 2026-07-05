import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader } from '../components/LoadingSpinner';
import api from '../api/axios';

export default function AuditLogs() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, logsRes] = await Promise.all([api.get('/auth/me/'), api.get('/audit-logs/')]);
        setUser(userRes.data);
        setLogs(logsRes.data);
      } catch (err) { if (err.response?.status === 401) navigate('/login'); }
      finally { setLoading(false); }
    };
    fetchData();
  }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const filtered = logs.filter(l => !search || l.action.toLowerCase().includes(search.toLowerCase()) || (l.username || '').toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Audit Logs</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{logs.length} log entries</p>
          </div>
        </div>

        <div className="page-content">
          <div className="search-wrapper fade-in" style={{ marginBottom: '16px' }}>
            <span className="search-icon">🔍</span>
            <input className="input-field" placeholder="Search logs..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>

          <div className="card fade-in stagger-1" style={{ overflow: 'hidden' }}>
            <div className="table-wrapper">
              <table>
                <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
                <tbody>
                  {filtered.map(l => (
                    <tr key={l.id}>
                      <td style={{ fontSize: '12px', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {new Date(l.timestamp).toLocaleString('en-KE', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td>
                        <p style={{ fontWeight: '600', fontSize: '13px' }}>{l.user_name || 'System'}</p>
                        <p style={{ fontSize: '11px', color: '#94a3b8' }}>@{l.username}</p>
                      </td>
                      <td style={{ fontSize: '13px' }}>{l.action}</td>
                      <td style={{ fontSize: '12px', color: '#64748b', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}