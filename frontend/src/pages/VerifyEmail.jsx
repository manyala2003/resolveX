import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../api/axios';

export default function VerifyEmail() {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(120);
  const [expired, setExpired] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || '';

  useEffect(() => {
    if (!email) navigate('/register');
  }, []);

  useEffect(() => {
    if (countdown > 0 && !expired) {
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    } else if (countdown === 0) setExpired(true);
  }, [countdown, expired]);

  const formatTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  const handleCodeChange = (i, v) => {
    if (!/^\d*$/.test(v)) return;
    const nc = [...code]; nc[i] = v.slice(-1); setCode(nc);
    if (v && i < 5) document.getElementById('rc-' + (i + 1))?.focus();
  };

  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !code[i] && i > 0) document.getElementById('rc-' + (i - 1))?.focus();
  };

  const handlePaste = (e) => {
    const p = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (p.length === 6) setCode(p.split(''));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const full = code.join('');
    if (full.length !== 6) { setError('Enter the full 6-digit code.'); return; }
    if (expired) { setError('Code expired. Request a new one.'); return; }
    setError(''); setLoading(true);
    try {
      await api.post('/auth/verify-email/', { email, code: full });
      setSuccess('Email verified! Redirecting to login...');
      setTimeout(() => { window.location.href = '/login'; }, 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid code.');
    } finally { setLoading(false); }
  };

  const resend = async () => {
    try {
      await api.post('/auth/resend-code/', { email });
      setCountdown(120); setExpired(false); setCode(['', '', '', '', '', '']);
      setSuccess('New code sent.'); setTimeout(() => setSuccess(''), 3000);
    } catch { setError('Failed to resend.'); }
  };

  const timerColor = countdown > 60 ? '#16a34a' : countdown > 30 ? '#d97706' : '#dc2626';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', padding: '20px' }}>
      <style>{`.rc { width: 46px; height: 54px; border-radius: 10px; border: 2px solid #e2e8f0; background: white; font-size: 22px; font-weight: 700; text-align: center; outline: none; } .rc:focus { border-color: #1e3a5f; } .rc.filled { border-color: #1e3a5f; background: #eff6ff; }`}</style>
      <div style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: '700', color: '#1e3a5f' }}>Check your email</h1>
          <p style={{ fontSize: '13px', color: '#64748b' }}>We sent a 6-digit code to <strong>{email}</strong></p>
        </div>
        <div className="card">
          <div style={{ textAlign: 'center', marginBottom: '20px', padding: '12px', borderRadius: '10px', background: expired ? '#fee2e2' : '#f8fafc', border: '1px solid #e2e8f0' }}>
            {expired ? <p style={{ fontSize: '13px', color: '#b91c1c', fontWeight: '600' }}>⏰ Code expired</p> : (
              <div>
                <p style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Expires in</p>
                <p style={{ fontSize: '26px', fontWeight: '800', color: timerColor, fontFamily: 'monospace' }}>{formatTime(countdown)}</p>
              </div>
            )}
          </div>
          {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}
          {success && <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#15803d', marginBottom: '14px' }}>✅ {success}</div>}
          <form onSubmit={handleSubmit}>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '20px' }} onPaste={handlePaste}>
              {code.map((d, i) => (
                <input key={i} id={'rc-' + i} className={'rc' + (d ? ' filled' : '')} type="text" inputMode="numeric" maxLength={1} value={d}
                  onChange={e => handleCodeChange(i, e.target.value)} onKeyDown={e => handleKeyDown(i, e)} disabled={expired} />
              ))}
            </div>
            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={loading || code.join('').length !== 6 || expired}>
              {loading ? 'Verifying...' : 'Verify Email →'}
            </button>
          </form>
          <div style={{ textAlign: 'center', marginTop: '16px' }}>
            <button onClick={resend} disabled={!expired && countdown > 0} style={{ fontSize: '13px', color: (!expired && countdown > 0) ? '#94a3b8' : '#1e3a5f', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '600' }}>
              {(!expired && countdown > 0) ? 'Resend when expired' : 'Resend code'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}