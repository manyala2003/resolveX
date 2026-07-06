import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function AdminUsers() {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, us, d] = await Promise.all([api.get('/auth/me/'), api.get('/auth/users/'), api.get('/departments/')]);
      setUser(u.data); setUsers(us.data); setDepartments(d.data);
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const upd = async (id, data) => {
    try { await api.patch(`/auth/users/${id}/`, data); toast?.success('Updated'); load(); }
    catch (_) { toast?.error('Update failed'); }
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    const ms = !search || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.first_name + ' ' + u.last_name).toLowerCase().includes(q);
    return ms && (roleFilter === 'all' || u.role === roleFilter);
  });

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Users</p>
            <p className="topbar-sub">{users.length} total accounts</p>
          </div>
        </div>

        <div className="page">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
            {[
              { label: 'Total', val: users.length, color: 'var(--blue)' },
              { label: 'Active', val: users.filter(u => u.is_active).length, color: 'var(--green)' },
              { label: 'Employees', val: users.filter(u => u.role === 'employee').length, color: 'var(--blue)' },
              { label: 'Technicians', val: users.filter(u => u.role === 'technician').length, color: 'var(--purple)' },
            ].map((s, i) => (
              <div key={i} className="kpi" style={{ padding: '14px 16px' }}>
                <p className="kpi-label">{s.label}</p>
                <p className="kpi-value" style={{ color: s.color, fontSize: 26 }}>{s.val}</p>
              </div>
            ))}
          </div>

          <div className="card" style={{ padding: '12px 14px', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div className="search-box" style={{ flex: 2 }}>
                <input className="input-field" placeholder="Search users…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                {['all','employee','technician','admin'].map(r => (
                  <button key={r} onClick={() => setRoleFilter(r)} style={{
                    padding: '6px 12px', borderRadius: 'var(--r-sm)', border: roleFilter === r ? 'none' : '1px solid var(--border)',
                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    background: roleFilter === r ? 'var(--ink)' : '#fff',
                    color: roleFilter === r ? '#fff' : 'var(--text-2)',
                  }}>{r === 'all' ? 'All' : r.charAt(0).toUpperCase() + r.slice(1) + 's'}</button>
                ))}
              </div>
            </div>
          </div>

          <div className="card overflow-x">
            <table className="tbl">
              <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>
                          {(u.first_name?.[0] || u.username[0]).toUpperCase()}
                        </div>
                        <div>
                          <p style={{ fontWeight: 600, fontSize: 13 }}>{u.first_name ? `${u.first_name} ${u.last_name}` : u.username}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-3)' }}>@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{u.email}</td>
                    <td>
                      <select value={u.role} onChange={e => upd(u.id, { role: e.target.value })} style={{ fontSize: 12, padding: '4px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                        <option value="employee">Employee</option>
                        <option value="technician">Technician</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <select value={u.department || ''} onChange={e => upd(u.id, { department: e.target.value || null })} style={{ fontSize: 12, padding: '4px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                        <option value="">None</option>
                        {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    </td>
                    <td><span style={{ fontSize: 12, fontWeight: 600, color: u.is_active ? 'var(--green)' : 'var(--text-3)' }}>{u.is_active ? '● Active' : '○ Inactive'}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(u.date_joined).toLocaleDateString()}</td>
                    <td>
                      {u.id !== user?.id && (
                        <button onClick={() => upd(u.id, { is_active: !u.is_active })} className="btn btn-sm" style={{ background: u.is_active ? 'var(--red-bg)' : 'var(--green-bg)', color: u.is_active ? 'var(--red)' : 'var(--green)', border: 'none', fontWeight: 600 }}>
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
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