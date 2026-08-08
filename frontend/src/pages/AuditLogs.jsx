import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { DashboardSkeleton } from '../components/LoadingSpinner';
import api from '../api/axios';

export default function AuditLogs() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light'; document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, l] = await Promise.all([api.get('/auth/me/'), api.get('/audit-logs/')]);
        setUser(u.data); setLogs(l.data);
      } catch (_) { navigate('/login'); }
      finally { setLoading(false); }
    })();
  }, []);

  const filtered = logs.filter(l => !search || l.action.toLowerCase().includes(search.toLowerCase()) || (l.username || '').toLowerCase().includes(search.toLowerCase()));

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Audit Logs</p>
            <p className="topbar-sub">{logs.length} entries</p>
          </div>
        </div>

        <div className="page">
          <div className="search-wrap" style={{ marginBottom: 14, maxWidth: 320 }}>
            <span className="search-ico">⌕</span>
            <input className="input-field" placeholder="Search logs…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
          </div>

          <div className="card overflow-x">
            <table className="tbl">
              <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>
                {filtered.map(l => (
                  <tr key={l.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-3)', whiteSpace: 'nowrap' }}>
                      {new Date(l.timestamp).toLocaleString('en-KE', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <p style={{ fontWeight: 600, fontSize: 12.5 }}>{l.user_name || 'System'}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>@{l.username}</p>
                    </td>
                    <td style={{ fontSize: 13 }}>{l.action}</td>
                    <td className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 240 }}>{l.details || '—'}</td>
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