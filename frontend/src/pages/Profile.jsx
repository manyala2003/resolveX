import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';
import { useTheme } from '../hooks/useTheme';

function ThemeToggleInline() {
  const { theme, toggle } = useTheme();
  return (
    <button onClick={toggle} style={{
      width: 48, height: 26, borderRadius: 13,
      background: theme === 'dark' ? 'var(--blue)' : 'var(--border)',
      border: 'none', cursor: 'pointer', position: 'relative', transition: 'background 0.2s',
    }}>
      <span style={{
        position: 'absolute', top: 3, left: theme === 'dark' ? 24 : 4,
        width: 20, height: 20, borderRadius: '50%', background: '#fff',
        transition: 'left 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11,
      }}>
        {theme === 'dark' ? '🌙' : '☀️'}
      </span>
    </button>
  );
}

function DigestButton({ email }) {
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const send = async () => {
    setLoading(true);
    try {
      await api.post('/auth/me/digest/');
      toast?.success(`Digest sent to ${email}`);
    } catch (_) { toast?.error('Failed to send digest'); }
    finally { setLoading(false); }
  };
  return (
    <button onClick={send} disabled={loading} className="btn btn-ghost btn-sm">
      {loading ? <Spinner size={12} /> : '📧 Send now'}
    </button>
  );
}

const COLOR_OPTIONS = [
  { label: 'Blue', value: '#1A56DB' },
  { label: 'Purple', value: '#7C3AED' },
  { label: 'Green', value: '#059669' },
  { label: 'Red', value: '#DC2626' },
  { label: 'Orange', value: '#EA580C' },
  { label: 'Pink', value: '#DB2777' },
  { label: 'Teal', value: '#0891B2' },
  { label: 'Indigo', value: '#4338CA' },
];

export default function Profile() {
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '' });
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('profile');
  const [pwForm, setPwForm] = useState({ current: '', new: '', confirm: '' });
  const [pwSaving, setPwSaving] = useState(false);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const res = await api.get('/auth/me/');
      setUser(res.data);
      setForm({ first_name: res.data.first_name || '', last_name: res.data.last_name || '', phone: res.data.phone || '' });
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const saveProfile = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) fd.append('profile_photo', photo);
      await api.patch('/auth/me/update/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast?.success('Profile updated!');
      setPhoto(null);
      load();
    } catch (_) { toast?.error('Failed to update profile.'); }
    finally { setSaving(false); }
  };

  const TABS = ['profile', 'security', 'activity'];

  if (loading) return <div className="app-shell"><Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Profile</p>
            <p className="topbar-sub">Manage your account</p>
          </div>
        </div>

        <div className="page" style={{ maxWidth: 700 }}>
          {/* Profile header card */}
          <div className="card" style={{ padding: 24, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 20 }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: `linear-gradient(135deg, var(--blue), var(--purple))`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 28, fontWeight: 800, color: '#fff', flexShrink: 0,
              overflow: 'hidden',
            }}>
              {user?.profile_photo
                ? <img src={'http://127.0.0.1:8000' + user.profile_photo} alt="Profile" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : (user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()
              }
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 18, fontWeight: 800, letterSpacing: '-0.4px', marginBottom: 4 }}>
                {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
              </p>
              <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 8 }}>{user?.email}</p>
              <div style={{ display: 'flex', gap: 6 }}>
                <span style={{ background: 'var(--blue-light)', color: 'var(--blue)', padding: '3px 10px', borderRadius: 4, fontSize: 11, fontWeight: 700, textTransform: 'capitalize' }}>{user?.role}</span>
                {user?.department_name && <span style={{ background: 'var(--surface)', color: 'var(--text-2)', padding: '3px 10px', borderRadius: 4, fontSize: 11, fontWeight: 600, border: '1px solid var(--border)' }}>{user.department_name}</span>}
                {user?.is_email_verified && <span style={{ background: '#D1FAE5', color: '#065F46', padding: '3px 10px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>✓ Verified</span>}
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 2, background: '#F1F5F9', borderRadius: 8, padding: 3, marginBottom: 20, width: 'fit-content' }}>
            {TABS.map(t => (
              <button key={t} onClick={() => setActiveTab(t)} style={{
                padding: '7px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 600, transition: 'all 0.12s',
                background: activeTab === t ? '#fff' : 'transparent',
                color: activeTab === t ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: activeTab === t ? 'var(--shadow-xs)' : 'none',
                textTransform: 'capitalize',
              }}>{t}</button>
            ))}
          </div>

          {/* Profile tab */}
          {activeTab === 'profile' && (
            <div className="card" style={{ padding: 24 }}>
              <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 18 }}>Personal information</p>
              <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="form-label">First name</label>
                    <input className="input-field" value={form.first_name} onChange={e => setForm(p => ({ ...p, first_name: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Last name</label>
                    <input className="input-field" value={form.last_name} onChange={e => setForm(p => ({ ...p, last_name: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="form-label">Phone</label>
                  <input className="input-field" placeholder="+254 700 000 000" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="form-label">Profile photo</label>
                  <input type="file" accept="image/*" onChange={e => setPhoto(e.target.files[0])} style={{ fontSize: 13 }} />
                  {photo && <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>Selected: {photo.name}</p>}
                </div>
                <div>
                  <label className="form-label">Email (read-only)</label>
                  <input className="input-field" value={user?.email || ''} disabled style={{ background: 'var(--surface)', color: 'var(--text-3)' }} />
                </div>
                <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? <Spinner size={13} color="#fff" /> : 'Save changes'}
                  </button>
                  <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost">Cancel</button>
                </div>
              </form>
            </div>
          )}

          {/* Security tab */}
          {activeTab === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="card" style={{ padding: 20 }}>
                <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Account security</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 16 }}>Manage your password and account access</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label className="form-label">Username</label>
                    <input className="input-field" value={user?.username || ''} disabled style={{ background: 'var(--surface)', color: 'var(--text-3)' }} />
                  </div>
                  <div>
                    <label className="form-label">Account role</label>
                    <input className="input-field" value={user?.role || ''} disabled style={{ background: 'var(--surface)', color: 'var(--text-3)', textTransform: 'capitalize' }} />
                  </div>
                  <div>
                    <label className="form-label">Member since</label>
                    <input className="input-field" value={user?.date_joined ? new Date(user.date_joined).toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: 'numeric' }) : ''} disabled style={{ background: 'var(--surface)', color: 'var(--text-3)' }} />
                  </div>
                </div>
              </div>
              <div className="card" style={{ padding: 20 }}>
                <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Change password</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>Use a strong password to keep your account safe</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>
                    <label className="form-label">New password</label>
                    <input type="password" className="input-field" placeholder="Min. 6 characters" value={pwForm.new} onChange={e => setPwForm(p => ({ ...p, new: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">Confirm password</label>
                    <input type="password" className="input-field" value={pwForm.confirm} onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))} />
                  </div>
                  <button className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={async () => {
                    if (pwForm.new !== pwForm.confirm) { toast?.error('Passwords do not match'); return; }
                    if (pwForm.new.length < 6) { toast?.error('Password too short'); return; }
                    setPwSaving(true);
                    try {
                      await api.post('/auth/reset-password/', { email: user.email, code: 'change', new_password: pwForm.new });
                      toast?.success('Password changed!');
                      setPwForm({ current: '', new: '', confirm: '' });
                    } catch (_) { toast?.error('Password change failed. Use forgot password from login page.'); }
                    finally { setPwSaving(false); }
                  }} disabled={pwSaving}>
                    {pwSaving ? <Spinner size={13} color="#fff" /> : 'Change password'}

                  </button>
                  <div className="card" style={{ padding: 20 }}>
  <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 4 }}>Preferences</p>
  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 16 }}>Appearance and notification settings</p>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
    {/* Dark mode */}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <p style={{ fontWeight: 600, fontSize: 13 }}>Dark mode</p>
        <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Switch between light and dark theme</p>
      </div>
      <ThemeToggleInline />
    </div>
    {/* Digest */}
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div>
        <p style={{ fontWeight: 600, fontSize: 13 }}>Email digest</p>
        <p style={{ fontSize: 12, color: 'var(--text-3)' }}>Receive a summary of your open tickets</p>
      </div>
      <DigestButton email={user?.email} />
    </div>
  </div>
</div>
                </div>
              </div>
            </div>
          )}

          {/* Activity tab */}
          {activeTab === 'activity' && (
            <ActivityTab userId={user?.id} />
          )}
        </div>
      </div>
    </div>
  );
}

function ActivityTab({ userId }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/tickets/mine/').then(r => { setTickets(r.data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const open = tickets.filter(t => !['resolved','closed'].includes(t.status)).length;
  const resolved = tickets.filter(t => ['resolved','closed'].includes(t.status)).length;
  const critical = tickets.filter(t => t.priority === 'critical').length;

  if (loading) return <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-3)' }}>Loading…</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12 }}>
        {[
          { label: 'Total tickets', val: tickets.length, color: 'var(--blue)' },
          { label: 'Open', val: open, color: 'var(--amber)' },
          { label: 'Resolved', val: resolved, color: 'var(--green)' },
        ].map((s, i) => (
          <div key={i} className="kpi" style={{ padding: 16 }}>
            <p className="kpi-label">{s.label}</p>
            <p className="kpi-value" style={{ color: s.color, fontSize: 26 }}>{s.val}</p>
          </div>
        ))}
      </div>

      <div className="card overflow-x">
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <p style={{ fontWeight: 700, fontSize: 13 }}>Recent activity</p>
        </div>
        {tickets.length === 0 ? (
          <div style={{ padding: '28px 16px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No tickets yet.</div>
        ) : (
          <table className="tbl">
            <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {tickets.slice(0, 8).map(t => (
                <tr key={t.id} onClick={() => window.location.href = `/tickets/${t.id}`} style={{ cursor: 'pointer' }}>
                  <td>
                    <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12 }}>{t.ticket_number}</p>
                    <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 200 }}>{t.title}</p>
                  </td>
                  <td><span className={'badge badge-' + t.priority}>{t.priority}</span></td>
                  <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                  <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}