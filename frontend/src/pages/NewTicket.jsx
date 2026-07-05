import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import api from '../api/axios';

export default function NewTicket() {
  const [user, setUser] = useState(null);
  const [forSelf, setForSelf] = useState(true);
  const [form, setForm] = useState({ title: '', description: '', category: 'software', priority: 'medium', reported_for_name: '', reported_for_location: '' });
  const [submitting, setSubmitting] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const aiTimer = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    api.get('/auth/me/').then(r => setUser(r.data)).catch(() => navigate('/login'));
  }, []);

  const getAISuggestion = async () => {
    if (!form.title || form.title.length < 5) return;
    setAiLoading(true);
    try {
      const res = await api.post('/ai/assist/', { title: form.title, description: form.description });
      setAiSuggestion(res.data);
    } catch (e) {} finally { setAiLoading(false); }
  };

  useEffect(() => {
    clearTimeout(aiTimer.current);
    if (form.title.length > 8) {
      aiTimer.current = setTimeout(getAISuggestion, 1000);
    } else { setAiSuggestion(null); }
    return () => clearTimeout(aiTimer.current);
  }, [form.title, form.description]);

  const applyAISuggestion = () => {
    if (!aiSuggestion) return;
    setForm(f => ({ ...f, category: aiSuggestion.category, priority: aiSuggestion.priority }));
    toast?.success('AI suggestions applied!');
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast?.error('Please enter a title.'); return; }
    if (!form.description.trim()) { toast?.error('Please describe the issue.'); return; }
    setSubmitting(true);
    try {
      const payload = { ...form, reported_for_self: forSelf, reported_for_name: forSelf ? '' : form.reported_for_name, reported_for_location: forSelf ? '' : form.reported_for_location };
      const res = await api.post('/tickets/', payload);
      toast?.success(`Ticket ${res.data.ticket_number} submitted successfully!`);
      setTimeout(() => navigate(`/tickets/${res.data.id}`), 1000);
    } catch (err) {
      toast?.error('Failed to submit ticket. Please try again.');
    } finally { setSubmitting(false); }
  };

  const update = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Submit New Ticket</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Describe your ICT issue below</p>
          </div>
          <a href="/knowledge" className="btn btn-secondary btn-sm">💡 Check Knowledge Base First</a>
        </div>

        <div className="page-content">
          <div style={{ maxWidth: '700px' }}>
            {/* Who is this for */}
            <div className="card fade-in" style={{ padding: '20px', marginBottom: '20px' }}>
              <p className="form-label" style={{ marginBottom: '10px', fontSize: '13px' }}>WHO IS THIS TICKET FOR?</p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {[
                  { val: true, icon: '🙋', label: 'For me', desc: 'I am experiencing this issue' },
                  { val: false, icon: '👥', label: 'For a colleague', desc: 'Reporting on someone\'s behalf' },
                ].map(opt => (
                  <button key={String(opt.val)} type="button" onClick={() => setForSelf(opt.val)} style={{
                    padding: '14px', border: forSelf === opt.val ? '2px solid #1e3a5f' : '1.5px solid var(--border)',
                    borderRadius: '12px', background: forSelf === opt.val ? '#eff6ff' : 'white',
                    cursor: 'pointer', textAlign: 'left', transition: 'all 0.15s',
                  }}>
                    <span style={{ fontSize: '20px', display: 'block', marginBottom: '4px' }}>{opt.icon}</span>
                    <p style={{ fontWeight: '600', fontSize: '13px', color: forSelf === opt.val ? '#1e3a5f' : '#475569' }}>{opt.label}</p>
                    <p style={{ fontSize: '11px', color: '#94a3b8' }}>{opt.desc}</p>
                  </button>
                ))}
              </div>
              {!forSelf && (
                <div style={{ marginTop: '14px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="form-group">
                    <label className="form-label">Colleague's full name</label>
                    <input className="input-field" placeholder="John Doe" value={form.reported_for_name} onChange={update('reported_for_name')} required={!forSelf} />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Location / Office</label>
                    <input className="input-field" placeholder="e.g. Floor 3, Desk 12" value={form.reported_for_location} onChange={update('reported_for_location')} />
                  </div>
                </div>
              )}
            </div>

            {/* Ticket form */}
            <div className="card fade-in stagger-1" style={{ padding: '24px' }}>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div className="form-group">
                  <label className="form-label">Issue Title *</label>
                  <input className="input-field" placeholder="Brief description of the issue..." value={form.title} onChange={update('title')} required />
                  {aiLoading && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px' }}>
                      <Spinner size={12} color="#7c3aed" />
                      <span style={{ fontSize: '11px', color: '#7c3aed' }}>AI is analyzing your issue...</span>
                    </div>
                  )}
                </div>

                {/* AI Suggestion panel */}
                {aiSuggestion && !aiLoading && (
                  <div className="fade-in" style={{ background: 'linear-gradient(135deg, #faf5ff, #eff6ff)', border: '1px solid #ddd6fe', borderRadius: '12px', padding: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                      <div>
                        <p style={{ fontWeight: '700', fontSize: '13px', color: '#7c3aed', marginBottom: '2px' }}>🤖 AI Assistant Suggestions</p>
                        <p style={{ fontSize: '11px', color: '#94a3b8' }}>Based on your issue description</p>
                      </div>
                      <button type="button" onClick={applyAISuggestion} className="btn btn-sm" style={{ background: '#7c3aed', color: 'white', fontSize: '11px' }}>Apply All</button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '12px' }}>
                      <div style={{ background: 'white', borderRadius: '8px', padding: '10px', border: '1px solid #ddd6fe' }}>
                        <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '600', marginBottom: '4px', textTransform: 'uppercase' }}>Detected Category</p>
                        <p style={{ fontWeight: '700', fontSize: '13px', textTransform: 'capitalize' }}>{aiSuggestion.category}</p>
                      </div>
                      <div style={{ background: 'white', borderRadius: '8px', padding: '10px', border: '1px solid #ddd6fe' }}>
                        <p style={{ fontSize: '10px', color: '#94a3b8', fontWeight: '600', marginBottom: '4px', textTransform: 'uppercase' }}>Suggested Priority</p>
                        <span className={'badge badge-' + aiSuggestion.priority}>{aiSuggestion.priority}</span>
                      </div>
                    </div>
                    <div style={{ background: 'white', borderRadius: '8px', padding: '12px', border: '1px solid #ddd6fe' }}>
                      <p style={{ fontSize: '11px', fontWeight: '700', color: '#475569', marginBottom: '8px', textTransform: 'uppercase' }}>💡 Suggested Troubleshooting Steps</p>
                      {aiSuggestion.troubleshooting_steps.map((step, i) => (
                        <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '6px', fontSize: '12px', color: '#334155' }}>
                          <span style={{ color: '#7c3aed', fontWeight: '700', flexShrink: 0 }}>{i + 1}.</span>
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                    <p style={{ fontSize: '11px', color: '#94a3b8', marginTop: '10px' }}>
                      Tried these steps? <a href="/knowledge" style={{ color: '#7c3aed', fontWeight: '600' }}>Check Knowledge Base</a> or continue to submit your ticket.
                    </p>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select className="input-field" value={form.category} onChange={update('category')}>
                      <option value="hardware">🖥️ Hardware Issues</option>
                      <option value="software">💻 Software Issues</option>
                      <option value="network">🌐 Network Problems</option>
                      <option value="email">📧 Email Problems</option>
                      <option value="access">🔐 System Access Issues</option>
                      <option value="printer">🖨️ Printer Issues</option>
                      <option value="cybersecurity">🛡️ Cybersecurity Issues</option>
                      <option value="other">📋 Other ICT Problems</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Priority</label>
                    <select className="input-field" value={form.priority} onChange={update('priority')}>
                      <option value="low">🟢 Low — minor, no impact</option>
                      <option value="medium">🟡 Medium — has workarounds</option>
                      <option value="high">🟠 High — affects productivity</option>
                      <option value="critical">🔴 Critical — business-critical</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Detailed Description *</label>
                  <textarea className="input-field" rows={6} placeholder="Describe the issue in detail. Include any error messages, when it started, and what you've already tried..." value={form.description} onChange={update('description')} required style={{ resize: 'vertical' }} />
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="submit" className="btn btn-primary" disabled={submitting} style={{ flex: 1 }}>
                    {submitting ? <><Spinner size={14} color="white" /> Submitting...</> : '🎫 Submit Ticket'}
                  </button>
                  <button type="button" onClick={() => navigate(-1)} className="btn btn-secondary">Cancel</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}