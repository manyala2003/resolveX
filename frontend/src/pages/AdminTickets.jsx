import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function AdminTickets() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [filters, setFilters] = useState({ status: '', priority: '', category: '', search: '' });
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    const p = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) p.append(k, v); });
    try {
      const [u, t, tech] = await Promise.all([api.get('/auth/me/'), api.get(`/tickets/all/?${p}`), api.get('/auth/technicians/')]);
      setUser(u.data); setTickets(t.data); setTechnicians(tech.data);
    } catch (e) { navigate('/login'); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [filters]);

  const assign = async (ticketId, techId, num) => {
    if (!techId) return;
    setAssigning(ticketId);
    try {
      await api.patch(`/tickets/${ticketId}/assign/`, { technician_id: techId });
      toast?.success(`Ticket ${num} assigned`); load();
    } catch (_) { toast?.error('Assignment failed'); }
    finally { setAssigning(null); }
  };

  const dl = async type => {
    try {
      const url = type === 'excel' ? '/reports/tickets/excel/' : '/reports/tickets/pdf/';
      const r = await api.get(url, { responseType: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.data]));
      a.download = type === 'pdf' ? 'tickets.pdf' : 'tickets.xlsx';
      a.click();
      toast?.success('Downloaded');
    } catch (_) { toast?.error('Download failed'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  const setF = k => e => setFilters(p => ({ ...p, [k]: e.target.value }));

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">All Tickets</p>
            <p className="topbar-sub">{tickets.length} results</p>
          </div>
          <div className="topbar-actions">
            <button onClick={() => dl('excel')} className="btn btn-ghost btn-sm">Excel</button>
            <button onClick={() => dl('pdf')} className="btn btn-ghost btn-sm">PDF</button>
          </div>
        </div>

        <div className="page">
          <div className="card" style={{ padding: '12px 14px', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <div className="search-box" style={{ flex: 2, minWidth: 160 }}>
                <input className="input-field" placeholder="Search…" value={filters.search} onChange={setF('search')} style={{ paddingLeft: 34 }} />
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
                <button onClick={() => setFilters({ status: '', priority: '', category: '', search: '' })} className="btn btn-ghost btn-sm">Clear</button>
              )}
            </div>
          </div>

          <div className="card overflow-x">
            <table className="tbl">
              <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Employee</th><th>Assigned to</th><th>Date</th><th>Assign</th></tr></thead>
              <tbody>
                {tickets.length === 0 ? (
                  <tr><td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-3)', fontSize: 13 }}>No tickets found</td></tr>
                ) : tickets.map(t => (
                  <tr key={t.id}>
                    <td>
                      <p style={{ fontWeight: 600, color: 'var(--blue)', fontSize: 12, cursor: 'pointer' }} onClick={() => navigate(`/tickets/${t.id}`)}>{t.ticket_number}</p>
                      <p className="truncate" style={{ fontSize: 12, color: 'var(--text-3)', maxWidth: 180 }}>{t.title}</p>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className={'p-dot ' + t.priority} /><span className={'badge badge-' + t.priority}>{t.priority}</span>
                      </div>
                    </td>
                    <td><span className={'badge badge-' + t.status}>{t.status.replace('_',' ')}</span></td>
                    <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.created_by_name}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{t.assigned_to_name || <span style={{ color: 'var(--text-3)' }}>—</span>}</td>
                    <td style={{ fontSize: 12, color: 'var(--text-3)' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                    <td>
                      {assigning === t.id ? <Spinner size={14} /> : (
                        <select onChange={e => assign(t.id, e.target.value, t.ticket_number)} defaultValue="" style={{ fontSize: 12, padding: '5px 8px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border)', cursor: 'pointer' }}>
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