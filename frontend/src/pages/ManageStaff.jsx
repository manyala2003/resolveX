import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import api from '../api/axios';

export default function ManageStaff() {
  const [user, setUser] = useState(null);
  const [records, setRecords] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ staff_number: '', official_email: '', first_name: '', last_name: '', role: 'employee', department: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const fetchData = async () => {
    try {
      const [userRes, recordsRes, deptRes] = await Promise.all([
        api.get('/auth/me/'),
        api.get('/auth/staff-records/'),
        api.get('/departments/'),
      ]);
      setUser(userRes.data);
      setRecords(recordsRes.data);
      setDepartments(deptRes.data);
    } catch (err) { navigate('/login'); }
  };

  useEffect(() => { fetchData(); }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.location.href = '/login';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    try {
      await api.post('/auth/staff-records/', form);
      setSuccess('Staff record added. They can now activate their account.');
      setForm({ staff_number: '', official_email: '', first_name: '', last_name: '', role: 'employee', department: '' });
      setShowForm(false);
      fetchData();
    } catch (err) {
      setError('Failed to add record. Staff number may already exist.');
    }
  };

  return (
    <div className="app-shell">
      <Sidebar role="admin" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <h1 style={{ fontSize: '22px', fontWeight: '700' }}>Manage Staff Records</h1>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary">{showForm ? '✕ Cancel' : '+ Add Staff'}</button>
        </div>

        {success && <div style={{ background: '#dcfce7', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#15803d', marginBottom: '14px' }}>✅ {success}</div>}
        {error && <div style={{ background: '#fee2e2', borderRadius: '8px', padding: '10px', fontSize: '13px', color: '#b91c1c', marginBottom: '14px' }}>⚠️ {error}</div>}

        {showForm && (
          <div className="card" style={{ marginBottom: '20px', maxWidth: '500px' }}>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <input className="input-field" placeholder="First name" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} required />
                <input className="input-field" placeholder="Last name" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} required />
              </div>
              <input className="input-field" placeholder="Staff number e.g. KPLC-2391" value={form.staff_number} onChange={e => setForm({ ...form, staff_number: e.target.value })} required />
              <input className="input-field" type="email" placeholder="Official email" value={form.official_email} onChange={e => setForm({ ...form, official_email: e.target.value })} required />
              <select className="input-field" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="employee">Employee</option>
                <option value="technician">ICT Technician</option>
                <option value="admin">Administrator</option>
              </select>
              <select className="input-field" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
                <option value="">No department yet</option>
                {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <button type="submit" className="btn-primary">Add Staff Record →</button>
            </form>
          </div>
        )}

        <div className="card">
          <table>
            <thead>
              <tr><th>Staff #</th><th>Name</th><th>Email</th><th>Role</th><th>Department</th><th>Status</th></tr>
            </thead>
            <tbody>
              {records.map(r => (
                <tr key={r.id}>
                  <td>{r.staff_number}</td>
                  <td>{r.first_name} {r.last_name}</td>
                  <td>{r.official_email}</td>
                  <td style={{ textTransform: 'capitalize' }}>{r.role}</td>
                  <td>{r.department_name || '—'}</td>
                  <td>{r.is_activated ? <span className="badge badge-resolved">Activated</span> : <span className="badge badge-assigned">Pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}