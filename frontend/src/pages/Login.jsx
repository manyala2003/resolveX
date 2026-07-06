import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import api from '../api/axios';

const ROLES = [
  { key: 'employee', label: 'Employee' },
  { key: 'technician', label: 'Technician' },
  { key: 'admin', label: 'Administrator' },
];

export default function Login() {
  const [role, setRole] = useState('employee');
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const submit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login/', { ...form, role });
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      const r = res.data.role;
      if (r === 'technician') navigate('/technician');
      else if (r === 'admin') navigate('/admin-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      toast?.error(err.response?.data?.detail || 'Invalid credentials or wrong role.');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: '#F8FAFC' }}>
      {/* Left — brand panel */}
      <div style={{ width: 420, background: 'var(--ink)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '40px 44px', flexShrink: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 56 }}>
            <div style={{ width: 34, height: 34, background: 'var(--blue)', borderRadius: 'var(--r-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: 14, fontFamily: 'monospace' }}>Rx</div>
            <div>
              <p style={{ fontWeight: 700, fontSize: 15, color: '#fff', letterSpacing: '-0.3px' }}>ResolveX</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>ICT Helpdesk Platform</p>
            </div>
          </div>

          <p style={{ fontSize: 28, fontWeight: 800, color: '#fff', letterSpacing: '-1px', lineHeight: 1.2, marginBottom: 16 }}>
            ICT support,<br />resolved fast.
          </p>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7 }}>
            Centralized ticket management for your organization. Submit, track, and resolve ICT issues — all in one place.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[
            ['⚡', 'Real-time ticket tracking'],
            ['🤖', 'AI-assisted issue detection'],
            ['📊', 'Analytics & reporting'],
            ['📚', 'Self-service knowledge base'],
          ].map(([icon, text]) => (
            <div key={text} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 14 }}>{icon}</span>
              <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)' }}>{text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right — form */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <div style={{ width: '100%', maxWidth: 360 }}>
          <p style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-1)', letterSpacing: '-0.5px', marginBottom: 4 }}>Sign in</p>
          <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 28 }}>Select your role and enter your credentials</p>

          {/* Role tabs */}
          <div style={{ display: 'flex', background: '#F1F5F9', borderRadius: 'var(--r-sm)', padding: 3, marginBottom: 20, gap: 2 }}>
            {ROLES.map(r => (
              <button key={r.key} onClick={() => setRole(r.key)} style={{
                flex: 1, padding: '7px 4px', borderRadius: 5, border: 'none',
                fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.12s',
                background: role === r.key ? '#fff' : 'transparent',
                color: role === r.key ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: role === r.key ? 'var(--shadow-xs)' : 'none',
              }}>
                {r.label}
              </button>
            ))}
          </div>

          <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: 24, boxShadow: 'var(--shadow-sm)' }}>
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="form-label">Username</label>
                <input className="input-field" placeholder="Enter username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required />
              </div>
              <div>
                <label className="form-label">Password</label>
                <input className="input-field" type="password" placeholder="Enter password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                {loading ? <><Spinner size={14} color="#fff" /> Signing in…</> : 'Sign in →'}
              </button>
            </form>
          </div>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-3)', marginTop: 20 }}>
            No account? <a href="/register" style={{ color: 'var(--blue)', fontWeight: 600, textDecoration: 'none' }}>Register here</a>
          </p>
        </div>
      </div>
    </div>
  );
}