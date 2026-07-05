import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function Departments() {
  const [user, setUser] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  const fetchData = async () => {
    try {
      const [userRes, deptRes] = await Promise.all([api.get('/auth/me/'), api.get('/departments/')]);
      setUser(userRes.data);
      setDepartments(deptRes.data);
    } catch (err) { if (err.response?.status === 401) navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/departments/', form);
      toast?.success('Department added!');
      setForm({ name: '', description: '' });
      setShowForm(false);
      fetchData();
    } catch (err) { toast?.error('Failed to add department.'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Departments</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{departments.length} departments</p>
          </div>
          <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">{showForm ? '✕ Cancel' : '+ Add Department'}</button>
        </div>

        <div className="page-content">
          {showForm && (
            <div className="card fade-in" style={{ padding: '24px', marginBottom: '24px', maxWidth: '480px' }}>
              <h3 style={{ fontWeight: '700', marginBottom: '16px' }}>New Department</h3>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">Name</label>
                  <input className="input-field" placeholder="Department name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="input-field" rows={3} placeholder="Optional description" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                </div>
                <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Add Department →</button>
              </form>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            {departments.map((d, i) => (
              <div key={d.id} className={'card fade-in'} style={{ padding: '20px', animationDelay: `${i * 0.05}s` }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', marginBottom: '12px' }}>🏢</div>
                <p style={{ fontWeight: '700', fontSize: '15px', marginBottom: '4px' }}>{d.name}</p>
                <p style={{ fontSize: '12px', color: '#64748b', marginBottom: '12px', lineHeight: '1.5' }}>{d.description || 'No description provided'}</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '12px', fontWeight: '600', color: '#1e3a5f' }}>👥 {d.member_count} members</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}