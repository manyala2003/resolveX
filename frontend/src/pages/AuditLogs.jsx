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
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    (async () => {
      try {
        const [u, l] = await Promise.all([api.get('/auth/me/'), api.get('/audit-logs/')]);
        setUser(u.data); setLogs(l.data);
      } catch (e) { navigate('/login'); } finally { setLoading(false); }
    })();
  }, []);

  const filtered = logs.filter(l => !search || l.action.toLowerCase().includes(search.toLowerCase()) || (l.username || '').toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Audit Logs</p>
            <p className="topbar-sub">{logs.length} entries</p>
          </div>
        </div>

        <div className="page">
          <div className="search-box" style={{ marginBottom: 14 }}>
            <input className="input-field" placeholder="Search logs…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
          </div>

          <div className="card overflow-x">
            <table className="tbl">
              <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l.id}>
                    <td style={{ fontSize: 12, color: 'var(--text-3)', whiteSpace: 'nowrap' }}>
                      {new Date(l.timestamp).toLocaleString('en-KE', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <p style={{ fontWeight: 600, fontSize: 13 }}>{l.user_name || 'System'}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-3)' }}>@{l.username}</p>
                    </td>
                    <td style={{ fontSize: 13 }}>{l.action}</td>
                    <td className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 220 }}>{l.details || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}