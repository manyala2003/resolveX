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
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', tags: '', category: '' });
  const navigate = useNavigate();
  const toast = useToast();

  const fetchData = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (selectedCategory) params.append('category', selectedCategory);
      const [userRes, articlesRes, catsRes] = await Promise.all([
        api.get('/auth/me/'),
        api.get(`/knowledge/articles/?${params}`),
        api.get('/knowledge/categories/'),
      ]);
      setUser(userRes.data);
      setArticles(articlesRes.data);
      setCategories(catsRes.data);
    } catch (err) {
      if (err.response?.status === 401) navigate('/login');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [search, selectedCategory]);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const markHelpful = async (id) => {
    try {
      await api.post(`/knowledge/articles/${id}/helpful/`);
      setArticles(prev => prev.map(a => a.id === id ? { ...a, helpful_count: a.helpful_count + 1 } : a));
      toast?.success('Thanks for your feedback!');
    } catch (e) {}
  };

  const viewArticle = async (article) => {
    setSelected(article);
    try { await api.get(`/knowledge/articles/${article.id}/`); } catch (e) {}
  };

  const submitArticle = async (e) => {
    e.preventDefault();
    try {
      await api.post('/knowledge/articles/', form);
      toast?.success('Article published!');
      setShowForm(false);
      setForm({ title: '', content: '', tags: '', category: '' });
      fetchData();
    } catch (e) {
      toast?.error('Failed to publish article.');
    }
  };

  if (loading) return <div className="app-shell"><Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>Knowledge Base</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>Find answers before submitting a ticket</p>
          </div>
          {(user?.role === 'admin' || user?.role === 'technician') && (
            <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
              {showForm ? '✕ Cancel' : '✏️ Write Article'}
            </button>
          )}
        </div>

        <div className="page-content">
          {selected ? (
            <div className="fade-in">
              <button onClick={() => setSelected(null)} className="btn btn-secondary btn-sm" style={{ marginBottom: '20px' }}>← Back to articles</button>
              <div className="card" style={{ padding: '32px' }}>
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                    {selected.category_name && <span className="badge badge-new">{selected.category_name}</span>}
                    {selected.tags && selected.tags.split(',').map(tag => (
                      <span key={tag} style={{ background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '999px', fontSize: '11px' }}>#{tag.trim()}</span>
                    ))}
                  </div>
                  <h2 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '8px' }}>{selected.title}</h2>
                  <div style={{ display: 'flex', gap: '16px', fontSize: '12px', color: '#94a3b8' }}>
                    <span>✍️ {selected.author_name}</span>
                    <span>👁️ {selected.views} views</span>
                    <span>👍 {selected.helpful_count} found helpful</span>
                    <span>📅 {new Date(selected.updated_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="divider" />
                <div style={{ lineHeight: '1.8', color: '#334155', whiteSpace: 'pre-wrap', fontSize: '14px' }}>
                  {selected.content}
                </div>
                <div className="divider" />
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <p style={{ fontSize: '13px', color: '#64748b' }}>Was this helpful?</p>
                  <button onClick={() => markHelpful(selected.id)} className="btn btn-secondary btn-sm">👍 Yes, helpful</button>
                  <a href="/tickets/new" className="btn btn-primary btn-sm">Still need help? Open a ticket →</a>
                </div>
              </div>
            </div>
          ) : (
            <>
              {showForm && (
                <div className="card fade-in" style={{ padding: '24px', marginBottom: '24px' }}>
                  <h3 style={{ fontWeight: '700', marginBottom: '16px' }}>Write a New Article</h3>
                  <form onSubmit={submitArticle} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div className="form-group">
                      <label className="form-label">Title</label>
                      <input className="input-field" placeholder="Article title..." value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Category</label>
                      <select className="input-field" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                        <option value="">No category</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label">Tags (comma separated)</label>
                      <input className="input-field" placeholder="e.g. wifi, password, email" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Content</label>
                      <textarea className="input-field" rows={10} placeholder="Write the article content..." value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} required style={{ resize: 'vertical' }} />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>Publish Article →</button>
                  </form>
                </div>
              )}

              {/* Search and filter */}
              <div className="fade-in" style={{ marginBottom: '20px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <div className="search-wrapper" style={{ flex: 2, minWidth: '200px' }}>
                  <span className="search-icon">🔍</span>
                  <input className="input-field" placeholder="Search articles..." value={search} onChange={e => setSearch(e.target.value)} />
                </div>
                <select className="input-field" style={{ flex: 1, minWidth: '150px' }} value={selectedCategory} onChange={e => setSelectedCategory(e.target.value)}>
                  <option value="">All categories</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                </select>
              </div>

              {/* Categories */}
              {categories.length > 0 && !search && !selectedCategory && (
                <div className="fade-in stagger-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '24px' }}>
                  {categories.map(cat => (
                    <button key={cat.id} onClick={() => setSelectedCategory(String(cat.id))} style={{
                      background: 'white', border: '1px solid var(--border)', borderRadius: '12px',
                      padding: '16px', cursor: 'pointer', textAlign: 'center',
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = '#1e3a5f'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; }}>
                      <div style={{ fontSize: '28px', marginBottom: '8px' }}>{cat.icon}</div>
                      <p style={{ fontWeight: '600', fontSize: '13px', color: '#0f172a', marginBottom: '2px' }}>{cat.name}</p>
                      <p style={{ fontSize: '11px', color: '#94a3b8' }}>{cat.article_count} articles</p>
                    </button>
                  ))}
                </div>
              )}

              {/* Articles grid */}
              {articles.length === 0 ? (
                <div className="card" style={{ padding: '48px', textAlign: 'center' }}>
                  <p style={{ fontSize: '32px', marginBottom: '12px' }}>📭</p>
                  <p style={{ color: '#64748b' }}>No articles found{search ? ' for "' + search + '"' : ''}.</p>
                  <a href="/tickets/new" className="btn btn-primary" style={{ marginTop: '16px', display: 'inline-flex' }}>Submit a ticket instead →</a>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                  {articles.map((a, i) => (
                    <div key={a.id} className={'card fade-in stagger-' + Math.min(i + 1, 4)} style={{ padding: '20px', cursor: 'pointer' }}
                      onClick={() => viewArticle(a)}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = '#1e3a5f'; e.currentTarget.style.transform = 'translateY(-2px)'; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.transform = 'none'; }}>
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                        {a.category_name && <span className="badge badge-new" style={{ fontSize: '10px' }}>{a.category_name}</span>}
                      </div>
                      <h4 style={{ fontWeight: '700', fontSize: '14px', marginBottom: '6px', color: '#0f172a' }}>{a.title}</h4>
                      <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.5', marginBottom: '12px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {a.content}
                      </p>
                      <div style={{ display: 'flex', gap: '12px', fontSize: '11px', color: '#94a3b8' }}>
                        <span>👁️ {a.views}</span>
                        <span>👍 {a.helpful_count}</span>
                        <span>📅 {new Date(a.updated_at).toLocaleDateString()}</span>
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