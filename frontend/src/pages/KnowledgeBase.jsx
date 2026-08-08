import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { DashboardSkeleton } from '../components/LoadingSpinner';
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
    } catch (_) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { const t = localStorage.getItem('theme') || 'light'; document.documentElement.setAttribute('data-theme', t); load(); }, [search, catFilter]);

  const helpful = async id => {
    try {
      await api.post(`/knowledge/articles/${id}/helpful/`);
      setArticles(p => p.map(a => a.id === id ? { ...a, helpful_count: a.helpful_count + 1 } : a));
      toast?.success('Thanks for the feedback');
    } catch (_) {}
  };

  const view = async article => {
    setSelected(article);
    try { await api.get(`/knowledge/articles/${article.id}/`); } catch (_) {}
  };

  const submitArticle = async e => {
    e.preventDefault();
    try {
      await api.post('/knowledge/articles/', form);
      toast?.success('Article published');
      setShowForm(false); setForm({ title: '', content: '', tags: '', category: '' }); load();
    } catch (_) { toast?.error('Failed to publish'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} /><div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div></div>;

  const canWrite = ['admin','technician'].includes(user?.role);

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Knowledge Base</p>
            <p className="topbar-sub">Find answers before creating a ticket</p>
          </div>
          {canWrite && <button onClick={() => setShowForm(s => !s)} className="btn btn-amber">{showForm ? 'Cancel' : 'Write article'}</button>}
        </div>

        <div className="page">
          {selected ? (
            <div className="fade-up">
              <button onClick={() => setSelected(null)} className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }}>← All articles</button>
              <div className="card" style={{ padding: '28px 32px' }}>
                <div style={{ marginBottom: 20 }}>
                  {selected.category_name && (
                    <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{selected.category_name}</p>
                  )}
                  <p style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.4px', marginBottom: 10 }}>{selected.title}</p>
                  <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                    <span>by {selected.author_name}</span>
                    <span>{selected.views} views</span>
                    <span>{selected.helpful_count} helpful</span>
                    <span>{new Date(selected.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="divider" style={{ marginBottom: 24 }} />
                <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>{selected.content}</p>
                <div className="divider" style={{ margin: '24px 0' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <p style={{ fontSize: 13, color: 'var(--text-2)' }}>Was this helpful?</p>
                  <button onClick={() => helpful(selected.id)} className="btn btn-ghost btn-sm">Yes, helpful</button>
                  <a href="/tickets/new" className="btn btn-amber btn-sm">Still need help? Open a ticket</a>
                </div>
              </div>
            </div>
          ) : (
            <>
              {showForm && canWrite && (
                <div className="card" style={{ padding: 20, marginBottom: 20, maxWidth: 640 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>New article</p>
                  <form onSubmit={submitArticle} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="form-group">
                      <label className="form-label">Title</label>
                      <input className="input-field" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label">Category</label>
                        <select className="input-field" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))}>
                          <option value="">None</option>
                          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div className="form-group">
                        <label className="form-label">Tags (comma separated)</label>
                        <input className="input-field" value={form.tags} onChange={e => setForm(p => ({ ...p, tags: e.target.value }))} placeholder="wifi, password, email" />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Content</label>
                      <textarea className="input-field" rows={10} value={form.content} onChange={e => setForm(p => ({ ...p, content: e.target.value }))} required style={{ minHeight: 160 }} />
                    </div>
                    <button type="submit" className="btn btn-amber" style={{ alignSelf: 'flex-start' }}>Publish article</button>
                  </form>
                </div>
              )}

              {/* Search & filter */}
              <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
                <div className="search-wrap" style={{ flex: 2, minWidth: 200 }}>
                  <span className="search-ico">⌕</span>
                  <input className="input-field" placeholder="Search articles…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
                </div>
                <select className="input-field" style={{ flex: 1, maxWidth: 200 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              {/* Category pills */}
              {categories.length > 0 && !search && !catFilter && (
                <div style={{ display: 'flex', gap: 6, marginBottom: 18, flexWrap: 'wrap' }}>
                  {categories.map(c => (
                    <button key={c.id} onClick={() => setCatFilter(String(c.id))} className="btn btn-ghost btn-sm" style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                      {c.name} <span style={{ color: 'var(--text-3)' }}>{c.article_count}</span>
                    </button>
                  ))}
                </div>
              )}

              {articles.length === 0 ? (
                <div className="card" style={{ padding: '56px 20px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 14 }}>No articles found.</p>
                  <a href="/tickets/new" className="btn btn-amber">Open a ticket instead</a>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 14 }}>
                  {articles.map((a, i) => (
                    <div key={a.id} className="card fade-up" style={{ padding: '18px 20px', cursor: 'pointer', transition: 'all var(--t)', animationDelay: `${i * 0.04}s` }}
                      onClick={() => view(a)}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--amber)'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}>
                      {a.category_name && (
                        <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>{a.category_name}</p>
                      )}
                      <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 6, letterSpacing: '-0.2px' }}>{a.title}</p>
                      <p style={{ fontSize: 12.5, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {a.content}
                      </p>
                      {a.tags && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
                          {a.tags.split(',').slice(0, 3).map(tag => (
                            <span key={tag} style={{ fontSize: 10, fontFamily: 'var(--font-mono)', background: 'var(--surface)', color: 'var(--text-3)', padding: '2px 6px', borderRadius: 'var(--r-xs)', border: '1px solid var(--border)' }}>
                              {tag.trim()}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                        <span>{a.views} views</span>
                        <span>{a.helpful_count} helpful</span>
                        <span>{new Date(a.updated_at).toLocaleDateString()}</span>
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