import { useState, useEffect, useRef } from 'react';
import api from '../api/axios';

export default function NotificationCenter({ userId }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const fetchNotifications = async () => {
    try {
      // Poll for notifications — replace with WebSocket for real-time
      // For now we track unread count from local storage simulation
    } catch (e) {}
  };

  useEffect(() => {
    // WebSocket connection for real-time notifications
    const wsUrl = `ws://127.0.0.1:8000/ws/notifications/${userId}/`;
    let ws;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (e) => {
        const data = JSON.parse(e.data);
        setNotifications(prev => [data, ...prev].slice(0, 20));
        setUnread(prev => prev + 1);
      };
    } catch (e) {}

    return () => { if (ws) ws.close(); };
  }, [userId]);

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const markRead = () => { setUnread(0); };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button onClick={() => { setOpen(!open); markRead(); }} style={{
        position: 'relative', background: 'none', border: '1px solid var(--border)',
        borderRadius: '8px', padding: '8px 10px', cursor: 'pointer', fontSize: '16px',
        transition: 'all 0.15s', background: open ? '#f1f5f9' : 'white',
      }}>
        🔔
        {unread > 0 && (
          <span className="notif-badge">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', right: 0, top: 'calc(100% + 8px)',
          width: '320px', background: 'white', borderRadius: '12px',
          border: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)',
          zIndex: 200, animation: 'fadeIn 0.2s ease',
          maxHeight: '400px', overflow: 'auto',
        }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontWeight: '700', fontSize: '14px' }}>Notifications</p>
            {notifications.length > 0 && (
              <button onClick={() => setNotifications([])} style={{ fontSize: '11px', color: '#64748b', background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>
            )}
          </div>
          {notifications.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center' }}>
              <p style={{ fontSize: '24px', marginBottom: '8px' }}>🔕</p>
              <p style={{ color: '#64748b', fontSize: '13px' }}>No notifications yet</p>
            </div>
          ) : (
            notifications.map((n, i) => (
              <div key={i} style={{ padding: '12px 16px', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}
                onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                onMouseLeave={e => e.currentTarget.style.background = 'white'}>
                <p style={{ fontSize: '13px', color: '#0f172a', marginBottom: '2px' }}>{n.message || n.title}</p>
                <p style={{ fontSize: '11px', color: '#94a3b8' }}>{n.timestamp || 'Just now'}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}