import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function Departments() {
  const [user, setUser] = useState(null);
  const [depts, setDepts] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', description: '' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, d] = await Promise.all([api.get('/auth/me/'), api.get('/departments/')]);
      setUser(u.data); setDepts(d.data);
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const submit = async e => {
    e.preventDefault();
    try {
      await api.post('/departments/', form);
      toast?.success('Department added'); setForm({ name: '', description: '' }); setShowForm(false); load();
    } catch (_) { toast?.error('Failed to add department'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Departments</p>
            <p className="topbar-sub">{depts.length} departments</p>
          </div>
          <button onClick={() => setShowForm(s => !s)} className="btn btn-primary">{showForm ? 'Cancel' : 'Add department'}</button>
        </div>

        <div className="page">
          {showForm && (
            <div className="card" style={{ padding: 20, marginBottom: 20, maxWidth: 480 }}>
              <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>New department</p>
              <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div><label className="form-label">Name</label><input className="input-field" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required /></div>
                <div><label className="form-label">Description</label><textarea className="input-field" rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} /></div>
                <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Add department</button>
              </form>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14 }}>
            {depts.map((d, i) => (
              <div key={d.id} className="card" style={{ padding: 18 }}>
                <div style={{ width: 38, height: 38, background: 'var(--blue-light)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, marginBottom: 12 }}>◫</div>
                <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>{d.name}</p>
                <p style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 12, lineHeight: 1.5 }}>{d.description || 'No description'}</p>
                <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--blue)' }}>{d.member_count} members</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}