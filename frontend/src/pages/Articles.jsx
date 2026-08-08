import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { DashboardSkeleton, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

const TYPE_CONFIG = {
  update:      { label: 'System Update',         color: 'var(--blue)',   bg: 'var(--blue-light)' },
  maintenance: { label: 'Maintenance Notice',     color: 'var(--amber)',  bg: '#FFF8E1' },
  security:    { label: 'Security Advisory',      color: 'var(--red)',    bg: 'var(--red-bg)' },
  feature:     { label: 'New Feature',            color: 'var(--green)',  bg: 'var(--green-bg)' },
  general:     { label: 'General Announcement',   color: 'var(--text-2)', bg: 'var(--surface)' },
};

function TypeBadge({ type }) {
  const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.general;
  return (
    <span style={{
      fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 600,
      padding: '2px 7px', borderRadius: 'var(--r-xs)',
      background: cfg.bg, color: cfg.color,
      border: `1px solid ${cfg.color}30`,
      textTransform: 'uppercase', letterSpacing: '0.05em',
    }}>
      {cfg.label}
    </span>
  );
}

function FileIcon({ name }) {
  const ext = name.split('.').pop().toLowerCase();
  const icons = { pdf: '📄', xlsx: '📊', xls: '📊', docx: '📝', doc: '📝', zip: '🗜️', png: '🖼️', jpg: '🖼️', pptx: '📑', txt: '📃' };
  return <span style={{ fontSize: 16 }}>{icons[ext] || '📎'}</span>;
}

function formatSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Articles() {
  const [user, setUser] = useState(null);
  const [articles, setArticles] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', summary: '', content: '', article_type: 'general', is_pinned: false });
  const [submitting, setSubmitting] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const fileRef = useRef(null);
  const [pendingFiles, setPendingFiles] = useState([]);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };
  const canWrite = user?.role === 'admin' || user?.role === 'technician';

  const load = async () => {
    const p = new URLSearchParams();
    if (typeFilter) p.append('type', typeFilter);
    if (search) p.append('search', search);
    try {
      const [u, a] = await Promise.all([api.get('/auth/me/'), api.get(`/articles/?${p}`)]);
      setUser(u.data);
      setArticles(a.data);
    } catch (e) {
      if (e.response?.status === 401) navigate('/login');
    } finally { setLoading(false); }
  };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    load();
  }, [typeFilter, search]);

  const viewArticle = async (article) => {
    try {
      const res = await api.get(`/articles/${article.id}/`);
      setSelected(res.data);
    } catch (_) { setSelected(article); }
  };

  const submitArticle = async e => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/articles/', form);
      const newArticle = res.data;

      // Upload any pending files
      if (pendingFiles.length > 0) {
        setUploadingFiles(true);
        for (const f of pendingFiles) {
          const fd = new FormData();
          fd.append('article', newArticle.id);
          fd.append('name', f.name);
          fd.append('file', f);
          try { await api.post('/articles/files/', fd, { headers: { 'Content-Type': 'multipart/form-data' } }); }
          catch (_) {}
        }
        setUploadingFiles(false);
      }

      toast?.success('Article published');
      setShowForm(false);
      setForm({ title: '', summary: '', content: '', article_type: 'general', is_pinned: false });
      setPendingFiles([]);
      load();
    } catch (err) {
      toast?.error('Failed to publish article.');
    } finally { setSubmitting(false); }
  };

  const uploadFilesToExisting = async (articleId, files) => {
    for (const f of files) {
      const fd = new FormData();
      fd.append('article', articleId);
      fd.append('name', f.name);
      fd.append('file', f);
      try {
        await api.post('/articles/files/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      } catch (_) {}
    }
    // Refresh selected article
    const res = await api.get(`/articles/${articleId}/`);
    setSelected(res.data);
    setArticles(p => p.map(a => a.id === articleId ? res.data : a));
    toast?.success('Files uploaded');
  };

  const deleteFile = async (fileId) => {
    try {
      await api.delete(`/articles/files/${fileId}/`);
      const res = await api.get(`/articles/${selected.id}/`);
      setSelected(res.data);
      toast?.success('File removed');
    } catch (_) { toast?.error('Failed to remove file'); }
  };

  const deleteArticle = async (id) => {
    if (!window.confirm('Delete this article?')) return;
    try {
      await api.delete(`/articles/${id}/`);
      toast?.success('Article deleted');
      setSelected(null);
      load();
    } catch (_) { toast?.error('Failed to delete'); }
  };

  const up = f => e => setForm(p => ({ ...p, [f]: e.target.value }));

  if (loading) return (
    <div className="app-shell">
      <Sidebar role={user?.role || 'employee'} user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div>
    </div>
  );

  const pinned = articles.filter(a => a.is_pinned);
  const regular = articles.filter(a => !a.is_pinned);

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Announcements</p>
            <p className="topbar-sub">System updates, maintenance notices, and release notes</p>
          </div>
          <div className="topbar-right">
            <NotificationCenter userId={user?.id} />
            {canWrite && (
              <button onClick={() => setShowForm(s => !s)} className="btn btn-amber">
                {showForm ? 'Cancel' : 'Post announcement'}
              </button>
            )}
          </div>
        </div>

        <div className="page">
          {/* Article detail view */}
          {selected ? (
            <div className="fade-up">
              <button onClick={() => setSelected(null)} className="btn btn-ghost btn-sm" style={{ marginBottom: 18 }}>
                ← All announcements
              </button>

              <div className="card" style={{ padding: '28px 32px' }}>
                {/* Header */}
                <div style={{ marginBottom: 20 }}>
                  {selected.is_pinned && (
                    <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--amber)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                      📌 Pinned
                    </p>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                    <TypeBadge type={selected.article_type} />
                  </div>
                  <p style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.5px', marginBottom: 8, color: 'var(--text-1)' }}>
                    {selected.title}
                  </p>
                  {selected.summary && (
                    <p style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.6, marginBottom: 10 }}>
                      {selected.summary}
                    </p>
                  )}
                  <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                    <span>By {selected.author_name || 'ICT Team'}</span>
                    <span>{new Date(selected.created_at).toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    {selected.updated_at !== selected.created_at && (
                      <span>Updated {new Date(selected.updated_at).toLocaleDateString()}</span>
                    )}
                    <span>{selected.views} views</span>
                  </div>
                </div>

                <div className="divider" style={{ marginBottom: 24 }} />

                {/* Content */}
                <div style={{ fontSize: 14, color: 'var(--text-2)', lineHeight: 1.85, whiteSpace: 'pre-wrap' }}>
                  {selected.content}
                </div>

                {/* Downloadable files */}
                {selected.files?.length > 0 && (
                  <>
                    <div className="divider" style={{ margin: '24px 0' }} />
                    <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.06em', fontFamily: 'var(--font-mono)', marginBottom: 12 }}>
                      Downloads
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {selected.files.map(f => (
                        <div key={f.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--surface)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <FileIcon name={f.name} />
                            <div>
                              <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-1)' }}>{f.name}</p>
                              <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                                {formatSize(f.file_size)} · Uploaded {new Date(f.uploaded_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <a
                              href={`http://127.0.0.1:8000${f.file}`}
                              download={f.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-amber btn-sm"
                            >
                              ↓ Download
                            </a>
                            {canWrite && (
                              <button onClick={() => deleteFile(f.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }}>
                                ✕
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Upload more files (admin/tech only) */}
                {canWrite && (
                  <>
                    <div className="divider" style={{ margin: '20px 0' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <input
                        type="file"
                        multiple
                        style={{ fontSize: 12, flex: 1 }}
                        onChange={async e => {
                          const files = Array.from(e.target.files);
                          if (!files.length) return;
                          setUploadingFiles(true);
                          await uploadFilesToExisting(selected.id, files);
                          setUploadingFiles(false);
                          e.target.value = '';
                        }}
                      />
                      {uploadingFiles && <Spinner size={16} color="var(--amber)" />}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                      <button onClick={() => deleteArticle(selected.id)} className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }}>
                        Delete article
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Compose form */}
              {showForm && canWrite && (
                <div className="card" style={{ padding: '20px 22px', marginBottom: 20 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 16 }}>New announcement</p>
                  <form onSubmit={submitArticle} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                      <div className="form-group">
                        <label className="form-label">Title *</label>
                        <input className="input-field" value={form.title} onChange={up('title')} required placeholder="e.g. Scheduled maintenance — 15 Aug" />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Type</label>
                        <select className="input-field" value={form.article_type} onChange={up('article_type')}>
                          {Object.entries(TYPE_CONFIG).map(([val, cfg]) => (
                            <option key={val} value={val}>{cfg.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label">Short summary</label>
                      <input className="input-field" value={form.summary} onChange={up('summary')} placeholder="One line that appears in the article list" />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Content *</label>
                      <textarea className="input-field" rows={8} value={form.content} onChange={up('content')} required style={{ resize: 'vertical', minHeight: 140 }} placeholder="Full announcement text..." />
                    </div>

                    <div className="form-group">
                      <label className="form-label">Attach files (optional)</label>
                      <input type="file" multiple ref={fileRef} onChange={e => setPendingFiles(Array.from(e.target.files))} style={{ fontSize: 13 }} />
                      {pendingFiles.length > 0 && (
                        <div style={{ marginTop: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {pendingFiles.map((f, i) => (
                            <span key={i} style={{ fontSize: 11, fontFamily: 'var(--font-mono)', background: 'var(--surface)', border: '1px solid var(--border)', padding: '2px 8px', borderRadius: 'var(--r-xs)', color: 'var(--text-2)' }}>
                              {f.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'pointer', fontSize: 13, color: 'var(--text-2)' }}>
                        <input type="checkbox" checked={form.is_pinned} onChange={e => setForm(p => ({ ...p, is_pinned: e.target.checked }))} />
                        Pin this announcement to the top
                      </label>
                    </div>

                    <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                      <button type="submit" className="btn btn-amber" disabled={submitting || uploadingFiles}>
                        {submitting ? <><Spinner size={13} color="var(--black)" /> Publishing…</> : 'Publish'}
                      </button>
                      <button type="button" onClick={() => { setShowForm(false); setPendingFiles([]); }} className="btn btn-ghost">
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Filters */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                <div className="search-wrap" style={{ flex: 2, minWidth: 200 }}>
                  <span className="search-ico">⌕</span>
                  <input className="input-field" placeholder="Search announcements…" value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
                </div>
                <div style={{ display: 'flex', gap: 3, padding: 3, background: 'var(--surface)', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)' }}>
                  <button onClick={() => setTypeFilter('')} style={{ padding: '5px 11px', borderRadius: 'var(--r-xs)', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500, fontFamily: 'var(--font)', background: !typeFilter ? 'var(--card)' : 'transparent', color: !typeFilter ? 'var(--text-1)' : 'var(--text-3)', boxShadow: !typeFilter ? 'var(--shadow-xs)' : 'none' }}>
                    All
                  </button>
                  {Object.entries(TYPE_CONFIG).map(([val, cfg]) => (
                    <button key={val} onClick={() => setTypeFilter(val)} style={{ padding: '5px 11px', borderRadius: 'var(--r-xs)', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 500, fontFamily: 'var(--font)', background: typeFilter === val ? 'var(--card)' : 'transparent', color: typeFilter === val ? 'var(--text-1)' : 'var(--text-3)', boxShadow: typeFilter === val ? 'var(--shadow-xs)' : 'none' }}>
                      {cfg.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pinned articles */}
              {pinned.length > 0 && (
                <>
                  <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 10 }}>
                    📌 Pinned
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                    {pinned.map(a => (
                      <ArticleCard key={a.id} article={a} onClick={() => viewArticle(a)} />
                    ))}
                  </div>
                </>
              )}

              {/* Regular articles */}
              {regular.length > 0 && (
                <>
                  {pinned.length > 0 && (
                    <p style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600, marginBottom: 10 }}>
                      Recent
                    </p>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {regular.map(a => (
                      <ArticleCard key={a.id} article={a} onClick={() => viewArticle(a)} />
                    ))}
                  </div>
                </>
              )}

              {articles.length === 0 && (
                <div className="card" style={{ padding: '56px 20px', textAlign: 'center' }}>
                  <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No announcements yet.</p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ArticleCard({ article, onClick }) {
  const cfg = TYPE_CONFIG[article.article_type] || TYPE_CONFIG.general;
  return (
    <div
      onClick={onClick}
      className="card"
      style={{ padding: '16px 18px', cursor: 'pointer', transition: 'all var(--t)', borderLeft: `3px solid ${cfg.color}` }}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; e.currentTarget.style.transform = 'translateX(2px)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = 'var(--shadow-xs)'; e.currentTarget.style.transform = 'none'; }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            {article.is_pinned && <span style={{ fontSize: 11, color: 'var(--amber)' }}>📌</span>}
            <TypeBadge type={article.article_type} />
            {article.files?.length > 0 && (
              <span style={{ fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', background: 'var(--surface)', padding: '2px 6px', borderRadius: 'var(--r-xs)', border: '1px solid var(--border)' }}>
                {article.files.length} file{article.files.length > 1 ? 's' : ''} attached
              </span>
            )}
          </div>
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1)', marginBottom: article.summary ? 4 : 0, letterSpacing: '-0.2px' }}>
            {article.title}
          </p>
          {article.summary && (
            <p style={{ fontSize: 12.5, color: 'var(--text-3)', lineHeight: 1.5 }}>{article.summary}</p>
          )}
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
            {new Date(article.created_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
          <p style={{ fontSize: 10, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', marginTop: 2 }}>
            {article.views} views
          </p>
        </div>
      </div>
    </div>
  );
}