import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { useToast } from '../components/Toast';
import { Spinner } from '../components/LoadingSpinner';
import ThemeToggle from '../components/ThemeToggle';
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
  { val: 'low', label: 'Low', desc: 'Minor issue' },
  { val: 'medium', label: 'Medium', desc: 'Has workarounds' },
  { val: 'high', label: 'High', desc: 'Affects productivity' },
  { val: 'critical', label: 'Critical', desc: 'Business-critical' },
];

export default function NewTicket() {
  const [user, setUser] = useState(null);
  const [forSelf, setForSelf] = useState(true);
  const [form, setForm] = useState({ title: '', description: '', category: 'software', priority: 'medium', reported_for_name: '', reported_for_location: '' });
  const [submitting, setSubmitting] = useState(false);
  const [ai, setAi] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [showTemplates, setShowTemplates] = useState(false);
  const [duplicates, setDuplicates] = useState([]);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const timer = useRef(null);
  const dupTimer = useRef(null);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    api.get('/auth/me/').then(r => setUser(r.data)).catch(() => navigate('/login'));
    api.get('/tickets/templates/').then(r => setTemplates(r.data)).catch(() => {});
  }, []);

  const up = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  // AI analysis
  useEffect(() => {
    clearTimeout(timer.current);
    if (form.title.length > 8) {
      timer.current = setTimeout(async () => {
        setAiLoading(true);
        try {
          const r = await api.post('/ai/classify/', { title: form.title, description: form.description });
          setAi(r.data);
        } catch (_) {} finally { setAiLoading(false); }
      }, 900);
    } else { setAi(null); }
    return () => clearTimeout(timer.current);
  }, [form.title, form.description]);

  // Duplicate detection
  useEffect(() => {
    clearTimeout(dupTimer.current);
    if (form.title.length > 10) {
      dupTimer.current = setTimeout(async () => {
        try {
          const r = await api.post('/tickets/duplicate-check/', { title: form.title, category: form.category });
          setDuplicates(r.data.duplicates);
          setShowDuplicates(r.data.duplicates.length > 0);
        } catch (_) {}
      }, 1200);
    } else { setDuplicates([]); setShowDuplicates(false); }
    return () => clearTimeout(dupTimer.current);
  }, [form.title, form.category]);

  const applyTemplate = (tpl) => {
    setForm(p => ({ ...p, title: tpl.title, description: tpl.description, category: tpl.category, priority: tpl.priority }));
    setShowTemplates(false);
    toast?.success(`Template "${tpl.name}" applied`);
  };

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
    } catch (_) { toast?.error('Submission failed.'); }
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
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <ThemeToggle />
            <button onClick={() => setShowTemplates(s => !s)} className="btn btn-ghost btn-sm">📋 Templates</button>
            <a href="/knowledge" className="btn btn-ghost btn-sm">Check KB first</a>
          </div>
        </div>

        <div className="page" style={{ maxWidth: 680 }}>
          {/* Templates panel */}
          {showTemplates && (
            <div className="card" style={{ padding: 16, marginBottom: 14 }}>
              <p style={{ fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Quick templates</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {templates.map(tpl => (
                  <button key={tpl.id} onClick={() => applyTemplate(tpl)} style={{
                    padding: '10px 12px', border: '1px solid var(--border)', borderRadius: 'var(--r)',
                    background: 'var(--surface)', cursor: 'pointer', textAlign: 'left', transition: 'all 0.12s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}>
                    <p style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-1)', marginBottom: 2 }}>{tpl.name}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-3)', textTransform: 'capitalize' }}>{tpl.category} · {tpl.priority}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Duplicate warning */}
          {showDuplicates && (
            <div style={{ background: 'var(--amber-bg)', border: '1px solid #FDE68A', borderRadius: 'var(--r)', padding: 14, marginBottom: 14 }}>
              <p style={{ fontWeight: 700, fontSize: 12, color: 'var(--amber)', marginBottom: 8 }}>⚠️ Similar tickets found — check before submitting</p>
              {duplicates.map(d => (
                <div key={d.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', borderRadius: 6, padding: '8px 10px', marginBottom: 5, border: '1px solid #FDE68A' }}>
                  <div>
                    <p style={{ fontWeight: 600, fontSize: 12, color: 'var(--blue)' }}>{d.ticket_number}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-2)' }}>{d.title}</p>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className={'badge badge-' + d.status}>{d.status.replace('_',' ')}</span>
                    <a href={`/tickets/${d.id}`} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: 'var(--blue)', fontWeight: 600, textDecoration: 'none' }}>View →</a>
                  </div>
                </div>
              ))}
              <button onClick={() => setShowDuplicates(false)} style={{ fontSize: 11, color: 'var(--text-3)', background: 'none', border: 'none', cursor: 'pointer', marginTop: 4 }}>
                Dismiss and continue anyway
              </button>
            </div>
          )}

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
                  borderRadius: 'var(--r)', background: forSelf === o.val ? 'var(--blue-light)' : 'var(--card)',
                  cursor: 'pointer', textAlign: 'left', transition: 'all 0.12s',
                }}>
                  <p style={{ fontWeight: 600, fontSize: 13, color: forSelf === o.val ? 'var(--blue)' : 'var(--text-1)' }}>{o.label}</p>
                  <p style={{ fontSize: 12, color: 'var(--text-3)', marginTop: 2 }}>{o.desc}</p>
                </button>
              ))}
            </div>
            {!forSelf && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
                <div><label className="form-label">Colleague name</label><input className="input-field" value={form.reported_for_name} onChange={up('reported_for_name')} /></div>
                <div><label className="form-label">Location</label><input className="input-field" value={form.reported_for_location} onChange={up('reported_for_location')} /></div>
              </div>
            )}
          </div>

          {/* Form */}
          <div className="card" style={{ padding: 20 }}>
            <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label className="form-label">Issue title *</label>
                <input className="input-field" placeholder="Brief description of the issue" value={form.title} onChange={up('title')} required />
                {aiLoading && <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 5, display: 'flex', alignItems: 'center', gap: 5 }}><Spinner size={10} color="var(--blue)" /> Analysing…</p>}
              </div>

             {/* Enhanced AI Classification Panel */}
{ai && !aiLoading && (
  <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: 'var(--r)', padding: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
      <div>
        <p style={{ fontWeight: 700, fontSize: 12, color: 'var(--purple)' }}>🤖 AI Classification</p>
        <p style={{ fontSize: 11, color: 'var(--text-3)' }}>Confidence: {ai.confidence}%</p>
      </div>
      <button type="button" onClick={applyAi} className="btn btn-sm" style={{ background: 'var(--purple)', color: '#fff', fontSize: 11 }}>Apply</button>
    </div>

    {/* Confidence bar */}
    <div style={{ marginBottom: 10 }}>
      <div style={{ height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${ai.confidence}%`, background: ai.confidence > 70 ? 'var(--green)' : ai.confidence > 40 ? 'var(--amber)' : 'var(--red)', borderRadius: 3, transition: 'width 0.5s ease' }} />
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
      <div style={{ background: 'var(--card)', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE' }}>
        <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>Category</p>
        <p style={{ fontWeight: 700, fontSize: 13, textTransform: 'capitalize' }}>{ai.category}</p>
      </div>
      <div style={{ background: 'var(--card)', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE' }}>
        <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>Priority</p>
        <span className={'badge badge-' + ai.priority}>{ai.priority}</span>
      </div>
      <div style={{ background: 'var(--card)', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE' }}>
        <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>SLA</p>
        <p style={{ fontWeight: 700, fontSize: 13 }}>{ai.sla_hours}h</p>
      </div>
    </div>

    {ai.routing && (
      <div style={{ background: 'var(--card)', borderRadius: 6, padding: '8px 10px', border: '1px solid #DDD6FE', marginBottom: 8 }}>
        <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 3 }}>Routed to</p>
        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--blue)' }}>→ {ai.routing}</p>
      </div>
    )}

    {ai.matched_keywords?.length > 0 && (
      <div style={{ marginBottom: 8 }}>
        <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Detected keywords</p>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {ai.matched_keywords.map((kw, i) => (
            <span key={i} style={{ fontSize: 10, background: '#EDE9FE', color: 'var(--purple)', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>{kw}</span>
          ))}
        </div>
      </div>
    )}

    <div style={{ background: 'var(--card)', borderRadius: 6, padding: '10px 12px', border: '1px solid #DDD6FE' }}>
      <p style={{ fontSize: 10, color: 'var(--text-3)', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Suggested steps</p>
      {ai.troubleshooting_steps?.map((s, i) => (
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
                <textarea className="input-field" rows={6} placeholder="Describe the issue in detail…" value={form.description} onChange={up('description')} required style={{ resize: 'vertical' }} />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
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