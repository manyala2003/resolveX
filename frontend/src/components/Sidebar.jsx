import { useLocation } from 'react-router-dom';

export default function Sidebar({ role, user, onLogout }) {
  const location = useLocation();
  const path = location.pathname;

  const navGroups = {
    employee: [
      {
        label: 'Main',
        links: [
          { href: '/dashboard', label: 'Dashboard', icon: '📊' },
          { href: '/tickets/new', label: 'New Ticket', icon: '➕' },
          { href: '/tickets/mine', label: 'My Tickets', icon: '🎫' },
        ]
      },
      {
        label: 'Resources',
        links: [
          { href: '/knowledge', label: 'Knowledge Base', icon: '📚' },
        ]
      }
    ],
    technician: [
      {
        label: 'Main',
        links: [
          { href: '/technician', label: 'Dashboard', icon: '📊' },
          { href: '/technician/queue', label: 'Open Queue', icon: '📥' },
          { href: '/technician/assigned', label: 'My Tickets', icon: '🔧' },
        ]
      },
      {
        label: 'Resources',
        links: [
          { href: '/knowledge', label: 'Knowledge Base', icon: '📚' },
        ]
      }
    ],
    admin: [
      {
        label: 'Overview',
        links: [
          { href: '/admin-dashboard', label: 'Dashboard', icon: '📊' },
          { href: '/admin/tickets', label: 'All Tickets', icon: '🎫' },
        ]
      },
      {
        label: 'Management',
        links: [
          { href: '/admin/users', label: 'Users', icon: '👥' },
          { href: '/admin/departments', label: 'Departments', icon: '🏢' },
          { href: '/knowledge', label: 'Knowledge Base', icon: '📚' },
        ]
      },
      {
        label: 'System',
        links: [
          { href: '/admin/audit', label: 'Audit Logs', icon: '📋' },
        ]
      }
    ]
  };

  const groups = navGroups[role] || navGroups.employee;

  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div className="sidebar-logo-icon">R</div>
        <div>
          <p style={{ fontWeight: '700', fontSize: '15px' }}>ResolveX</p>
          <p style={{ fontSize: '10px', color: 'rgba(255,255,255,0.4)', textTransform: 'capitalize' }}>ICT Helpdesk</p>
        </div>
      </div>

      <div className="sidebar-user">
        <div className="sidebar-avatar">
          {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
        </div>
        <div style={{ overflow: 'hidden' }}>
          <p style={{ fontSize: '13px', fontWeight: '600', color: 'white', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
          </p>
          <p style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)', textTransform: 'capitalize' }}>{role}</p>
        </div>
      </div>

      <nav className="sidebar-nav">
        {groups.map((group, gi) => (
          <div key={gi}>
            <p className="sidebar-section-label">{group.label}</p>
            {group.links.map(link => (
              <a key={link.href} href={link.href} className={'sidebar-link' + (path === link.href ? ' active' : '')}>
                <span className="icon">{link.icon}</span>
                <span>{link.label}</span>
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <a href="/profile" className="sidebar-link" style={{ marginBottom: '4px' }}>
          <span className="icon">👤</span>
          <span>Profile</span>
        </a>
        <button onClick={onLogout} className="sidebar-link" style={{ width: '100%', border: 'none', background: 'none', color: 'rgba(255,100,100,0.8)', cursor: 'pointer' }}>
          <span className="icon" style={{ background: 'rgba(220,38,38,0.15)' }}>🚪</span>
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}