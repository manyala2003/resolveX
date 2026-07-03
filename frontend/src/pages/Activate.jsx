import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

export default function Activate() {
  const [step, setStep] = useState(1);
  const [staffNumber, setStaffNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const requestOtp = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res = await api.post('/auth/request-otp/', { staff_number: staffNumber });
      setSuccess(res.data.message);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to send code.');
    } finally { setLoading(false); }
  };

  const activate = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/activate/', { staff_number: staffNumber, otp_code: otpCode, username, password });
      setSuccess('Account activated! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.response?.data?.error || 'Activation failed.');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '420px' }}>
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: '#1e3a5f', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
            <span style={{ color: 'white', fontWeight: '800', fontSize: '22px' }}>R</span>
          </div>
          <h1 style={{ fontSize: '22px', fontWeight: '700', color: '#1e3a5f' }}>Activate Your Account</h1>
          <p style={{ fontSize: '13px', color: '#64748b' }}>
            {step === 1 ? 'Enter your staff number to get started' : 'Enter the code sent to your official email'}
          </p>
        </div>

        <div className="card">
          {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}
          {success && <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#15803d', marginBottom: '14px' }}>✅ {success}</div>}

          {step === 1 ? (
            <form onSubmit={requestOtp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Staff Number</label>
                <input className="input-field" placeholder="e.g. KPLC-2391" value={staffNumber} onChange={e => setStaffNumber(e.target.value)} required />
              </div>
              <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Sending...' : 'Send verification code →'}</button>
            </form>
          ) : (
            <form onSubmit={activate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>6-digit code</label>
                <input className="input-field" maxLength={6} placeholder="123456" value={otpCode} onChange={e => setOtpCode(e.target.value.replace(/\D/g, ''))} required />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Choose a username</label>
                <input className="input-field" value={username} onChange={e => setUsername(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Create password</label>
                <input className="input-field" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Confirm password</label>
                <input className="input-field" type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required />
              </div>
              <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Activating...' : 'Activate account →'}</button>
              <button type="button" onClick={() => setStep(1)} className="btn-secondary">← Back</button>
            </form>
          )}
          <p style={{ textAlign: 'center', fontSize: '13px', marginTop: '14px', color: '#64748b' }}>
            Already activated? <a href="/login" style={{ color: '#1e3a5f', fontWeight: '600' }}>Sign in</a>
          </p>
        </div>
      </div>
    </div>
  );
}