import { useLocation } from 'react-router-dom';

export default function Sidebar({ role, user, onLogout }) {
  const { pathname } = useLocation();

  const nav = {
    employee: [
      { label: 'Main', links: [
        { href: '/dashboard', icon: '▦', label: 'Dashboard' },
        { href: '/tickets/new', icon: '+', label: 'New Ticket' },
        { href: '/tickets/mine', icon: '≡', label: 'My Tickets' },
      ]},
      { label: 'Help', links: [
        { href: '/knowledge', icon: '◈', label: 'Knowledge Base' },
      ]},
    ],
    technician: [
      { label: 'Main', links: [
        { href: '/technician', icon: '▦', label: 'Dashboard' },
        { href: '/technician/queue', icon: '↓', label: 'Open Queue' },
        { href: '/technician/assigned', icon: '≡', label: 'My Tickets' },
      ]},
      { label: 'Help', links: [
        { href: '/knowledge', icon: '◈', label: 'Knowledge Base' },
      ]},
    ],
    admin: [
      { label: 'Overview', links: [
        { href: '/admin-dashboard', icon: '▦', label: 'Dashboard' },
        { href: '/admin/tickets', icon: '≡', label: 'All Tickets' },
      ]},
      { label: 'Manage', links: [
        { href: '/admin/users', icon: '⊕', label: 'Users' },
        { href: '/admin/departments', icon: '◫', label: 'Departments' },
        { href: '/knowledge', icon: '◈', label: 'Knowledge Base' },
      ]},
      { label: 'System', links: [
        { href: '/admin/audit', icon: '◷', label: 'Audit Logs' },
      ]},
    ],
  };

  const groups = nav[role] || nav.employee;
  const name = user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username || '—';
  const initial = name[0]?.toUpperCase() || 'U';

  return (
    <aside className="sidebar">
      <div className="s-logo">
        <div className="s-logo-mark">Rx</div>
        <div className="s-logo-text">
          <p>ResolveX</p>
          <p>ICT Helpdesk</p>
        </div>
      </div>

      <div className="s-user">
        <div className="s-avatar">{initial}</div>
        <div className="s-user-info" style={{ overflow: 'hidden' }}>
          <p className="truncate">{name}</p>
          <p style={{ textTransform: 'capitalize' }}>{role}</p>
        </div>
      </div>

      <nav className="s-nav">
        {groups.map((g, gi) => (
          <div key={gi}>
            <p className="s-group-label">{g.label}</p>
            {g.links.map(link => (
              <a key={link.href} href={link.href}
                className={'s-link' + (pathname === link.href ? ' active' : '')}>
                <span className="s-icon" style={{ fontFamily: 'monospace', fontSize: '14px', fontWeight: '700' }}>{link.icon}</span>
                {link.label}
              </a>
            ))}
          </div>
        ))}
      </nav>

      <div className="s-footer">
        <a href="/profile" className="s-link">
          <span className="s-icon">◉</span>Profile
        </a>
        <button onClick={onLogout} className="s-link" style={{ color: 'rgba(239,68,68,0.7)' }}>
          <span className="s-icon">←</span>Sign out
        </button>
      </div>
    </aside>
  );
}