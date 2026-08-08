import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { DashboardSkeleton } from '../components/LoadingSpinner';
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
    } catch (_) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { const t = localStorage.getItem('theme') || 'light'; document.documentElement.setAttribute('data-theme', t); load(); }, []);

  const submit = async e => {
    e.preventDefault();
    try {
      await api.post('/departments/', form);
      toast?.success('Department added');
      setForm({ name: '', description: '' }); setShowForm(false); load();
    } catch (_) { toast?.error('Failed to add department'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Departments</p>
            <p className="topbar-sub">{depts.length} departments</p>
          </div>
          <button onClick={() => setShowForm(s => !s)} className="btn btn-amber">{showForm ? 'Cancel' : 'Add department'}</button>
        </div>

        <div className="page">
          {showForm && (
            <div className="card" style={{ padding: 20, marginBottom: 20, maxWidth: 480 }}>
              <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>New department</p>
              <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="form-group">
                  <label className="form-label">Name</label>
                  <input className="input-field" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea className="input-field" rows={3} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-amber" style={{ alignSelf: 'flex-start' }}>Add department</button>
              </form>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14 }}>
            {depts.map((d, i) => (
              <div key={d.id} className="ticket-stub" style={{ padding: '18px 20px' }}>
                <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-3)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>DEPT</p>
                <p style={{ fontWeight: 700, fontSize: 15, marginBottom: 4, letterSpacing: '-0.2px' }}>{d.name}</p>
                <p style={{ fontSize: 12.5, color: 'var(--text-3)', marginBottom: 12, lineHeight: 1.5 }}>{d.description || 'No description'}</p>
                <p style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 500 }}>{d.member_count ?? 0} members</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}