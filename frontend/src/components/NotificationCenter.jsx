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
        style={{ position: 'relative' }}
        title="Notifications"
      >
        <span style={{ fontSize: 16 }}>🔔</span>
        {unread > 0 && (
          <span className="n-badge">{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div style={{ position: 'absolute', right: 0, top: 'calc(100% + 6px)', width: 300, background: '#fff', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-lg)', zIndex: 200, animation: 'fade-up 0.15s ease' }}>
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ fontWeight: 700, fontSize: 13 }}>Notifications</p>
            {items.length > 0 && <button onClick={() => setItems([])} style={{ fontSize: 11, color: 'var(--text-3)', background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>}
          </div>
          <div style={{ maxHeight: 340, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div style={{ padding: '28px 16px', textAlign: 'center' }}>
                <p style={{ fontSize: 22, marginBottom: 6 }}>🔕</p>
                <p style={{ fontSize: 12, color: 'var(--text-3)' }}>No notifications</p>
              </div>
            ) : items.map((n, i) => (
              <div key={i} style={{ padding: '10px 16px', borderBottom: '1px solid #F8FAFC', fontSize: 13 }}>
                <p style={{ color: 'var(--text-1)', marginBottom: 2 }}>{n.message || n.title || 'Update'}</p>
                <p style={{ fontSize: 11, color: 'var(--text-3)' }}>{n.ts}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}