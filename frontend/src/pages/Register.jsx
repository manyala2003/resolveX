import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function Register() {
  const [form, setForm] = useState({
    username: '', email: '', password: '', first_name: '',
    last_name: '', role: 'employee', phone: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await api.post('/auth/register/', form);
      navigate('/verify-email', { state: { email: form.email } });
    } catch (err) {
      setError('Registration failed. Username or email may already exist.');
    } finally { setLoading(false); }
  };

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '440px' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#1e3a5f', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
            <span style={{ color: 'white', fontWeight: '800', fontSize: '20px' }}>R</span>
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: '700', color: '#1e3a5f' }}>Create ResolveX Account</h1>
        </div>
        <div className="card">
          {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <input className="input-field" placeholder="First name" value={form.first_name} onChange={update('first_name')} required />
              <input className="input-field" placeholder="Last name" value={form.last_name} onChange={update('last_name')} required />
            </div>
            <input className="input-field" placeholder="Username" value={form.username} onChange={update('username')} required />
            <input className="input-field" type="email" placeholder="Work email" value={form.email} onChange={update('email')} required />
            <input className="input-field" placeholder="Phone (optional)" value={form.phone} onChange={update('phone')} />
            <input className="input-field" type="password" placeholder="Password (min 6 chars)" value={form.password} onChange={update('password')} required />
            <select className="input-field" value={form.role} onChange={update('role')}>
              <option value="employee">Employee</option>
              <option value="technician">ICT Technician</option>
            </select>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Creating account...' : 'Create account →'}
            </button>
          </form>
          <p style={{ textAlign: 'center', fontSize: '13px', marginTop: '14px', color: '#64748b' }}>
            Already have an account? <a href="/login" style={{ color: '#1e3a5f', fontWeight: '600' }}>Sign in</a>
          </p>
        </div>
      </div>
    </div>
  );
}