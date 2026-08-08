import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { DashboardSkeleton, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function AdminTickets() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [filters, setFilters] = useState({ status: '', priority: '', category: '', search: '' });
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const [selected, setSelected] = useState([]);
  const [bulkAction, setBulkAction] = useState('close');
  const [bulkTech, setBulkTech] = useState('');
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    const p = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) p.append(k, v); });
    try {
      const [u, tk, tech] = await Promise.all([api.get('/auth/me/'), api.get(`/tickets/all/?${p}`), api.get('/auth/technicians/')]);
      setUser(u.data); setTickets(tk.data); setTechnicians(tech.data);
    } catch (_) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { const t = localStorage.getItem('theme') || 'light'; document.documentElement.setAttribute('data-theme', t); load(); }, [filters]);

  const assign = async (ticketId, techId, num) => {
    if (!techId) return;
    setAssigning(ticketId);
    try { await api.patch(`/tickets/${ticketId}/assign/`, { technician_id: techId }); toast?.success(`Ticket ${num} assigned`); load(); }
    catch (_) { toast?.error('Assignment failed'); }
    finally { setAssigning(null); }
  };

  const bulkExecute = async () => {
    if (!selected.length) { toast?.error('Select at least one ticket'); return; }
    try {
      const res = await api.post('/tickets/bulk/', { ticket_ids: selected, action: bulkAction, technician_id: bulkTech || undefined });
      toast?.success(res.data.message); setSelected([]); load();
    } catch (_) { toast?.error('Bulk action failed'); }
  };

  const dl = async type => {
    try {
      const urls = { excel: '/reports/tickets/excel/', pdf: '/reports/tickets/pdf/' };
      const r = await api.get(urls[type], { responseType: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.data]));
      a.download = type === 'pdf' ? 'tickets.pdf' : 'tickets.xlsx'; a.click(); toast?.success('Downloaded');
    } catch (_) { toast?.error('Download failed'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content" style={{ marginLeft: 240 }}><DashboardSkeleton /></div></div>;

  const setF = k => e => setFilters(p => ({ ...p, [k]: e.target.value }));
  const allSelected = selected.length === tickets.length && tickets.length > 0;
  const toggleAll = () => setSelected(allSelected ? [] : tickets.map(t => t.id));

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">All Tickets</p>
            <p className="topbar-sub">{tickets.length} results</p>
          </div>
          <div className="topbar-right">
            <button onClick={() => dl('excel')} className="btn btn-ghost btn-sm">Excel</button>
            <button onClick={() => dl('pdf')} className="btn btn-ghost btn-sm">PDF</button>
          </div>
        </div>

        <div className="page">
          {/* Filters */}
          <div className="card-flat" style={{ padding: '12px 14px', marginBottom: 14, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="search-wrap" style={{ flex: 2, minWidth: 160 }}>
              <span className="search-ico">⌕</span>
              <input className="input-field" placeholder="Search tickets…" value={filters.search} onChange={setF('search')} style={{ paddingLeft: 32 }} />
            </div>
            {[
              { key: 'status', opts: ['new','assigned','in_progress','resolved','closed'] },
              { key: 'priority', opts: ['low','medium','high','critical'] },
              { key: 'category', opts: ['hardware','software','network','email','access','printer','cybersecurity','other'] },
            ].map(f => (
              <select key={f.key} className="input-field" style={{ flex: 1, minWidth: 120 }} value={filters[f.key]} onChange={setF(f.key)}>
                <option value="">All {f.key}s</option>
                {f.opts.map(o => <option key={o} value={o}>{o.replace('_',' ')}</option>)}
              </select>
            ))}
            {Object.values(filters).some(Boolean) && (
              <button onClick={() => setFilters({ status:'',priority:'',category:'',search:'' })} className="btn btn-ghost btn-sm">Clear</button>
            )}
          </div>

          {/* Bulk actions */}
          {selected.length > 0 && (
            <div className="ticket-stub stub-blue" style={{ padding: '10px 14px', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 12, fontWeight: 600, fontFamily: 'var(--font-mono)', color: 'var(--blue)' }}>{selected.length} selected</span>
              <select value={bulkAction} onChange={e => setBulkAction(e.target.value)} className="input-field" style={{ width: 'auto' }}>
                <option value="close">Close</option>
                <option value="assign">Assign to tech</option>
                <option value="escalate">Escalate</option>
                <option value="reopen">Reopen</option>
              </select>
              {bulkAction === 'assign' && (
                <select value={bulkTech} onChange={e => setBulkTech(e.target.value)} className="input-field" style={{ width: 'auto' }}>
                  <option value="">Select technician…</option>
                  {technicians.map(t => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
                </select>
              )}
              <button onClick={bulkExecute} className="btn btn-amber btn-sm">Apply</button>
              <button onClick={() => setSelected([])} className="btn btn-ghost btn-sm">Cancel</button>
            </div>
          )}

          <div className="card overflow-x">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: 36 }}>
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} style={{ cursor: 'pointer' }} />
                  </th>
                  <th>Ticket</th>
                  <th>Title</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Employee</th>
                  <th>Assigned to</th>
                  <th>Date</th>
                  <th>Assign</th>
                </tr>
              </thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr><td colSpan={9} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No tickets found</td></tr>
                ) : tickets.map(t => (
                  <tr key={t.id}>
                    <td onClick={e => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.includes(t.id)} onChange={e => setSelected(p => e.target.checked ? [...p, t.id] : p.filter(id => id !== t.id))} style={{ cursor: 'pointer' }} />
                    </td>
                    <td><span className="ticket-num-link" onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>{t.ticket_number}</span></td>
                    <td><p className="truncate" style={{ maxWidth: 180, fontSize: 13 }}>{t.title}</p></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span className={'p-dot ' + t.priority} />
                        <span className={'badge badge-' + t.priority}>{t.priority}</span>
                      </div>
                    </td>
                    <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.assigned_to_name || <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
                    <td style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                    <td onClick={e => e.stopPropagation()}>
                      {assigning === t.id ? <Spinner size={14} color="var(--amber)" /> : (
                        <select onChange={e => assign(t.id, e.target.value, t.ticket_number)} defaultValue="" className="input-field" style={{ fontSize: 12, padding: '4px 8px' }}>
                          <option value="">Assign…</option>
                          {technicians.map(tech => <option key={tech.id} value={tech.id}>{tech.first_name} {tech.last_name}</option>)}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}