import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function TechnicianRemote() {
  const [user, setUser] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [history, setHistory] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | connecting | active
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [controlEnabled, setControlEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const wsRef = useRef(null);
  const pcRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const timerRef = useRef(null);
  const chatBottomRef = useRef(null);
  const overlayRef = useRef(null);

  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, s, h] = await Promise.all([
          api.get('/auth/me/'),
          api.get('/remote/sessions/'),
          api.get('/remote/sessions/history/'),
        ]);
        if (!['technician','admin'].includes(u.data.role)) { navigate('/dashboard'); return; }
        setUser(u.data);
        setSessions(s.data);
        setHistory(h.data.slice(0, 10));
      } catch (_) { navigate('/login'); }
      finally { setLoading(false); }
    })();

    // Listen for new session requests via tickets WebSocket
    let ws;
    try {
      ws = new WebSocket('ws://127.0.0.1:8000/ws/tickets/');
      ws.onmessage = e => {
        const d = JSON.parse(e.data);
        if (d.type === 'remote_session_request') {
          toast?.info(`New remote support request from ${d.employee_name}`);
          loadSessions();
        }
      };
    } catch (_) {}

    const poll = setInterval(loadSessions, 15000);
    return () => { ws?.close(); clearInterval(poll); clearInterval(timerRef.current); };
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (status === 'active') {
      timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [status]);

  const formatTime = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

  const loadSessions = async () => {
    try {
      const [s, h] = await Promise.all([api.get('/remote/sessions/'), api.get('/remote/sessions/history/')]);
      setSessions(s.data);
      setHistory(h.data.slice(0, 10));
    } catch (_) {}
  };

  const acceptSession = async (session) => {
    setStatus('connecting');
    try {
      const res = await api.patch(`/remote/sessions/${session.session_id}/accept/`);
      setActiveSession(res.data);
      connectWS(session.session_id);
      toast?.success('Session accepted — waiting for screen share…');
    } catch (_) {
      toast?.error('Failed to accept session.');
      setStatus('idle');
    }
  };

  const declineSession = async (session) => {
    try {
      await api.patch(`/remote/sessions/${session.session_id}/decline/`);
      toast?.info('Session declined');
      loadSessions();
    } catch (_) {}
  };

  const connectWS = (sessionId) => {
    const ws = new WebSocket(`ws://127.0.0.1:8000/ws/remote/${sessionId}/`);
    wsRef.current = ws;

    ws.onmessage = async (e) => {
      const data = JSON.parse(e.data);

      if (data.type === 'webrtc_offer') {
        await handleOffer(data.sdp, sessionId);
        setStatus('active');
      }

      if (data.type === 'webrtc_ice') {
        try { await pcRef.current?.addIceCandidate(new RTCIceCandidate(data.candidate)); } catch (_) {}
      }

      if (data.type === 'grant_control') {
        setControlEnabled(true);
        toast?.success('Remote control granted by employee');
      }

      if (data.type === 'revoke_control') {
        setControlEnabled(false);
        toast?.warning('Remote control revoked by employee');
      }

      if (data.type === 'session_ended') {
        handleSessionEnded();
      }

      if (data.type === 'chat_message') {
        setMessages(p => [...p, { sender: data.sender_name, message: data.message, ts: new Date().toLocaleTimeString() }]);
      }
    };
  };

  const handleOffer = async (sdp, sessionId) => {
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });
    pcRef.current = pc;

    pc.ontrack = (e) => {
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = e.streams[0];
      }
    };

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        wsRef.current?.send(JSON.stringify({ type: 'webrtc_ice', candidate: e.candidate }));
      }
    };

    await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    wsRef.current?.send(JSON.stringify({ type: 'webrtc_answer', sdp: answer }));
  };

  const endSession = async () => {
    if (!activeSession) return;
    try { await api.patch(`/remote/sessions/${activeSession.session_id}/end/`); } catch (_) {}
    cleanup();
  };

  const handleSessionEnded = () => {
    toast?.info('Employee ended the session');
    cleanup();
    loadSessions();
  };

  const cleanup = () => {
    pcRef.current?.close();
    wsRef.current?.close();
    clearInterval(timerRef.current);
    setStatus('idle');
    setActiveSession(null);
    setControlEnabled(false);
    setMessages([]);
    setElapsed(0);
    loadSessions();
  };

  // Send mouse events from overlay to employee via WebSocket
  const handleOverlayMouse = (e) => {
    if (!controlEnabled || !overlayRef.current) return;
    const rect = overlayRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    wsRef.current?.send(JSON.stringify({
      type: e.type === 'mousemove' ? 'mouse_move' : 'mouse_click',
      x, y,
      targetWidth: rect.width,
      targetHeight: rect.height,
      button: e.button || 0,
    }));
  };

  const handleOverlayScroll = (e) => {
    if (!controlEnabled) return;
    wsRef.current?.send(JSON.stringify({ type: 'mouse_scroll', deltaY: e.deltaY }));
  };

  const handleOverlayKey = (e) => {
    if (!controlEnabled) return;
    wsRef.current?.send(JSON.stringify({
      type: e.type === 'keydown' ? 'key_down' : 'key_up',
      key: e.key,
      code: e.code,
      modifiers: { ctrl: e.ctrlKey, shift: e.shiftKey, alt: e.altKey },
    }));
  };

  const sendChat = () => {
    if (!chatInput.trim()) return;
    wsRef.current?.send(JSON.stringify({
      type: 'chat_message',
      message: chatInput,
      sender_name: user?.first_name || user?.username,
      sender_role: 'technician',
    }));
    setMessages(p => [...p, { sender: 'You', message: chatInput, ts: new Date().toLocaleTimeString(), self: true }]);
    setChatInput('');
  };

  const requestControl = () => {
    wsRef.current?.send(JSON.stringify({ type: 'request_control' }));
    toast?.info('Control request sent to employee');
  };

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="technician" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <Spinner size={32} color="var(--amber)" />
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Remote Support</p>
            <p className="topbar-sub">
              {status === 'active' ? `Active session — ${formatTime(elapsed)}` : `${sessions.filter(s => s.status === 'pending').length} pending request(s)`}
            </p>
          </div>
          {status === 'active' && (
            <div className="topbar-right">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', background: 'var(--green-bg)', borderRadius: 'var(--r-sm)', border: '1px solid var(--green-border)' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', animation: 'pulse-dot 1.5s ease infinite' }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>{formatTime(elapsed)}</span>
              </div>
              <button onClick={endSession} className="btn btn-danger btn-sm">End session</button>
            </div>
          )}
        </div>

        <div className="page">
          {/* ── IDLE — pending sessions ── */}
          {status === 'idle' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16 }}>
              <div>
                {/* Pending requests */}
                <div className="card" style={{ overflow: 'hidden', marginBottom: 16 }}>
                  <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <p style={{ fontSize: 13, fontWeight: 600 }}>Pending requests</p>
                    <button onClick={loadSessions} className="btn btn-ghost btn-sm">Refresh</button>
                  </div>
                  {sessions.filter(s => s.status === 'pending').length === 0 ? (
                    <div style={{ padding: '32px 16px', textAlign: 'center' }}>
                      <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No pending requests right now.</p>
                    </div>
                  ) : sessions.filter(s => s.status === 'pending').map(s => (
                    <div key={s.session_id} style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{s.employee_name}</p>
                        <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                          {s.ticket_number ? `Ticket: ${s.ticket_number}` : 'General support'}
                          {' · '}{new Date(s.created_at).toLocaleTimeString()}
                        </p>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => acceptSession(s)} className="btn btn-amber btn-sm">Accept</button>
                        <button onClick={() => declineSession(s)} className="btn btn-ghost btn-sm" style={{ color: 'var(--red)' }}>Decline</button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Active sessions from others */}
                {sessions.filter(s => s.status === 'active' && s.technician !== user?.id).length > 0 && (
                  <div className="card" style={{ overflow: 'hidden', marginBottom: 16 }}>
                    <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                      <p style={{ fontSize: 13, fontWeight: 600 }}>Sessions handled by others</p>
                    </div>
                    {sessions.filter(s => s.status === 'active').map(s => (
                      <div key={s.session_id} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 500 }}>{s.employee_name}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>With {s.technician_name}</p>
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--green)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>● active</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Session history */}
              <div className="card" style={{ overflow: 'hidden' }}>
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>Recent sessions</p>
                </div>
                {history.length === 0 ? (
                  <div style={{ padding: '24px 16px', textAlign: 'center' }}>
                    <p style={{ fontSize: 12, color: 'var(--text-3)' }}>No history yet</p>
                  </div>
                ) : history.map(s => (
                  <div key={s.session_id} style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
                    <p style={{ fontSize: 12.5, fontWeight: 500, marginBottom: 2 }}>{s.employee_name}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
                      {Math.floor(s.duration_seconds / 60)}m · {new Date(s.ended_at).toLocaleDateString()}
                    </p>
                    {s.ticket_number && (
                      <p style={{ fontSize: 10, color: 'var(--amber)', fontFamily: 'var(--font-mono)' }}>{s.ticket_number}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── CONNECTING ── */}
          {status === 'connecting' && (
            <div style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
              <div className="card" style={{ padding: '40px 28px' }}>
                <Spinner size={36} color="var(--amber)" />
                <p style={{ fontSize: 15, fontWeight: 600, marginTop: 20, marginBottom: 8 }}>Waiting for screen share…</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)' }}>
                  Session accepted. The employee needs to approve the screen sharing prompt in their browser.
                </p>
              </div>
            </div>
          )}

          {/* ── ACTIVE ── */}
          {status === 'active' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, height: 'calc(100vh - 140px)' }}>
              {/* Screen view */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* Controls */}
                <div className="card-accent accent-green" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>
                    Viewing: {activeSession?.employee_name}
                    {activeSession?.ticket_number && <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--amber)', marginLeft: 8, fontSize: 11 }}>{activeSession.ticket_number}</span>}
                  </p>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!controlEnabled && (
                      <button onClick={requestControl} className="btn btn-ghost btn-sm">🖱️ Request control</button>
                    )}
                    {controlEnabled && (
                      <span style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>● Control active</span>
                    )}
                    <button onClick={endSession} className="btn btn-danger btn-sm">End</button>
                  </div>
                </div>

                {/* Remote screen */}
                <div
                  ref={overlayRef}
                  style={{ flex: 1, background: 'var(--black)', borderRadius: 'var(--r-lg)', overflow: 'hidden', position: 'relative', cursor: controlEnabled ? 'crosshair' : 'default' }}
                  onMouseMove={handleOverlayMouse}
                  onClick={handleOverlayMouse}
                  onContextMenu={e => { e.preventDefault(); handleOverlayMouse(e); }}
                  onWheel={handleOverlayScroll}
                  onKeyDown={handleOverlayKey}
                  onKeyUp={handleOverlayKey}
                  tabIndex={0}
                >
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                  {!remoteVideoRef.current?.srcObject && (
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12 }}>
                      <Spinner size={32} color="#fff" />
                      <p style={{ color: 'rgba(255,255,255,0.5)', fontSize: 13 }}>Waiting for screen stream…</p>
                    </div>
                  )}
                  {controlEnabled && (
                    <div style={{ position: 'absolute', top: 10, left: 10, background: 'rgba(245,158,11,0.9)', padding: '3px 10px', borderRadius: 4, fontSize: 11, fontWeight: 700, color: '#000', fontFamily: 'var(--font-mono)' }}>
                      CONTROL ACTIVE — click & type to interact
                    </div>
                  )}
                </div>
              </div>

              {/* Chat */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
                  <p style={{ fontSize: 13, fontWeight: 600 }}>Session chat</p>
                </div>
                <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface)' }}>
                  {messages.length === 0 && (
                    <p style={{ fontSize: 12, color: 'var(--text-3)', textAlign: 'center', marginTop: 20 }}>No messages yet</p>
                  )}
                  {messages.map((m, i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: m.self ? 'flex-end' : 'flex-start' }}>
                      <p style={{ fontSize: 10, color: 'var(--text-3)', marginBottom: 3, fontFamily: 'var(--font-mono)' }}>{m.sender} · {m.ts}</p>
                      <div style={{ maxWidth: '85%', padding: '8px 11px', borderRadius: 'var(--r-sm)', background: m.self ? 'var(--amber)' : 'var(--card)', color: m.self ? 'var(--black)' : 'var(--text-1)', fontSize: 13, border: m.self ? 'none' : '1px solid var(--border)' }}>
                        {m.message}
                      </div>
                    </div>
                  ))}
                  <div ref={chatBottomRef} />
                </div>
                <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'flex', gap: 7 }}>
                  <input className="input-field" placeholder="Type a message…" value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') sendChat(); }} style={{ flex: 1, fontSize: 12 }} />
                  <button onClick={sendChat} disabled={!chatInput.trim()} className="btn btn-amber btn-sm">↑</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}