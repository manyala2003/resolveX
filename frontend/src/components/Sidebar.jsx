export default function Sidebar({ role, user, onLogout }) {
  const links = {
    employee: [
      { href: '/dashboard', label: 'Dashboard', icon: '📊' },
      { href: '/tickets/new', label: 'New Ticket', icon: '➕' },
      { href: '/tickets/mine', label: 'My Tickets', icon: '🎫' },
    ],
    technician: [
      { href: '/technician', label: 'Dashboard', icon: '📊' },
      { href: '/technician/assigned', label: 'My Tickets', icon: '🔧' },
      { href: '/technician/queue', label: 'Open Queue', icon: '📥' },
    ],
    admin: [
  { href: '/admin-dashboard', label: 'Dashboard', icon: '📊' },
  { href: '/admin/staff', label: 'Staff Records', icon: '🪪' },
  { href: '/admin/tickets', label: 'All Tickets', icon: '🎫' },
  { href: '/admin/users', label: 'Users', icon: '👥' },
  { href: '/admin/departments', label: 'Departments', icon: '🏢' },
  { href: '/admin/audit', label: 'Audit Logs', icon: '📋' },
],
  };

  const currentLinks = links[role] || [];
  const currentPath = window.location.pathname;

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <span style={{ color: '#60a5fa' }}>Resolve</span>X
      </div>
      <div style={{ padding: '0 20px 20px', borderBottom: '1px solid rgba(255,255,255,0.1)', marginBottom: '10px' }}>
        <p style={{ fontSize: '13px', fontWeight: '600' }}>{user?.first_name} {user?.last_name}</p>
        <p style={{ fontSize: '11px', color: '#94a3b8', textTransform: 'capitalize' }}>{role}</p>
      </div>
      {currentLinks.map(link => (
        <a key={link.href} href={link.href} className={'sidebar-link' + (currentPath === link.href ? ' active' : '')}>
          <span>{link.icon}</span> {link.label}
        </a>
      ))}
      <div style={{ marginTop: 'auto', padding: '0 20px' }}>
        <button onClick={onLogout} style={{
          width: '100%', padding: '10px', borderRadius: '8px',
          background: 'rgba(220,38,38,0.15)', color: '#fca5a5',
          border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '600',
        }}>
          🚪 Logout
        </button>
      </div>
    </div>
  );
}