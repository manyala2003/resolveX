import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import api from '../api/axios';

function SMSVerifyButton({ email, phone: initialPhone }) {
  const [phone, setPhone] = useState(initialPhone || '');
  const [loading, setLoading] = useState(false);
  const [showInput, setShowInput] = useState(!initialPhone);
  const [sent, setSent] = useState(false);
  const toast = useToast();

  const send = async () => {
    if (!phone.trim()) { toast?.error('Enter your phone number.'); return; }
    setLoading(true);
    try {
      const res = await api.post('/auth/send-sms-code/', { email, phone: phone.trim() });
      toast?.success(res.data.message);
      setSent(true);
      setShowInput(false);
    } catch (err) {
      toast?.error(err.response?.data?.error || 'SMS failed. Try email instead.');
    } finally { setLoading(false); }
  };

  if (sent) {
    return (
      <button onClick={() => setSent(false)} className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center', color: 'var(--green)' }}>
        ✓ SMS sent — send again?
      </button>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {showInput && (
        <input
          className="input-field"
          placeholder="+254 700 000 000"
          value={phone}
          onChange={e => setPhone(e.target.value)}
          style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}
        />
      )}
      <button
        onClick={showInput ? send : () => setShowInput(true)}
        disabled={loading}
        className="btn btn-ghost btn-sm"
        style={{ width: '100%', justifyContent: 'center' }}
      >
        {loading ? <Spinner size={12} /> : showInput ? 'Send SMS code' : 'Send via SMS instead'}
      </button>
    </div>
  );
}

export default function Register() {
  const [form, setForm] = useState({ username: '', email: '', first_name: '', last_name: '', password: '', confirm: '', phone: '' });
  const [loading, setLoading] = useState(false);
  const [passkeyLoading, setPasskeyLoading] = useState(false);
  const [passkeyAvailable, setPasskeyAvailable] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [step, setStep] = useState(1);
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    if (window.PublicKeyCredential) {
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
        .then(a => setPasskeyAvailable(a)).catch(() => {});
    }
  }, []);

  const up = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    if (form.password !== form.confirm) { toast?.error('Passwords do not match.'); return; }
    if (form.password.length < 8) { toast?.error('Password must be at least 8 characters.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/register/', {
        username: form.username,
        email: form.email,
        first_name: form.first_name,
        last_name: form.last_name,
        password: form.password,
        phone: form.phone,
      });
      toast?.success('Account created! Check your email for the verification code.');
      setStep(2);
    } catch (err) {
      const data = err.response?.data;
      if (data?.username) toast?.error('Username: ' + data.username[0]);
      else if (data?.email) toast?.error('Email: ' + data.email[0]);
      else if (data?.password) toast?.error('Password: ' + data.password[0]);
      else toast?.error('Registration failed. Please check your details.');
    } finally { setLoading(false); }
  };

  const verify = async e => {
    e.preventDefault();
    if (!code.trim()) { toast?.error('Enter the verification code.'); return; }
    setVerifying(true);
    try {
      await api.post('/auth/verify-email/', { email: form.email, code: code.trim() });
      toast?.success('Email verified! You can now sign in.');
      setTimeout(() => navigate('/login'), 1200);
    } catch (err) {
      toast?.error(err.response?.data?.error || 'Invalid code. Please try again.');
    } finally { setVerifying(false); }
  };

  const resendCode = async () => {
    try {
      await api.post('/auth/resend-code/', { email: form.email });
      toast?.info('New code sent to ' + form.email);
    } catch (_) { toast?.error('Failed to resend code.'); }
  };

  const registerPasskey = async () => {
    if (!form.username || !form.email) { toast?.error('Enter your username and email first.'); return; }
    if (form.password && form.password !== form.confirm) { toast?.error('Passwords do not match.'); return; }
    setPasskeyLoading(true);
    try {
      await api.post('/auth/register/', {
        username: form.username,
        email: form.email,
        first_name: form.first_name,
        last_name: form.last_name,
        password: form.password || crypto.randomUUID(),
        phone: form.phone,
      });

      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);

      await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: 'ResolveX — KPLC ICT Helpdesk', id: window.location.hostname },
          user: {
            id: new TextEncoder().encode(form.username),
            name: form.username,
            displayName: form.first_name ? `${form.first_name} ${form.last_name}` : form.username,
          },
          pubKeyCredParams: [
            { alg: -7, type: 'public-key' },
            { alg: -257, type: 'public-key' },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'required',
          },
          timeout: 60000,
        }
      });

      toast?.success('Passkey registered! Verify your email to activate your account.');
      setStep(2);
    } catch (err) {
      if (err.name === 'NotAllowedError') toast?.error('Passkey setup was cancelled.');
      else if (err.name === 'InvalidStateError') toast?.error('A passkey already exists on this device.');
      else if (err.response?.data?.username) toast?.error('Username: ' + err.response.data.username[0]);
      else if (err.response?.data?.email) toast?.error('Email: ' + err.response.data.email[0]);
      else toast?.error('Passkey setup failed. Try registering with a password instead.');
    } finally { setPasskeyLoading(false); }
  };

  // ── Step 2: Verification ──
  if (step === 2) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--surface)', padding: 24 }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div style={{ textAlign: 'center', marginBottom: 28 }}>
            <div style={{ width: 48, height: 48, background: 'var(--amber)', borderRadius: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-mono)', fontSize: 16, fontWeight: 500, color: 'var(--black)', marginBottom: 14 }}>Rx</div>
            <p style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.3px', marginBottom: 4 }}>Verify your account</p>
            <p style={{ fontSize: 13, color: 'var(--text-3)', lineHeight: 1.6 }}>
              A 6-digit code was sent to<br />
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 500 }}>{form.email}</span>
              {form.phone && <><br /><span style={{ fontSize: 12 }}>You can also request it via SMS.</span></>}
            </p>
          </div>

          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '22px 20px', boxShadow: 'var(--shadow-sm)' }}>
            <form onSubmit={verify} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">6-digit code</label>
                <input
                  className="input-field"
                  placeholder="000000"
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  maxLength={6}
                  style={{ fontFamily: 'var(--font-mono)', fontSize: 22, textAlign: 'center', letterSpacing: '0.25em' }}
                  autoFocus
                  required
                />
              </div>
              <button type="submit" className="btn btn-amber" disabled={verifying || code.length !== 6} style={{ width: '100%', justifyContent: 'center', padding: 10 }}>
                {verifying ? <><Spinner size={13} color="var(--black)" /> Verifying…</> : 'Verify account'}
              </button>
            </form>

            <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <p style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 10, textAlign: 'center' }}>Didn't receive the code?</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button onClick={resendCode} className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center' }}>
                  Resend via email
                </button>
                <SMSVerifyButton email={form.email} phone={form.phone} />
              </div>
            </div>
          </div>

          <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-3)', marginTop: 20 }}>
            <button onClick={() => setStep(1)} style={{ color: 'var(--amber)', fontWeight: 500, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font)', fontSize: 12.5 }}>
              ← Back to registration
            </button>
          </p>
        </div>
      </div>
    );
  }

  // ── Step 1: Registration form ──
  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: '420px 1fr', background: 'var(--surface)' }}>
      {/* Left panel */}
      <div style={{ background: 'var(--black)', display: 'flex', flexDirection: 'column', padding: '48px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 64 }}>
          <div style={{ width: 30, height: 30, background: 'var(--amber)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 500, color: 'var(--black)' }}>Rx</div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: '#fff', letterSpacing: '-0.2px' }}>ResolveX</p>
            <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', fontFamily: 'var(--font-mono)' }}>KPLC · ICT Helpdesk</p>
          </div>
        </div>

        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 26, fontWeight: 700, color: '#fff', letterSpacing: '-0.8px', lineHeight: 1.2, marginBottom: 14 }}>Create your<br />account.</p>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', lineHeight: 1.7, marginBottom: 40, maxWidth: 300 }}>
            Join Kenya Power's ICT helpdesk platform. Report issues, track progress, and get help — from anywhere.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {[
              { step: '01', label: 'Fill in your details', desc: 'Name, email, and a secure password' },
              { step: '02', label: 'Verify your account', desc: 'By email or SMS code' },
              { step: '03', label: 'Sign in', desc: 'Access your dashboard immediately' },
            ].map((s, i) => (
              <div key={i} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--amber)', fontWeight: 500, marginTop: 2, flexShrink: 0 }}>{s.step}</span>
                <div>
                  <p style={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,0.7)', marginBottom: 2 }}>{s.label}</p>
                  <p style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.28)' }}>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', fontFamily: 'var(--font-mono)', marginTop: 48 }}>© 2026 Kenya Power & Lighting Company</p>
      </div>

      {/* Right — form */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 48px', overflowY: 'auto' }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <p style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-1)', letterSpacing: '-0.4px', marginBottom: 4 }}>Create account</p>
          <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 24 }}>All fields marked * are required</p>

          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '22px 20px', boxShadow: 'var(--shadow-sm)' }}>
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label className="form-label">First name *</label>
                  <input className="input-field" placeholder="John" value={form.first_name} onChange={up('first_name')} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Last name *</label>
                  <input className="input-field" placeholder="Doe" value={form.last_name} onChange={up('last_name')} required />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Username *</label>
                <input className="input-field" placeholder="john.doe" value={form.username} onChange={up('username')} required autoComplete="username" style={{ fontFamily: 'var(--font-mono)' }} />
              </div>

              <div className="form-group">
                <label className="form-label">Work email *</label>
                <input className="input-field" type="email" placeholder="john.doe@kplc.co.ke" value={form.email} onChange={up('email')} required autoComplete="email" />
              </div>

              <div className="form-group">
                <label className="form-label">Phone number</label>
                <input className="input-field" placeholder="+254 700 000 000" value={form.phone} onChange={up('phone')} autoComplete="tel" style={{ fontFamily: 'var(--font-mono)' }} />
              </div>

              <div style={{ height: 1, background: 'var(--border)', margin: '2px 0' }} />

              <div className="form-group">
                <label className="form-label">Password *</label>
                <div style={{ position: 'relative' }}>
                  <input className="input-field" type={showPw ? 'text' : 'password'} placeholder="Min. 8 characters" value={form.password} onChange={up('password')} required autoComplete="new-password" style={{ paddingRight: 40 }} />
                  <button type="button" onClick={() => setShowPw(s => !s)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                    {showPw ? 'hide' : 'show'}
                  </button>
                </div>
                {form.password.length > 0 && (
                  <div style={{ marginTop: 6 }}>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {[1,2,3,4].map(i => {
                        const strength = form.password.length >= 12 ? 4 : form.password.length >= 10 ? 3 : form.password.length >= 8 ? 2 : 1;
                        return <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, transition: 'background 0.2s', background: i <= strength ? (strength <= 1 ? 'var(--red)' : strength <= 2 ? 'var(--amber)' : strength <= 3 ? '#0891B2' : 'var(--green)') : 'var(--border)' }} />;
                      })}
                    </div>
                    <p style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                      {form.password.length < 8 ? 'Too short' : form.password.length < 10 ? 'Acceptable' : form.password.length < 12 ? 'Good' : 'Strong'}
                    </p>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Confirm password *</label>
                <input className="input-field" type={showPw ? 'text' : 'password'} placeholder="Repeat password" value={form.confirm} onChange={up('confirm')} required autoComplete="new-password"
                  style={{ borderColor: form.confirm && form.confirm !== form.password ? 'var(--red)' : undefined }} />
                {form.confirm && form.confirm !== form.password && (
                  <p style={{ fontSize: 11, color: 'var(--red)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>Passwords do not match</p>
                )}
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: '100%', justifyContent: 'center', padding: 10, marginTop: 2 }}>
                {loading ? <><Spinner size={13} color="var(--card)" /> Creating account…</> : 'Create account'}
              </button>
            </form>

            {passkeyAvailable && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                  <span style={{ fontSize: 11, color: 'var(--text-3)' }}>or</span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                </div>
                <button onClick={registerPasskey} disabled={passkeyLoading} className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', gap: 8 }}>
                  {passkeyLoading ? <Spinner size={13} /> : <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>WIN</span>}
                  {passkeyLoading ? 'Setting up passkey…' : 'Register with Windows Hello'}
                </button>
                <p style={{ fontSize: 11, color: 'var(--text-3)', textAlign: 'center', marginTop: 8, lineHeight: 1.5 }}>
                  Skip the password — use your fingerprint or face to sign in
                </p>
              </>
            )}
          </div>

          <p style={{ textAlign: 'center', fontSize: 12.5, color: 'var(--text-3)', marginTop: 20 }}>
            Already have an account?{' '}
            <a href="/login" style={{ color: 'var(--amber)', fontWeight: 500, textDecoration: 'none' }}>Sign in</a>
          </p>
        </div>
      </div>
    </div>
  );
}