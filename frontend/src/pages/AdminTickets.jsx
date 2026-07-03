import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function AdminTickets() {
  const [user, setUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [filters, setFilters] = useState({ status: '', priority: '', category: '', search: '' });
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(null);
  const navigate = useNavigate();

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
    } catch (err) { navigate('/login'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [filters]);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const assign = async (ticketId, techId) => {
    setAssigning(ticketId);
    try {
      await api.patch(`/tickets/${ticketId}/assign/`, { technician_id: techId });
      fetchData();
    } catch (err) { console.error(err); }
    finally { setAssigning(null); }
  };

  if (loading) return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <h1 style={{ fontSize: '22px', fontWeight: '700', marginBottom: '20px' }}>All Tickets</h1>

        <div className="card" style={{ marginBottom: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <input className="input-field" style={{ flex: 2, minWidth: '160px' }} placeholder="🔍 Search ticket # or title..." value={filters.search} onChange={e => setFilters({ ...filters, search: e.target.value })} />
          <select className="input-field" style={{ flex: 1 }} value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All statuses</option>
            <option value="new">New</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <select className="input-field" style={{ flex: 1 }} value={filters.priority} onChange={e => setFilters({ ...filters, priority: e.target.value })}>
            <option value="">All priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
          <select className="input-field" style={{ flex: 1 }} value={filters.category} onChange={e => setFilters({ ...filters, category: e.target.value })}>
            <option value="">All categories</option>
            <option value="hardware">Hardware</option>
            <option value="software">Software</option>
            <option value="network">Network</option>
            <option value="email">Email</option>
            <option value="access">Access</option>
            <option value="printer">Printer</option>
            <option value="cybersecurity">Cybersecurity</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="card">
          <table>
            <thead>
              <tr><th>Ticket #</th><th>Title</th><th>Priority</th><th>Status</th><th>Submitted by</th><th>Assigned to</th><th>Assign</th></tr>
            </thead>
            <tbody>
              {tickets.map(t => (
                <tr key={t.id}>
                  <td onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer', color: '#1e3a5f', fontWeight: '600' }}>{t.ticket_number}</td>
                  <td onClick={() => navigate(`/tickets/${t.id}`)} style={{ cursor: 'pointer' }}>{t.title}</td>
                  <td><span className={`badge badge-${t.priority}`}>{t.priority}</span></td>
                  <td><span className={`badge badge-${t.status}`}>{t.status.replace('_', ' ')}</span></td>
                  <td>{t.created_by_name}</td>
                  <td>{t.assigned_to_name || <span style={{ color: '#94a3b8' }}>Unassigned</span>}</td>
                  <td>
                    <select onChange={e => { if (e.target.value) assign(t.id, e.target.value); }} defaultValue="" style={{ fontSize: '12px', padding: '4px 8px', borderRadius: '6px', border: '1px solid #e2e8f0' }} disabled={assigning === t.id}>
                      <option value="">Assign...</option>
                      {technicians.map(tech => <option key={tech.id} value={tech.id}>{tech.first_name} {tech.last_name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}