import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function NewTicket() {
  const [user, setUser] = useState(null);
  const [forSelf, setForSelf] = useState(true);
  const [form, setForm] = useState({
    title: '', description: '', category: 'software', priority: 'medium',
    reported_for_name: '', reported_for_location: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/auth/me/').then(r => setUser(r.data)).catch(() => navigate('/login'));
  }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess(''); setSubmitting(true);
    try {
      const payload = {
        ...form,
        reported_for_self: forSelf,
        reported_for_name: forSelf ? '' : form.reported_for_name,
        reported_for_location: forSelf ? '' : form.reported_for_location,
      };
      const res = await api.post('/tickets/', payload);
      setSuccess(`Ticket ${res.data.ticket_number} submitted!`);
      setTimeout(() => navigate(`/tickets/${res.data.id}`), 1500);
    } catch (err) {
      setError('Failed to submit. Please check all fields.');
    } finally { setSubmitting(false); }
  };

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '20px' }}>Submit a New Ticket</h1>
        <div className="card" style={{ maxWidth: '600px' }}>
          {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}
          {success && <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#15803d', marginBottom: '14px' }}>✅ {success}</div>}

          {/* Who is this for */}
          <div style={{ marginBottom: '18px' }}>
            <p style={{ fontSize: '12px', fontWeight: '700', color: '#475569', marginBottom: '8px' }}>IS THIS ISSUE FOR YOU OR SOMEONE ELSE?</p>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" onClick={() => setForSelf(true)} style={{
                flex: 1, padding: '12px', borderRadius: '10px', cursor: 'pointer',
                border: forSelf ? '2px solid #1e3a5f' : '1px solid #e2e8f0',
                background: forSelf ? '#eff6ff' : 'white', textAlign: 'center',
              }}>
                <div style={{ fontSize: '22px', marginBottom: '4px' }}>🙋</div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: forSelf ? '#1e3a5f' : '#64748b' }}>For me</div>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>I cannot access my PC/system</div>
              </button>
              <button type="button" onClick={() => setForSelf(false)} style={{
                flex: 1, padding: '12px', borderRadius: '10px', cursor: 'pointer',
                border: !forSelf ? '2px solid #1e3a5f' : '1px solid #e2e8f0',
                background: !forSelf ? '#eff6ff' : 'white', textAlign: 'center',
              }}>
                <div style={{ fontSize: '22px', marginBottom: '4px' }}>👥</div>
                <div style={{ fontSize: '13px', fontWeight: '600', color: !forSelf ? '#1e3a5f' : '#64748b' }}>For someone else</div>
                <div style={{ fontSize: '11px', color: '#94a3b8' }}>I'm reporting on behalf of a colleague</div>
              </button>
            </div>
          </div>

          {!forSelf && (
            <div style={{ background: '#f8fafc', borderRadius: '10px', padding: '14px', marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <p style={{ fontSize: '12px', fontWeight: '700', color: '#475569' }}>COLLEAGUE DETAILS</p>
              <input className="input-field" placeholder="Colleague's full name" value={form.reported_for_name} onChange={update('reported_for_name')} required={!forSelf} />
              <input className="input-field" placeholder="Their location / office / desk" value={form.reported_for_location} onChange={update('reported_for_location')} />
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Issue Title</label>
              <input className="input-field" placeholder="e.g. Cannot access email" value={form.title} onChange={update('title')} required />
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Category</label>
              <select className="input-field" value={form.category} onChange={update('category')}>
                <option value="hardware">Hardware Issues</option>
                <option value="software">Software Issues</option>
                <option value="network">Network Problems</option>
                <option value="email">Email Problems</option>
                <option value="access">System Access Issues</option>
                <option value="printer">Printer Issues</option>
                <option value="cybersecurity">Cybersecurity Issues</option>
                <option value="other">Other ICT Problems</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Priority</label>
              <select className="input-field" value={form.priority} onChange={update('priority')}>
                <option value="low">Low — does not affect productivity</option>
                <option value="medium">Medium — has workarounds</option>
                <option value="high">High — affects productivity</option>
                <option value="critical">Critical — business-critical failure</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569', display: 'block', marginBottom: '6px' }}>Detailed Description</label>
              <textarea className="input-field" rows={5} placeholder="Describe the issue in detail..." value={form.description} onChange={update('description')} required style={{ resize: 'vertical' }} />
            </div>
            <button type="submit" className="btn-primary" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Ticket →'}</button>
          </form>
        </div>
      </div>
    </div>
  );
}