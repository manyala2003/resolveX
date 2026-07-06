import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import api from '../api/axios';

const CATEGORIES = [
  { val: 'hardware', label: 'Hardware' },
  { val: 'software', label: 'Software' },
  { val: 'network', label: 'Network' },
  { val: 'email', label: 'Email' },
  { val: 'access', label: 'System Access' },
  { val: 'printer', label: 'Printer' },
  { val: 'cybersecurity', label: 'Cybersecurity' },
  { val: 'other', label: 'Other' },
];

const PRIORITIES = [
  { val: 'low', label: 'Low', desc: 'Minor — no impact on work' },
  { val: 'medium', label: 'Medium', desc: 'Moderate — has workarounds' },
  { val: 'high', label: 'High', desc: 'Significant — affects productivity' },
  { val: 'critical', label: 'Critical', desc: 'Severe — business-critical failure' },
];

export default function NewTicket() {
  const [user, setUser] = useState(null);
  const [forSelf, setForSelf] = useState(true);
  const [form, setForm] = useState({ title: '', description: '', category: 'software', priority: 'medium', reported_for_name: '', reported_for_location: '' });
  const [submitting, setSubmitting] = useState(false);
  const [ai, setAi] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const timer = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => { api.get('/auth/me/').then(r => setUser(r.data)).catch(() => navigate('/login')); }, []);

  const up = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  useEffect(() => {
    clearTimeout(timer.current);
    if (form.title.length > 8) {
      timer.current = setTimeout(async () => {
        setAiLoading(true);
        try {
          const r = await api.post('/ai/assist/', { title: form.title, description: form.description });
          setAi(r.data);
        } catch (_) {} finally { setAiLoading(false); }
      }, 900);
    } else { setAi(null); }
    return () => clearTimeout(timer.current);
  }, [form.title, form.description]);

  const applyAi = () => {
    if (!ai) return;
    setForm(p => ({ ...p, category: ai.category, priority: ai.priority }));
    toast?.success('AI suggestions applied');
  };

  const submit = async e => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) { toast?.error('Title and description are required.'); return; }
    setSubmitting(true);
    try {
      const res = await api.post('/tickets/', { ...form, reported_for_self: forSelf, reported_for_name: forSelf ? '' : form.reported_for_name, reported_for_location: forSelf ? '' : form.reported_for_location });
      toast?.success(`Ticket ${res.data.ticket_number} submitted`);
      setTimeout(() => navigate(`/tickets/${res.data.id}`), 800);
    } catch (_) { toast?.error('Submission failed. Please try again.'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">New Ticket</p>
            <p className="topbar-sub">Describe your ICT issue</p>
          </div>
          <a href="/knowledge" className="btn btn-ghost btn-sm">Check knowledge base first</a>
        </div>

        <div className="page" style={{ maxWidth: 680 }}>
          {/* For whom */}
          <div className="card" style={{ padding: 16, marginBottom: 14 }}>
            <p className="form-label" style={{ marginBottom: 10 }}>Who is this ticket for?</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                { val: true, label: 'Myself', desc: 'I am experiencing this issue' },
                { val: false, label: 'A colleague', desc: 'Reporting on someone\'s behalf' },
              ].map(o => (
                <button key={String(o.val)} type="button" onClick={() => setForSelf(o.val)} style={{
                  padding: '12px 14px', border: forSelf === o.val ? '1.5px solid var(--blue)' : '1.5px solid var(--border)',
                  borderRadius: 'var(--r)', background: forSelf === o.val ? 'var(--blue-light)' : '#fff',
                  cursor: 'pointer', textAlign: 'left', transition: 'all 0.12s',
                }}>
                  <p style={{ fontWeight: 600, fontSize: 13, color: forSelf === o.val ? 'var(--blue)' : 'var(--text-1)' }}>{o.label}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>{o.desc}</p>
                </button>
              ))}
            </div>
            {!forSelf && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
                <div><label className="form-label">Colleague name</label><input className="input-field" placeholder="Full name" value={form.reported_for_name} onChange={up('reported_for_name')} /></div>
                <div><label className="form-label">Location / desk</label><input className="input-field" placeholder="e.g. Floor 2, Room 4" value={form.reported_for_location} onChange={up('reported_for_location')} /></div>
              </div>
            )}
          </div>

          {/* Main form */}
          <div className="card" style={{ padding: 20 }}>
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="form-label">Issue title *</label>
                <input className="input-field" placeholder="Brief description of the issue" value={form.title} onChange={up('title')} required />
                {aiLoading && (
                  <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Spinner size={10} color="var(--blue)" /> Analysing issue…
                  </p>
                )}
              </div>

              {/* AI panel */}
              {ai && !aiLoading && (
                <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: 'var(--r)', padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <p style={{ fontWeight: 700, fontSize: 12, color: 'var(--purple)' }}>AI Assistant</p>
                    <button type="button" onClick={applyAi} className="btn btn-sm" style={{ background: 'var(--purple)', color: '#fff', fontSize: 11 }}>Apply suggestions</button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                    <div style={{ background: '#fff', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE' }}>
                      <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>Detected category</p>
                      <p style={{ fontWeight: 600, fontSize: 13, textTransform: 'capitalize' }}>{ai.category}</p>
                    </div>
                    <div style={{ background: '#fff', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE' }}>
                      <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>Suggested priority</p>
                      <span className={'badge badge-' + ai.priority}>{ai.priority}</span>
                    </div>
                  </div>
                  <div style={{ background: '#fff', borderRadius: 6, padding: '10px 12px', border: '1px solid #DDD6FE' }}>
                    <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Suggested steps</p>
                    {ai.troubleshooting_steps.map((s, i) => (
                      <p key={i} style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 4 }}><span style={{ color: 'var(--purple)', fontWeight: 700 }}>{i+1}.</span> {s}</p>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Category</label>
                  <select className="input-field" value={form.category} onChange={up('category')}>
                    {CATEGORIES.map(c => <option key={c.val} value={c.val}>{c.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label">Priority</label>
                  <select className="input-field" value={form.priority} onChange={up('priority')}>
                    {PRIORITIES.map(p => <option key={p.val} value={p.val}>{p.label} — {p.desc}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Description *</label>
                <textarea className="input-field" rows={6} placeholder="Describe the issue in detail. Include error messages, when it started, and what you've already tried…" value={form.description} onChange={up('description')} required style={{ resize: 'vertical' }} />
              </div>

              <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? <><Spinner size={13} color="#fff" /> Submitting…</> : 'Submit ticket'}
                </button>
                <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}