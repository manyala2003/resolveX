import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function AuditLogs() {
  const [user, setUser] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [userRes, logsRes] = await Promise.all([api.get('/auth/me/'), api.get('/audit-logs/')]);
        setUser(userRes.data);
        setLogs(logsRes.data);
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
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '20px' }}>Audit Logs</h1>
        <div className="card">
          <table>
            <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Details</th></tr></thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: '12px', color: '#64748b' }}>{new Date(l.timestamp).toLocaleString()}</td>
                  <td>{l.user_name || '—'}<br /><span style={{ fontSize: '11px', color: '#94a3b8' }}>@{l.username}</span></td>
                  <td>{l.action}</td>
                  <td style={{ fontSize: '12px', color: '#64748b' }}>{l.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}