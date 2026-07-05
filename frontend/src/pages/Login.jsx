import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import api from '../api/axios';

const ROLES = [
  { key: 'employee', label: 'Employee', icon: '👤', desc: 'Submit and track ICT tickets' },
  { key: 'technician', label: 'Technician', icon: '🔧', desc: 'Manage and resolve tickets' },
  { key: 'admin', label: 'Admin', icon: '⚙️', desc: 'Oversee platform and analytics' },
];

export default function Login() {
  const [role, setRole] = useState('employee');
  const [form, setForm] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/login/', { ...form, role });
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      const r = res.data.role;
      toast?.success(`Welcome back!`);
      if (r === 'technician') navigate('/technician');
      else if (r === 'admin') navigate('/admin-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      toast?.error(err.response?.data?.detail || 'Invalid credentials or wrong role selected.');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', background: 'linear-gradient(135deg, #0f2137 0%, #1e3a5f 60%, #1e4080 100%)' }}>
      {/* Left panel */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '60px', color: 'white' }}>
        <div style={{ maxWidth: '480px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '48px' }}>
            <div style={{ width: '44px', height: '44px', background: 'linear-gradient(135deg, #0ea5e9, #2563eb)', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', fontWeight: '800', boxShadow: '0 8px 20px rgba(14,165,233,0.4)' }}>R</div>
            <div>
              <p style={{ fontSize: '20px', fontWeight: '800', letterSpacing: '-0.5px' }}>ResolveX</p>
              <p style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>ICT Helpdesk Platform</p>
            </div>
          </div>
          <h1 style={{ fontSize: '36px', fontWeight: '800', lineHeight: '1.2', marginBottom: '16px', letterSpacing: '-1px' }}>
            Streamline your<br />ICT support
          </h1>
          <p style={{ fontSize: '16px', color: 'rgba(255,255,255,0.6)', lineHeight: '1.6', marginBottom: '40px' }}>
            A centralized helpdesk for submitting, tracking, and resolving ICT issues across your organization.
          </p>
          {[
            { icon: '⚡', text: 'Real-time ticket tracking' },
            { icon: '🤖', text: 'AI-powered issue detection' },
            { icon: '📊', text: 'Advanced analytics & reporting' },
            { icon: '📚', text: 'Self-service knowledge base' },
          ].map((f, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
              <span style={{ fontSize: '16px' }}>{f.icon}</span>
              <span style={{ fontSize: '14px', color: 'rgba(255,255,255,0.7)' }}>{f.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div style={{ width: '460px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
        <div style={{ width: '100%', maxWidth: '380px' }}>
          <h2 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '6px', color: '#0f172a' }}>Sign in</h2>
          <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '24px' }}>Select your role and enter your credentials</p>

          {/* Role selector */}
          <div style={{ display: 'flex', gap: '8px', marginBottom: '20px' }}>
            {ROLES.map(r => (
              <button key={r.key} onClick={() => setRole(r.key)} type="button" style={{
                flex: 1, padding: '10px 6px', borderRadius: '10px', cursor: 'pointer',
                border: role === r.key ? '2px solid #1e3a5f' : '1.5px solid #e2e8f0',
                background: role === r.key ? '#eff6ff' : 'white',
                textAlign: 'center', transition: 'all 0.15s',
              }}>
                <div style={{ fontSize: '18px', marginBottom: '2px' }}>{r.icon}</div>
                <div style={{ fontSize: '11px', fontWeight: '600', color: role === r.key ? '#1e3a5f' : '#64748b' }}>{r.label}</div>
              </button>
            ))}
          </div>

          <div style={{ background: 'white', borderRadius: '14px', padding: '24px', boxShadow: '0 4px 20px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0' }}>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input className="input-field" placeholder="Enter your username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <input className="input-field" type="password" placeholder="Enter your password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: '11px' }}>
                {loading ? <><Spinner size={14} color="white" /> Signing in...</> : `Sign in as ${ROLES.find(r => r.key === role)?.label} →`}
              </button>
            </form>
            <p style={{ textAlign: 'center', fontSize: '13px', color: '#64748b', marginTop: '16px' }}>
              Don't have an account? <a href="/register" style={{ color: '#1e3a5f', fontWeight: '600', textDecoration: 'none' }}>Register here</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}