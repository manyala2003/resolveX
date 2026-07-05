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

  const fetchData = async () => {
    try {
      const [userRes, usersRes, deptRes] = await Promise.all([api.get('/auth/me/'), api.get('/auth/users/'), api.get('/departments/')]);
      setUser(userRes.data);
      setUsers(usersRes.data);
      setDepartments(deptRes.data);
    } catch (err) { if (err.response?.status === 401) navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const updateUser = async (id, data) => {
    try {
      await api.patch(`/auth/users/${id}/`, data);
      toast?.success('User updated!');
      fetchData();
    } catch (err) { toast?.error('Failed to update user.'); }
  };

  const filtered = users.filter(u => {
    const matchSearch = !search || u.username.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()) || (u.first_name + ' ' + u.last_name).toLowerCase().includes(search.toLowerCase());
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const counts = { total: users.length, active: users.filter(u => u.is_active).length, employees: users.filter(u => u.role === 'employee').length, technicians: users.filter(u => u.role === 'technician').length };

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>User Management</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{counts.total} total users</p>
          </div>
        </div>

        <div className="page-content">
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {[
              { label: 'Total Users', value: counts.total, color: '#1e3a5f' },
              { label: 'Active', value: counts.active, color: '#16a34a' },
              { label: 'Employees', value: counts.employees, color: '#2563eb' },
              { label: 'Technicians', value: counts.technicians, color: '#7c3aed' },
            ].map((s, i) => (
              <div key={i} className="kpi-card fade-in">
                <div className="accent-bar" style={{ background: s.color }} />
                <p style={{ fontSize: '28px', fontWeight: '800', color: s.color, marginBottom: '4px', marginTop: '8px' }}>{s.value}</p>
                <p style={{ fontSize: '12px', color: '#64748b' }}>{s.label}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="card fade-in" style={{ padding: '14px 16px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '10px' }}>
              <div className="search-wrapper" style={{ flex: 2 }}>
                <span className="search-icon">🔍</span>
                <input className="input-field" placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                {['all', 'employee', 'technician', 'admin'].map(r => (
                  <button key={r} onClick={() => setRoleFilter(r)} style={{
                    padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', border: roleFilter === r ? 'none' : '1px solid #e2e8f0',
                    fontSize: '12px', fontWeight: '600', background: roleFilter === r ? '#1e3a5f' : 'white', color: roleFilter === r ? 'white' : '#475569',
                  }}>
                    {r === 'all' ? 'All' : r.charAt(0).toUpperCase() + r.slice(1)}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="card fade-in stagger-1" style={{ overflow: 'hidden' }}>
            <div className="table-wrapper">
              <table>
                <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
                <tbody>
                  {filtered.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: 'linear-gradient(135deg, #1e3a5f, #0ea5e9)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '700', fontSize: '13px', flexShrink: 0 }}>
                            {(u.first_name?.[0] || u.username[0]).toUpperCase()}
                          </div>
                          <div>
                            <p style={{ fontWeight: '600', fontSize: '13px' }}>{u.first_name ? `${u.first_name} ${u.last_name}` : u.username}</p>
                            <p style={{ fontSize: '11px', color: '#94a3b8' }}>@{u.username}</p>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontSize: '12px', color: '#475569' }}>{u.email}</td>
                      <td>
                        <select value={u.role} onChange={e => updateUser(u.id, { role: e.target.value })} style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                          <option value="employee">Employee</option>
                          <option value="technician">Technician</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td>
                        <select value={u.department || ''} onChange={e => updateUser(u.id, { department: e.target.value || null })} style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                          <option value="">No dept</option>
                          {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                      </td>
                      <td><span className={u.is_active ? 'badge badge-resolved' : 'badge badge-closed'}>{u.is_active ? '● Active' : '○ Inactive'}</span></td>
                      <td style={{ fontSize: '12px', color: '#94a3b8' }}>{new Date(u.date_joined).toLocaleDateString()}</td>
                      <td>
                        {u.id !== user?.id && (
                          <button onClick={() => updateUser(u.id, { is_active: !u.is_active })} className="btn btn-sm" style={{ background: u.is_active ? '#fee2e2' : '#dcfce7', color: u.is_active ? '#b91c1c' : '#15803d', border: 'none' }}>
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
    </div>
  );
}