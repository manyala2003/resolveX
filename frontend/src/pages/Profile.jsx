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