import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function KnowledgeBase() {
  const [user, setUser] = useState(null);
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', tags: '', category: '' });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    const p = new URLSearchParams();
    if (search) p.append('search', search);
    if (catFilter) p.append('category', catFilter);
    try {
      const [u, a, c] = await Promise.all([api.get('/auth/me/'), api.get(`/knowledge/articles/?${p}`), api.get('/knowledge/categories/')]);
      setUser(u.data); setArticles(a.data); setCategories(c.data);
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [search, catFilter]);

  const view = async article => {
    setSelected(article);
    try { await api.get(`/knowledge/articles/${article.id}/`); } catch (_) {}
  };

  const helpful = async id => {
    try {
      await api.post(`/knowledge/articles/${id}/helpful/`);
      setArticles(p => p.map(a => a.id === id ? { ...a, helpful_count: a.helpful_count + 1 } : a));
      toast?.success('Thanks for your feedback!');
    } catch (_) {}
  };

  const submitArticle = async e => {
    e.preventDefault();
    try {
      await api.post('/knowledge/articles/', form);
      toast?.success('Article published'); setShowForm(false); setForm({ title: '', content: '', tags: '', category: '' }); load();
    } catch (_) { toast?.error('Failed to publish'); }
  };

  const canWrite = ['admin','technician'].includes(user?.role);

  if (loading) return <div className="app-shell"><Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">Knowledge Base</p>
            <p className="topbar-sub">Find answers before creating a ticket</p>
          </div>
          {canWrite && <button onClick={() => setShowForm(s => !s)} className="btn btn-primary">{showForm ? 'Cancel' : 'Write article'}</button>}
        </div>

        <div className="page">
          {selected ? (
            <div>
              <button onClick={() => setSelected(null)} className="btn btn-ghost btn-sm" style={{ marginBottom: 16 }}>← All articles</button>
              <div className="card" style={{ padding: 28 }}>
                <div style={{ marginBottom: 16 }}>
                  {selected.category_name && <span className="badge badge-new" style={{ marginBottom: 8, display: 'inline-block' }}>{selected.category_name}</span>}
                  <p style={{ fontSize: 20, fontWeight: 800, letterSpacing: '-0.5px', marginBottom: 8 }}>{selected.title}</p>
                  <div style={{ display: 'flex', gap: 14, fontSize: 12, color: 'var(--text-3)' }}>
                    <span>By {selected.author_name}</span>
                    <span>{selected.views} views</span>
                    <span>{selected.helpful_count} found helpful</span>
                    <span>{new Date(selected.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div style={{ height: 1, background: 'var(--border)', marginBottom: 20 }} />
                <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>{selected.content}</p>
                <div style={{ height: 1, background: 'var(--border)', margin: '20px 0' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)' }}>Was this helpful?</p>
                  <button onClick={() => helpful(selected.id)} className="btn btn-ghost btn-sm">👍 Yes</button>
                  <a href="/tickets/new" className="btn btn-primary btn-sm">Still need help? Open a ticket</a>
                </div>
              </div>
            </div>
          ) : (
            <>
              {showForm && canWrite && (
                <div className="card" style={{ padding: 20, marginBottom: 20, maxWidth: 640 }}>
                  <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>New article</p>
                  <form onSubmit={submitArticle} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div><label className="form-label">Title</label><input className="input-field" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required /></div>
                    <div>
                      <label className="form-label">Category</label>
                      <select className="input-field" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                        <option value="">None</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div><label className="form-label">Tags (comma separated)</label><input className="input-field" value={form.tags} onChange={e => setForm(p => ({ ...p, tags: e.target.value }))} placeholder="wifi, password, email" /></div>
                    <div><label className="form-label">Content</label><textarea className="input-field" rows={10} value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} required style={{ resize: 'vertical' }} /></div>
                    <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Publish article</button>
                  </form>
                </div>
              )}

              {/* Search & filter */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <div className="search-box" style={{ flex: 2 }}>
                  <input className="input-field" placeholder="Search articles…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 34 }} />
                </div>
                <select className="input-field" style={{ flex: 1, maxWidth: 180 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Categories row */}
              {categories.length > 0 && !search && !catFilter && (
                <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
                  {categories.map(c => (
                    <button key={c.id} onClick={() => setCatFilter(String(c.id))} className="btn btn-ghost btn-sm">
                      {c.icon} {c.name} <span style={{ color: 'var(--text-3)', marginLeft: 4 }}>{c.article_count}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Articles */}
              {articles.length === 0 ? (
                <div className="card" style={{ padding: '48px 16px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>No articles found.</p>
                  <a href="/tickets/new" className="btn btn-primary">Open a ticket instead</a>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14 }}>
                  {articles.map(a => (
                    <div key={a.id} className="card" style={{ padding: 18, cursor: 'pointer', transition: 'all 0.12s' }}
                      onClick={() => view(a)}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--blue)'; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'var(--shadow-xs)'; }}>
                      {a.category_name && <span className="badge badge-new" style={{ marginBottom: 8, display: 'inline-block', fontSize: 10 }}>{a.category_name}</span>}
                      <p style={{ fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{a.title}</p>
                      <p style={{ fontSize: 12, color: 'var(--text-3)', lineHeight: 1.6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 10 }}>{a.content}</p>
                      <div style={{ display: 'flex', gap: 10, fontSize: 11, color: 'var(--text-3)' }}>
                        <span>👁 {a.views}</span><span>👍 {a.helpful_count}</span><span>{new Date(a.updated_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}