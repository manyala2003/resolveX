import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function AdminUsers() {
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [userRes, usersRes, deptRes] = await Promise.all([
        api.get('/auth/me/'),
        api.get('/auth/users/'),
        api.get('/departments/'),
      ]);
      setUser(userRes.data);
      setUsers(usersRes.data);
      setDepartments(deptRes.data);
    } catch (err) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const updateUser = async (id, data) => {
    try {
      await api.patch(`/auth/users/${id}/`, data);
      fetchData();
    } catch (err) { console.error(err); }
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '20px' }}>User Management</h1>
        <div className="card">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u.id}>
                  <td>{u.first_name} {u.last_name}<br /><span style={{ fontSize: '11px', color: '#94a3b8' }}>@{u.username}</span></td>
                  <td>{u.email}</td>
                  <td>
                    <select value={u.role} onChange={e => updateUser(u.id, { role: e.target.value })} style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <option value="employee">Employee</option>
                      <option value="technician">Technician</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td>
                    <select value={u.department || ''} onChange={e => updateUser(u.id, { department: e.target.value || null })} style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                      <option value="">No dept</option>
                      {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                  </td>
                  <td><span className={u.is_active ? 'badge badge-resolved' : 'badge badge-closed'}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button onClick={() => updateUser(u.id, { is_active: !u.is_active })} style={{ fontSize: '12px', padding: '4px 10px', borderRadius: '6px', border: 'none', cursor: 'pointer', background: u.is_active ? '#fee2e2' : '#dcfce7', color: u.is_active ? '#b91c1c' : '#15803d' }}>
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}