import { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import api from '../api/axios';

export default function RemoteSupport() {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | requesting | waiting | active | ended
  const [controlGranted, setControlGranted] = useState(false);
  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [recording, setRecording] = useState(false);
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState('');
  const [loading, setLoading] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  const wsRef = useRef(null);
  const pcRef = useRef(null); // RTCPeerConnection
  const localStreamRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const timerRef = useRef(null);
  const chatBottomRef = useRef(null);
  const iceCandidateQueueRef = useRef([]);

  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  useEffect(() => {
    const t = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', t);
    (async () => {
      try {
        const [u, tk] = await Promise.all([api.get('/auth/me/'), api.get('/tickets/mine/')]);
        setUser(u.data);
        setTickets(tk.data.filter(t => !['resolved','closed'].includes(t.status)));
      } catch (_) { navigate('/login'); }
      finally { setLoading(false); }
    })();
    return () => cleanup();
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

  const cleanup = () => {
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    pcRef.current?.close();
    wsRef.current?.close();
    clearInterval(timerRef.current);
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  const formatTime = (s) => `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;

  const requestSession = async () => {
    setStatus('requesting');
    try {
      const res = await api.post('/remote/request/', { ticket_id: selectedTicket || undefined });
      const sess = res.data;
      setSession(sess);
      setStatus('waiting');
      connectWS(sess.session_id);
      toast?.info('Session requested. Waiting for a technician to accept…');
    } catch (_) {
      toast?.error('Failed to request session.');
      setStatus('idle');
    }
  };

const connectWS = (sessionId) => {
  const ws = new WebSocket(`ws://127.0.0.1:8000/ws/remote/${sessionId}/`);
  wsRef.current = ws;

  ws.onopen = () => {
    console.log('Employee WS connected to session', sessionId);
  };

  ws.onmessage = async (e) => {
    const data = JSON.parse(e.data);
    console.log('Employee received:', data.type);

    if (data.type === 'session_accepted') {
      setStatus('active');
      toast?.success(`${data.technician_name} has joined your session`);
    }

    // Technician joined the WS room — now start screen share
    if (data.type === 'peer_joined') {
      console.log('Technician connected to WS — starting screen share');
      await startScreenShare(sessionId);
    }

    if (data.type === 'session_declined') {
      setStatus('idle');
      toast?.error('Session was declined.');
      cleanup();
    }

    if (data.type === 'session_ended' || data.type === 'peer_left') {
      if (status === 'active') handleSessionEnded();
    }

    if (data.type === 'webrtc_answer') {
      console.log('Got WebRTC answer');
      try {
        await pcRef.current?.setRemoteDescription(new RTCSessionDescription(data.sdp));
      } catch (err) { console.error('setRemoteDescription error:', err); }
    }

    if (data.type === 'webrtc_ice') {
      try {
        if (pcRef.current?.remoteDescription) {
          await pcRef.current?.addIceCandidate(new RTCIceCandidate(data.candidate));
        }
      } catch (err) { console.error('ICE error:', err); }
    }

    if (data.type === 'grant_control') {
      setControlGranted(true);
      toast?.info('Remote control granted to technician');
    }

    if (data.type === 'revoke_control') {
      setControlGranted(false);
      toast?.info('Remote control revoked');
    }

    if (data.type === 'request_control') {
      toast?.warning('Technician is requesting remote control. Click "Grant control" to allow.');
    }

    if (data.type === 'mouse_move' && controlGranted) {
      simulateMouseMove(data.x, data.y, data.targetWidth, data.targetHeight);
    }

    if (data.type === 'mouse_click' && controlGranted) {
      simulateMouseClick(data.x, data.y, data.targetWidth, data.targetHeight, data.button);
    }

    if (data.type === 'key_down' && controlGranted) {
      simulateKeyEvent('keydown', data.key, data.code, data.modifiers);
    }

    if (data.type === 'chat_message') {
      setMessages(p => [...p, {
        sender: data.sender_name,
        message: data.message,
        ts: new Date().toLocaleTimeString(),
        role: data.sender_role,
      }]);
    }
  };

  ws.onerror = (err) => {
    console.error('Employee WS error:', err);
    toast?.error('Connection error.');
  };

  ws.onclose = () => console.log('Employee WS closed');
};

 const startScreenShare = async (sessionId) => {
  // Don't start if already sharing
  if (localStreamRef.current) return;

  try {
    console.log('Requesting screen share...');
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { cursor: 'always', frameRate: 15, width: 1280, height: 720 },
      audio: false,
    });
    localStreamRef.current = stream;
    console.log('Got screen stream, setting up WebRTC...');

    startRecording(stream);

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
      ]
    });
    pcRef.current = pc;

    stream.getTracks().forEach(track => {
      console.log('Adding track:', track.kind);
      pc.addTrack(track, stream);
    });

    // Collect all ICE candidates first (trickle ICE)
    const iceCandidates = [];
    pc.onicecandidate = (e) => {
      if (e.candidate) {
        iceCandidates.push(e.candidate);
      } else {
        // ICE gathering complete — send all candidates
        console.log('ICE gathering complete, sending', iceCandidates.length, 'candidates');
        iceCandidates.forEach(candidate => {
          wsRef.current?.send(JSON.stringify({ type: 'webrtc_ice', candidate }));
        });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log('PC connection state:', pc.connectionState);
      if (pc.connectionState === 'connected') {
        setStatus('active');
      }
      if (pc.connectionState === 'failed') {
        toast?.error('WebRTC connection failed. Try again.');
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log('ICE connection state:', pc.iceConnectionState);
    };

    const offer = await pc.createOffer({
      offerToReceiveAudio: false,
      offerToReceiveVideo: false,
    });
    await pc.setLocalDescription(offer);
    console.log('Sending WebRTC offer...');
    wsRef.current?.send(JSON.stringify({ type: 'webrtc_offer', sdp: offer }));

    stream.getVideoTracks()[0].onended = () => {
      console.log('Screen share stopped by user');
      endSession();
    };

  } catch (err) {
    console.error('Screen share error:', err);
    if (err.name === 'NotAllowedError') {
      toast?.error('You need to allow screen sharing to start the session.');
    } else {
      toast?.error('Failed to start screen sharing: ' + err.message);
    }
    endSession();
  }
};

  const startRecording = (stream) => {
    recordedChunksRef.current = [];
    const mr = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    mr.ondataavailable = (e) => { if (e.data.size > 0) recordedChunksRef.current.push(e.data); };
    mr.start(1000);
    mediaRecorderRef.current = mr;
    setRecording(true);
  };

  const stopRecordingAndUpload = async (sessionId) => {
    return new Promise((resolve) => {
      const mr = mediaRecorderRef.current;
      if (!mr || mr.state === 'inactive') { resolve(); return; }
      mr.onstop = async () => {
        try {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          if (blob.size > 0) {
            const fd = new FormData();
            fd.append('recording', blob, `session_${sessionId}.webm`);
            await api.post(`/remote/sessions/${sessionId}/recording/`, fd, {
              headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast?.info('Session recording saved to ticket');
          }
        } catch (_) {}
        resolve();
      };
      mr.stop();
    });
  };

  const endSession = async () => {
    if (!session) return;
    setStatus('ended');
    try {
      await api.patch(`/remote/sessions/${session.session_id}/end/`);
      await stopRecordingAndUpload(session.session_id);
    } catch (_) {}
    cleanup();
    setRecording(false);
  };

  const handleSessionEnded = async () => {
    setStatus('ended');
    await stopRecordingAndUpload(session?.session_id);
    cleanup();
    setRecording(false);
    toast?.info('Session ended by technician');
  };

  const toggleControl = () => {
    const msg = controlGranted
      ? { type: 'revoke_control' }
      : { type: 'grant_control' };
    wsRef.current?.send(JSON.stringify(msg));
    setControlGranted(!controlGranted);
  };

  const sendChat = () => {
    if (!chatInput.trim()) return;
    wsRef.current?.send(JSON.stringify({
      type: 'chat_message',
      message: chatInput,
      sender_name: user?.first_name || user?.username,
      sender_role: 'employee',
    }));
    setMessages(p => [...p, { sender: 'You', message: chatInput, ts: new Date().toLocaleTimeString(), self: true }]);
    setChatInput('');
  };

  // Simulate mouse and keyboard events on this browser
  const simulateMouseMove = (x, y, tw, th) => {
    const el = document.elementFromPoint((x / tw) * window.innerWidth, (y / th) * window.innerHeight);
    if (el) el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: (x / tw) * window.innerWidth, clientY: (y / th) * window.innerHeight }));
  };

  const simulateMouseClick = (x, y, tw, th, button = 0) => {
    const cx = (x / tw) * window.innerWidth;
    const cy = (y / th) * window.innerHeight;
    const el = document.elementFromPoint(cx, cy);
    if (el) {
      el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: cx, clientY: cy, button }));
      el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: cx, clientY: cy, button }));
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: cx, clientY: cy, button }));
    }
  };

  const simulateKeyEvent = (type, key, code, modifiers = {}) => {
    document.activeElement?.dispatchEvent(new KeyboardEvent(type, {
      bubbles: true, key, code,
      ctrlKey: modifiers.ctrl, shiftKey: modifiers.shift, altKey: modifiers.alt,
    }));
  };

  if (loading) return (
    <div className="app-shell">
      <Sidebar role="employee" user={null} onLogout={logout} />
      <div className="main-content" style={{ marginLeft: 240, display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <Spinner size={32} color="var(--amber)" />
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      <Sidebar role="employee" user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div className="topbar-left">
            <p className="topbar-title">Remote Support</p>
            <p className="topbar-sub">Request a live support session with an ICT technician</p>
          </div>
          {status === 'active' && (
            <div className="topbar-right">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', background: 'var(--green-bg)', borderRadius: 'var(--r-sm)', border: '1px solid var(--green-border)' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', animation: 'pulse-dot 1.5s ease infinite' }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--green)', fontFamily: 'var(--font-mono)' }}>{formatTime(elapsed)}</span>
              </div>
              {recording && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', background: 'var(--red-bg)', borderRadius: 'var(--r-sm)', border: '1px solid var(--red-border)' }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--red)', display: 'inline-block' }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--red)', fontFamily: 'var(--font-mono)' }}>REC</span>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="page">
          {/* ── IDLE / REQUEST ── */}
          {(status === 'idle' || status === 'requesting') && (
            <div style={{ maxWidth: 520, margin: '0 auto' }}>
              <div className="card" style={{ padding: '32px 28px', textAlign: 'center', marginBottom: 16 }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>🖥️</div>
                <p style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.4px', marginBottom: 8 }}>Request Remote Support</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 24 }}>
                  An ICT technician will be able to view your screen and help you resolve the issue directly. You control when to grant or revoke access.
                </p>

                <div style={{ textAlign: 'left', marginBottom: 20 }}>
                  <label className="form-label">Link to an open ticket (optional)</label>
                  <select className="input-field" value={selectedTicket} onChange={e => setSelectedTicket(e.target.value)}>
                    <option value="">No ticket — general support</option>
                    {tickets.map(t => (
                      <option key={t.id} value={t.id}>{t.ticket_number} — {t.title}</option>
                    ))}
                  </select>
                </div>

                <div style={{ background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 'var(--r-sm)', padding: '10px 14px', marginBottom: 20, textAlign: 'left' }}>
                  <p style={{ fontSize: 12, color: 'var(--amber)', fontWeight: 600, marginBottom: 4 }}>Before you start</p>
                  <p style={{ fontSize: 12, color: 'var(--text-2)', lineHeight: 1.6 }}>
                    Your screen will only be shared after you explicitly approve the browser prompt. You can revoke control at any time during the session. The session will be recorded and attached to your ticket.
                  </p>
                </div>

                <button onClick={requestSession} disabled={status === 'requesting'} className="btn btn-amber" style={{ width: '100%', justifyContent: 'center', padding: 11 }}>
                  {status === 'requesting' ? <><Spinner size={14} color="var(--black)" /> Requesting…</> : 'Request remote support session'}
                </button>
              </div>

              {/* Feature list */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                {[
                  { icon: '🖥️', label: 'Screen sharing', desc: 'Technician sees your screen in real time' },
                  { icon: '🖱️', label: 'Remote control', desc: 'You choose when to grant mouse/keyboard access' },
                  { icon: '💬', label: 'Session chat', desc: 'Communicate with the technician during the session' },
                  { icon: '⏺️', label: 'Auto recording', desc: 'Session is recorded and saved to your ticket' },
                ].map((f, i) => (
                  <div key={i} className="card-flat" style={{ padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{f.icon}</span>
                    <div>
                      <p style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 2 }}>{f.label}</p>
                      <p style={{ fontSize: 11.5, color: 'var(--text-3)', lineHeight: 1.5 }}>{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── WAITING ── */}
          {status === 'waiting' && (
            <div style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
              <div className="card" style={{ padding: '40px 28px' }}>
                <div style={{ marginBottom: 20 }}>
                  <Spinner size={40} color="var(--amber)" />
                </div>
                <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Waiting for a technician…</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 8 }}>
                  Your request has been sent to available ICT technicians. This usually takes a few minutes.
                </p>
                <p style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-3)', marginBottom: 20 }}>
                  Session ID: {session?.session_id}
                </p>
                <button onClick={() => { cleanup(); setStatus('idle'); setSession(null); }} className="btn btn-ghost btn-sm">
                  Cancel request
                </button>
              </div>
            </div>
          )}

          {/* ── ACTIVE ── */}
          {status === 'active' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 16, height: 'calc(100vh - 140px)' }}>
              {/* Main session area */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Status card */}
                <div className="card-accent accent-green" style={{ padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600 }}>Session active — screen sharing in progress</p>
                    <p style={{ fontSize: 12, color: 'var(--text-3)' }}>
                      Technician: {session?.technician_name || '—'} · Duration: {formatTime(elapsed)}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={toggleControl} className={`btn btn-sm ${controlGranted ? 'btn-danger' : 'btn-ghost'}`}>
                      {controlGranted ? '🖱️ Revoke control' : '🖱️ Grant control'}
                    </button>
                    <button onClick={endSession} className="btn btn-danger btn-sm">
                      End session
                    </button>
                  </div>
                </div>

                {/* Info panels */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                  {[
                    { label: 'Screen sharing', value: 'Active', color: 'var(--green)', icon: '🖥️' },
                    { label: 'Remote control', value: controlGranted ? 'Granted' : 'Blocked', color: controlGranted ? 'var(--amber)' : 'var(--text-3)', icon: '🖱️' },
                    { label: 'Recording', value: recording ? 'Recording' : 'Off', color: recording ? 'var(--red)' : 'var(--text-3)', icon: '⏺️' },
                  ].map((s, i) => (
                    <div key={i} className="card-flat" style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 16 }}>{s.icon}</span>
                        <p style={{ fontSize: 11, color: 'var(--text-3)', fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.label}</p>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 700, color: s.color }}>{s.value}</p>
                    </div>
                  ))}
                </div>

                {/* Control notice */}
                {controlGranted && (
                  <div style={{ background: 'var(--amber-bg)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 'var(--r)', padding: '12px 16px' }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--amber)', marginBottom: 4 }}>⚠️ Remote control is active</p>
                    <p style={{ fontSize: 12, color: 'var(--text-2)' }}>
                      The technician can now move your mouse and type on your keyboard within the shared browser tab. Click "Revoke control" at any time to take back control.
                    </p>
                  </div>
                )}

                <div className="card" style={{ padding: 20, flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ textAlign: 'center' }}>
                    <p style={{ fontSize: 32, marginBottom: 12 }}>🖥️</p>
                    <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Your screen is being shared</p>
                    <p style={{ fontSize: 12, color: 'var(--text-3)' }}>The technician can see your screen. Use the chat panel to communicate.</p>
                  </div>
                </div>
              </div>

              {/* Chat sidebar */}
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
                      <p style={{ fontSize: 10, color: 'var(--text-3)', marginBottom: 3, fontFamily: 'var(--font-mono)' }}>
                        {m.sender} · {m.ts}
                      </p>
                      <div style={{ maxWidth: '85%', padding: '8px 11px', borderRadius: 'var(--r-sm)', background: m.self ? 'var(--amber)' : 'var(--card)', color: m.self ? 'var(--black)' : 'var(--text-1)', fontSize: 13, border: m.self ? 'none' : '1px solid var(--border)', lineHeight: 1.5 }}>
                        {m.message}
                      </div>
                    </div>
                  ))}
                  <div ref={chatBottomRef} />
                </div>
                <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', display: 'flex', gap: 7 }}>
                  <input
                    className="input-field"
                    placeholder="Type a message…"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') sendChat(); }}
                    style={{ flex: 1, fontSize: 12 }}
                  />
                  <button onClick={sendChat} disabled={!chatInput.trim()} className="btn btn-amber btn-sm">↑</button>
                </div>
              </div>
            </div>
          )}

          {/* ── ENDED ── */}
          {status === 'ended' && (
            <div style={{ maxWidth: 480, margin: '0 auto', textAlign: 'center' }}>
              <div className="card" style={{ padding: '40px 28px' }}>
                <p style={{ fontSize: 32, marginBottom: 14 }}>✓</p>
                <p style={{ fontSize: 16, fontWeight: 700, marginBottom: 8 }}>Session ended</p>
                <p style={{ fontSize: 13, color: 'var(--text-3)', lineHeight: 1.6, marginBottom: 8 }}>
                  The remote support session has ended. Duration: {formatTime(elapsed)}.
                </p>
                {session?.ticket && (
                  <p style={{ fontSize: 12, color: 'var(--text-3)', marginBottom: 20 }}>
                    A session note and recording have been added to your ticket.
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                  <button onClick={() => { setStatus('idle'); setSession(null); setElapsed(0); setMessages([]); }} className="btn btn-amber">
                    Start new session
                  </button>
                  {session?.ticket && (
                    <a href={`/tickets/${session.ticket}`} className="btn btn-ghost">View ticket</a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}