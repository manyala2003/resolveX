import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api/axios';

const NAV = {
  employee: [
    { section: 'Workspace', links: [
      { href: '/dashboard', icon: '⊞', label: 'Dashboard' },
      { href: '/tickets/new', icon: '＋', label: 'New Ticket' },
      { href: '/tickets/mine', icon: '≡', label: 'My Tickets' },
    ]},
    { section: 'Resources', links: [
      { href: '/knowledge', icon: '◫', label: 'Knowledge Base' },
      { href: '/announcements', icon: '◈', label: 'Announcements', tip: 'System updates & notices' },
      { href: '/remote-support', icon: '⬡', label: 'Remote Support', tip: 'Request live screen help' },
    ]},
  ],
  technician: [
    { section: 'Workspace', links: [
      { href: '/technician', icon: '⊞', label: 'Dashboard' },
      { href: '/technician/queue', icon: '↓', label: 'Open Queue' },
      { href: '/technician/assigned', icon: '≡', label: 'My Tickets' },
      { href: '/technician/remote', icon: '⬡', label: 'Remote Sessions', tip: 'Manage support sessions' },
    ]},
    { section: 'Resources', links: [
      { href: '/knowledge', icon: '◫', label: 'Knowledge Base' },
      { href: '/announcements', icon: '◈', label: 'Announcements', tip: 'System updates & notices' },
    ]},
  ],
  admin: [
    { section: 'Overview', links: [
      { href: '/admin-dashboard', icon: '⊞', label: 'Dashboard' },
      { href: '/admin/tickets', icon: '≡', label: 'All Tickets' },
      { href: '/admin/analytics', icon: '◈', label: 'AI Analytics' },
    ]},
    { section: 'Manage', links: [
      { href: '/admin/users', icon: '○', label: 'Users' },
      { href: '/admin/departments', icon: '◻', label: 'Departments' },
      { href: '/knowledge', icon: '◫', label: 'Knowledge Base' },
      { href: '/announcements', icon: '◈', label: 'Announcements', tip: 'Post & manage announcements' },
    ]},
    { section: 'System', links: [
      { href: '/admin/audit', icon: '◷', label: 'Audit Logs' },
    ]},
  ],
};

function ThemeToggle({ collapsed }) {
  const [dark, setDark] = useState(localStorage.getItem('theme') === 'dark');

  const toggle = async () => {
    const next = dark ? 'light' : 'dark';
    setDark(!dark);
    localStorage.setItem('theme', next);
    document.documentElement.setAttribute('data-theme', next);
    try { await api.patch('/auth/me/theme/', { theme: next }); } catch (_) {}
  };

  return (
    <button onClick={toggle} className="sidebar-link" style={{ width: '100%', border: 'none', cursor: 'pointer' }} title={collapsed ? (dark ? 'Light mode' : 'Dark mode') : ''}>
      <span className="sidebar-link-icon" style={{ fontSize: 13 }}>{dark ? '○' : '●'}</span>
      {!collapsed && <span className="sidebar-link-label" style={{ fontSize: 12 }}>{dark ? 'Light mode' : 'Dark mode'}</span>}
    </button>
  );
}

export default function Sidebar({ role, user, onLogout }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sb') === '1');

  const toggle = () => {
    setCollapsed(c => {
      const next = !c;
      localStorage.setItem('sb', next ? '1' : '0');
      return next;
    });
  };

  const w = collapsed ? 64 : 240;
  const name = user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username || '—';
  const initial = name[0]?.toUpperCase() || 'U';
  const groups = NAV[role] || NAV.employee;

  return (
    <>
      <style>{`
        .sidebar { width: ${w}px !important; }
        .main-content { margin-left: ${w}px !important; }
        .sidebar-toggle { left: ${w - 10}px !important; }
        .sidebar-brand-text { opacity: ${collapsed ? 0 : 1}; width: ${collapsed ? 0 : 'auto'}; pointer-events: ${collapsed ? 'none' : 'auto'}; }
        .sidebar-user-info { opacity: ${collapsed ? 0 : 1}; width: ${collapsed ? 0 : 'auto'}; pointer-events: ${collapsed ? 'none' : 'auto'}; }
        .sidebar-section-label { opacity: ${collapsed ? 0 : 1}; height: ${collapsed ? 0 : 'auto'}; padding: ${collapsed ? 0 : '10px 8px 4px'}; pointer-events: ${collapsed ? 'none' : 'auto'}; }
        .sidebar-link-label { opacity: ${collapsed ? 0 : 1}; width: ${collapsed ? 0 : 'auto'}; pointer-events: ${collapsed ? 'none' : 'auto'}; }
        .sidebar-link { justify-content: ${collapsed ? 'center' : 'flex-start'}; }
        .sidebar-brand { justify-content: ${collapsed ? 'center' : 'flex-start'}; }
        .sidebar-user { justify-content: ${collapsed ? 'center' : 'flex-start'}; }
      `}</style>

      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">Rx</div>
          <div className="sidebar-brand-text">
            <p className="sidebar-brand-name">ResolveX</p>
            <p className="sidebar-brand-sub">KPLC · ICT Helpdesk</p>
          </div>
        </div>

        <div className="sidebar-user">
          <div className="sidebar-avatar" title={name}>{initial}</div>
          <div className="sidebar-user-info">
            <p className="sidebar-user-name truncate" style={{ maxWidth: 140 }}>{name}</p>
            <p className="sidebar-user-role">{role}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {groups.map((g, gi) => (
            <div key={gi}>
              <p className="sidebar-section-label">{g.section}</p>
              {g.links.map(link => {
                const active = pathname === link.href;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    className={`sidebar-link${active ? ' active' : ''}`}
                    title={collapsed ? (link.tip || link.label) : ''}
                  >
                    <span className="sidebar-link-icon">{link.icon}</span>
                    <span className="sidebar-link-label">{link.label}</span>
                  </a>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <ThemeToggle collapsed={collapsed} />
          <a href="/profile" className={`sidebar-link${pathname === '/profile' ? ' active' : ''}`} title={collapsed ? 'Profile' : ''}>
            <span className="sidebar-link-icon" style={{ fontSize: 13 }}>◉</span>
            <span className="sidebar-link-label">Profile</span>
          </a>
          <button
            onClick={onLogout}
            className="sidebar-link"
            title={collapsed ? 'Sign out' : ''}
            style={{ width: '100%', border: 'none', cursor: 'pointer', color: 'rgba(239,68,68,0.6)' }}
          >
            <span className="sidebar-link-icon" style={{ fontSize: 13 }}>←</span>
            <span className="sidebar-link-label">Sign out</span>
          </button>
        </div>
      </aside>

      <button
        className="sidebar-toggle"
        onClick={toggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {collapsed ? '›' : '‹'}
      </button>
    </>
  );
}