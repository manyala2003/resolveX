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

  const fetchData = async () => {
    try {
      const params = new URLSearchParams();
      if (filters.status) params.append('status', filters.status);
      if (filters.priority) params.append('priority', filters.priority);
      if (filters.category) params.append('category', filters.category);
      if (filters.search) params.append('search', filters.search);
      const [userRes, ticketsRes, techRes] = await Promise.all([
        api.get('/auth/me/'),
        api.get(`/tickets/all/?${params}`),
        api.get('/auth/technicians/'),
      ]);
      setUser(userRes.data);
      setTickets(ticketsRes.data);
      setTechnicians(techRes.data);
    } catch (err) {
      if (err.response?.status === 401) navigate('/login');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [filters]);

  const logout = () => { localStorage.removeItem('access_token'); localStorage.removeItem('refresh_token'); window.location.href = '/login'; };

  const assign = async (ticketId, techId, ticketNum) => {
    if (!techId) return;
    setAssigning(ticketId);
    try {
      await api.patch(`/tickets/${ticketId}/assign/`, { technician_id: techId });
      toast?.success(`Ticket ${ticketNum} assigned!`);
      fetchData();
    } catch (err) {
      toast?.error('Failed to assign ticket.');
    } finally { setAssigning(null); }
  };

  const downloadReport = async (type) => {
    try {
      const url = type === 'excel' ? '/reports/tickets/excel/' : '/reports/tickets/pdf/';
      const res = await api.get(url, { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([res.data]));
      link.download = type === 'pdf' ? 'tickets.pdf' : 'tickets.xlsx';
      link.click();
      toast?.success('Report downloaded!');
    } catch (e) { toast?.error('Failed to download.'); }
  };

  if (loading) return <div className="app-shell"><Sidebar role="admin" user={null} onLogout={logout} /><div className="main-content"><PageLoader /></div></div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <h1 style={{ fontSize: '18px', fontWeight: '700' }}>All Tickets</h1>
            <p style={{ fontSize: '12px', color: '#64748b' }}>{tickets.length} tickets found</p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={() => downloadReport('excel')} className="btn btn-secondary btn-sm">📊 Excel</button>
            <button onClick={() => downloadReport('pdf')} className="btn btn-secondary btn-sm">📄 PDF</button>
          </div>
        </div>

        <div className="page-content">
          {/* Filters */}
          <div className="card fade-in" style={{ padding: '14px 16px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <div className="search-wrapper" style={{ flex: 2, minWidth: '180px' }}>
                <span className="search-icon">🔍</span>
                <input className="input-field" placeholder="Search ticket # or title..." value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
              </div>
              {[
                { key: 'status', label: 'Status', options: ['new', 'assigned', 'in_progress', 'resolved', 'closed'] },
                { key: 'priority', label: 'Priority', options: ['low', 'medium', 'high', 'critical'] },
                { key: 'category', label: 'Category', options: ['hardware', 'software', 'network', 'email', 'access', 'printer', 'cybersecurity', 'other'] },
              ].map(f => (
                <select key={f.key} className="input-field" style={{ flex: 1, minWidth: '130px' }} value={filters[f.key]} onChange={e => setFilters({ ...filters, [f.key]: e.target.value })}>
                  <option value="">All {f.label}s</option>
                  {f.options.map(o => <option key={o} value={o}>{o.replace('_', ' ')}</option>)}
                </select>
              ))}
              {Object.values(filters).some(v => v) && (
                <button onClick={() => setFilters({ status: '', priority: '', category: '', search: '' })} className="btn btn-secondary btn-sm">✕ Clear</button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="card fade-in stagger-1" style={{ overflow: 'hidden' }}>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr><th>Ticket</th><th>Priority</th><th>Status</th><th>Submitted by</th><th>Assigned to</th><th>Created</th><th>Assign</th></tr>
                </thead>
                <tbody>
                  {tickets.length === 0 ? (
                    <tr><td colSpan={7} style={{ textAlign: 'center', padding: '48px', color: '#64748b' }}>No tickets found</td></tr>
                  ) : tickets.map(t => (
                    <tr key={t.id}>
                      <td>
                        <p style={{ fontWeight: '600', color: '#1e3a5f', cursor: 'pointer' }} onClick={() => navigate(`/tickets/${t.id}`)}>{t.ticket_number}</p>
                        <p style={{ fontSize: '12px', color: '#64748b', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.title}</p>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span className={'priority-dot ' + t.priority} />
                          <span className={'badge badge-' + t.priority}>{t.priority}</span>
                        </div>
                      </td>
                      <td><span className={'badge badge-' + t.status}>{t.status.replace('_', ' ')}</span></td>
                      <td style={{ fontSize: '12px' }}>{t.created_by_name}</td>
                      <td style={{ fontSize: '12px' }}>{t.assigned_to_name || <span style={{ color: '#94a3b8' }}>Unassigned</span>}</td>
                      <td style={{ fontSize: '12px', color: '#94a3b8' }}>{new Date(t.created_at).toLocaleDateString()}</td>
                      <td>
                        {assigning === t.id ? <Spinner size={16} /> : (
                          <select onChange={e => assign(t.id, e.target.value, t.ticket_number)} defaultValue="" style={{ fontSize: '12px', padding: '5px 8px', borderRadius: '6px', border: '1px solid #e2e8f0', cursor: 'pointer' }}>
                            <option value="">Assign...</option>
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
    </div>
  );
}