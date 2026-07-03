import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

const ROLES = [
  { key: 'employee', label: 'Employee', icon: '👤' },
  { key: 'technician', label: 'Technician', icon: '🔧' },
  { key: 'admin', label: 'Admin', icon: '⚙️' },
];

export default function Login() {
  const [role, setRole] = useState('employee');
  const [form, setForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post('/auth/login/', { ...form, role });
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      const r = res.data.role;
      if (r === 'technician') navigate('/technician');
      else if (r === 'admin') navigate('/admin-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials.');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9' }}>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: '#1e3a5f', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
            <span style={{ color: 'white', fontWeight: '800', fontSize: '22px' }}>R</span>
          </div>
          <h1 style={{ fontSize: '24px', fontWeight: '700', color: '#1e3a5f' }}>ResolveX</h1>
          <p style={{ fontSize: '13px', color: '#64748b' }}>ICT Support Ticket Management</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          {ROLES.map(r => (
            <button key={r.key} onClick={() => setRole(r.key)} type="button" style={{
              flex: 1, padding: '10px', borderRadius: '10px', cursor: 'pointer',
              border: role === r.key ? '2px solid #1e3a5f' : '1px solid #e2e8f0',
              background: role === r.key ? '#eff6ff' : 'white', textAlign: 'center',
            }}>
              <div style={{ fontSize: '18px' }}>{r.icon}</div>
              <div style={{ fontSize: '11px', fontWeight: '600', color: role === r.key ? '#1e3a5f' : '#64748b' }}>{r.label}</div>
            </button>
          ))}
        </div>

        <div className="card">
          {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <input className="input-field" placeholder="Username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required />
            <input className="input-field" type="password" placeholder="Password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
            <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Signing in...' : 'Sign In →'}</button>
          </form>
          <p style={{ textAlign: 'center', fontSize: '13px', marginTop: '14px', color: '#64748b' }}>
           First time here? <a href="/register" style={{ color: '#1e3a5f', fontWeight: '600' }}>Activate your account</a>
          </p>
        </div>
      </div>
    </div>
  );
}