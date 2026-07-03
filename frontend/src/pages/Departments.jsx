import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function Departments() {
  const [user, setUser] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [userRes, deptRes] = await Promise.all([api.get('/auth/me/'), api.get('/departments/')]);
      setUser(userRes.data);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/departments/', form);
      setForm({ name: '', description: '' });
      setShowForm(false);
      setSuccess('Department added!');
      setTimeout(() => setSuccess(''), 3000);
      fetchData();
    } catch (err) { console.error(err); }
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <h1 style={{ fontSize: '22px', fontWeight: '700' }}>Departments</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary">{showForm ? '✕ Cancel' : '+ Add Department'}</button>
        </div>

        {success && <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#15803d', marginBottom: '14px' }}>✅ {success}</div>}

        {showForm && (
          <div className="card" style={{ marginBottom: '20px', maxWidth: '400px' }}>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input className="input-field" placeholder="Department name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              <textarea className="input-field" rows={3} placeholder="Description (optional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              <button type="submit" className="btn-primary">Add Department →</button>
            </form>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
          {departments.map(d => (
            <div key={d.id} className="card">
              <p style={{ fontWeight: '700', fontSize: '15px', marginBottom: '4px' }}>🏢 {d.name}</p>
              <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '8px' }}>{d.description || 'No description'}</p>
              <p style={{ fontSize: '12px', fontWeight: '600', color: '#1e3a5f' }}>{d.member_count} members</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}