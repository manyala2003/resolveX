import { useState, useEffect, useRef } from 'react';

export default function NotificationCenter({ userId }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  useEffect(() => {
    if (!userId) return;
    let ws;
    try {
      ws = new WebSocket(`ws://127.0.0.1:8000/ws/notifications/${userId}/`);
      ws.onmessage = e => {
        const d = JSON.parse(e.data);
        setItems(p => [{ ...d, ts: new Date().toLocaleTimeString() }, ...p].slice(0, 30));
        setUnread(p => p + 1);
      };
    } catch (_) {}
    return () => ws?.close();
  }, [userId]);

  useEffect(() => {
    const fn = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => { setOpen(o => !o); setUnread(0); }}
        className="btn btn-ghost btn-icon"
        style={{ position: 'relative', fontSize: 15 }}
        title="Notifications"
      >
        ◎
        {unread > 0 && <span className="n-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', width: 320, background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-xl)', zIndex: 200, animation: 'scale-in 0.15s ease' }}>
          <div style={{ padding: '13px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontSize: 13, fontWeight: 600 }}>Notifications</p>
            {items.length > 0 && (
              <button onClick={() => setItems([])} style={{ fontSize: 11, color: 'var(--text-3)', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font)' }}>
                Clear all
              </button>
            )}
          </div>
          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>No notifications</p>
              </div>
            ) : items.map((n, i) => (
              <div key={i} style={{ padding: '10px 16px', borderBottom: '1px solid var(--border)', transition: 'background var(--t)', cursor: 'default' }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <p style={{ fontSize: 12.5, color: 'var(--text-1)', marginBottom: 3 }}>{n.message || 'Update'}</p>
                <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>{n.ts}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}