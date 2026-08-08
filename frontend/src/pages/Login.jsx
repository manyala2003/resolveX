import { useState, useEffect } from 'react';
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
  const [showPw, setShowPw] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [locked, setLocked] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricLoading, setBiometricLoading] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    if (window.PublicKeyCredential) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(a => setBiometricAvailable(a)).catch(() => {});
    }
  }, []);

  const submit = async e => {
    e.preventDefault();
    if (locked) { toast?.error('Account locked. Wait 15 minutes.'); return; }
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
      const msg = err.response?.data?.detail || 'Invalid credentials.';
      toast?.error(msg);
      const na = attempts + 1;
      setAttempts(na);
      if (msg.toLowerCase().includes('locked') || na >= 4) setLocked(true);
    } finally { setLoading(false); }
  };

  const biometricLogin = async () => {
    if (!form.username) { toast?.error('Enter your username first.'); return; }
    setBiometricLoading(true);
    try {
      const { data } = await api.post('/auth/biometric/challenge/', { username: form.username });
      const credential = await navigator.credentials.get({
        publicKey: {
          challenge: Uint8Array.from(data.challenge, c => c.charCodeAt(0)),
          timeout: 60000,
          userVerification: 'required',
          rpId: window.location.hostname,
        }
      });
      const verifyRes = await api.post('/auth/biometric/verify/', {
        user_id: data.user_id,
        credential: { id: credential.id, type: credential.type, rawId: Array.from(new Uint8Array(credential.rawId)) }
      });
      localStorage.setItem('access_token', verifyRes.data.access);
      localStorage.setItem('refresh_token', verifyRes.data.refresh);
      const r = verifyRes.data.role;
      if (r === 'technician') navigate('/technician');
      else if (r === 'admin') navigate('/admin-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      if (err.name === 'NotAllowedError') toast?.error('Biometric authentication cancelled.');
      else toast?.error('Biometric login failed. Use password instead.');
    } finally { setBiometricLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '420px 1fr', background: 'var(--surface)' }}>
      {/* Left — identity panel */}
      <div style={{ background: 'var(--black)', display: 'flex', flexDirection: 'column', padding: '48px 40px' }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 64 }}>
          <div style={{ width: 30, height: 30, background: 'var(--amber)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 500, color: 'var(--black)', letterSpacing: '-0.5px' }}>Rx</div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#fff', letterSpacing: '-0.2px' }}>ResolveX</p>
            <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', fontFamily: 'var(--font-mono)' }}>KPLC · ICT Helpdesk</p>
          </div>
        </div>

        {/* Headline */}
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 28, fontWeight: 700, color: '#fff', letterSpacing: '-0.8px', lineHeight: 1.2, marginBottom: 16 }}>ICT support<br />that moves fast.</p>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', lineHeight: 1.7, marginBottom: 40, maxWidth: 300 }}>
            Centralized ticket management for Kenya Power. Report, track, and resolve ICT issues across every KPLC location.
          </p>

          {/* Feature list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {[
              { label: 'AI-powered ticket routing', sub: 'Auto-classifies by category and priority' },
              { label: 'Real-time status updates', sub: 'WebSocket notifications on every change' },
              { label: 'SLA monitoring', sub: 'Automatic escalation on breach' },
              { label: 'Predictive analytics', sub: 'Forecast volume and detect incidents' },
            ].map((f, i) => (
              <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--amber)', flexShrink: 0, marginTop: 6 }} />
                <div>
                  <p style={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>{f.label}</p>
                  <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.28)' }}>{f.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', fontFamily: 'var(--font-mono)', marginTop: 48 }}>© 2026 Kenya Power & Lighting Company</p>
      </div>

      {/* Right — form */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48 }}>
        <div style={{ width: '100%', maxWidth: 360 }}>
          <p style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.4px', marginBottom: 4 }}>Sign in</p>
          <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 28 }}>Select your role to continue</p>

          {locked && (
            <div style={{ background: 'var(--red-bg)', border: '1px solid var(--red-border)', borderRadius: 'var(--r)', padding: '10px 14px', marginBottom: 16 }}>
              <p style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--red)', marginBottom: 2 }}>Account locked</p>
              <p style={{ fontSize: 12, color: 'var(--red)', opacity: 0.75 }}>Too many failed attempts. Try again in 15 minutes.</p>
            </div>
          )}

          {attempts > 0 && attempts < 4 && !locked && (
            <div style={{ background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 'var(--r)', padding: '8px 12px', marginBottom: 14 }}>
              <p style={{ fontSize: 12, color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}>{4 - attempts} attempt{4 - attempts !== 1 ? 's' : ''} remaining before lockout</p>
            </div>
          )}

          {/* Role selector */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6, marginBottom: 20, background: 'var(--surface)', padding: 3, borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
            {ROLES.map(r => (
              <button key={r.key} onClick={() => setRole(r.key)} style={{
                padding: '7px 6px', border: 'none', borderRadius: 5, cursor: 'pointer',
                fontSize: 12, fontWeight: 500, transition: 'all var(--t)', fontFamily: 'var(--font)',
                background: role === r.key ? 'var(--card)' : 'transparent',
                color: role === r.key ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: role === r.key ? 'var(--shadow-xs)' : 'none',
              }}>
                {r.label}
              </button>
            ))}
          </div>

          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '22px 20px', boxShadow: 'var(--shadow-sm)' }}>
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">Username</label>
                <input className="input-field" placeholder="Enter your username" value={form.username} onChange={e => setForm(p => ({ ...p, username: e.target.value }))} required disabled={locked} autoComplete="username" />
              </div>
              <div className="form-group">
                <label className="form-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <input className="input-field" type={showPw ? 'text' : 'password'} placeholder="Enter your password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} required disabled={locked} style={{ paddingRight: 36 }} autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPw(s => !s)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-3)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                    {showPw ? 'hide' : 'show'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <a href="/forgot-password" style={{ fontSize: 12, color: 'var(--amber)', textDecoration: 'none', fontWeight: 500 }}>Forgot password?</a>
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading || locked} style={{ width: '100%', justifyContent: 'center', padding: '9px' }}>
                {loading ? <Spinner size={13} color="var(--card)" /> : 'Sign in'}
              </button>
            </form>

            {biometricAvailable && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>or</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>
                <button onClick={biometricLogin} disabled={biometricLoading || !form.username} className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', gap: 8, opacity: !form.username ? 0.45 : 1 }}>
                  {biometricLoading ? <Spinner size={13} /> : <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>WIN</span>}
                  {biometricLoading ? 'Authenticating…' : 'Sign in with Windows Hello'}
                </button>
              </>
            )}
          </div>

          <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-3)', marginTop: 20 }}>
            No account?{' '}
            <a href="/register" style={{ color: 'var(--amber)', fontWeight: 500, textDecoration: 'none' }}>Register here</a>
          </p>
        </div>
      </div>
    </div>
  );
}