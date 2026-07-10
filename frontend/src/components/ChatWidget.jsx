import { useState, useEffect, useRef } from 'react';
import { Spinner } from './LoadingSpinner';
import api from '../api/axios';

const SUGGESTED = [
  'My internet is not working',
  'I forgot my password',
  'My computer is very slow',
  'Printer is not printing',
  'How do I submit a ticket?',
  'Outlook is not opening',
];

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: "Hi! I'm ResolveX Assistant 👋\n\nI can help you troubleshoot IT issues or guide you through the platform. What can I help you with today?",
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open && !minimized) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [messages, open, minimized]);

  const send = async (text) => {
    const msg = (text || input).trim();
    if (!msg || loading) return;
    setInput('');
    setMessages(p => [...p, { role: 'user', content: msg }]);
    setLoading(true);
    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const res = await api.post('/chatbot/', { message: msg, history });
      setMessages(p => [...p, { role: 'assistant', content: res.data.reply }]);
    } catch (e) {
      setMessages(p => [...p, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again or submit a ticket for assistance.' }]);
    } finally { setLoading(false); }
  };

  const clear = () => setMessages([{
    role: 'assistant',
    content: "Hi! I'm ResolveX Assistant 👋\n\nI can help you troubleshoot IT issues or guide you through the platform. What can I help you with today?",
  }]);

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button onClick={() => setOpen(true)} style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 1000,
          width: 52, height: 52, borderRadius: '50%',
          background: 'var(--blue)', color: '#fff', border: 'none',
          cursor: 'pointer', fontSize: 22,
          boxShadow: '0 4px 16px rgba(26,86,219,0.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'all 0.2s',
          animation: 'pulse-btn 2.5s ease infinite',
        }}>
          💬
        </button>
      )}

      <style>{`
        @keyframes pulse-btn {
          0%, 100% { box-shadow: 0 4px 16px rgba(26,86,219,0.4); }
          50% { box-shadow: 0 4px 24px rgba(26,86,219,0.7); }
        }
        .chat-msg { animation: fade-up 0.2s ease both; }
        .chat-msg p { margin-bottom: 4px; }
      `}</style>

      {/* Chat window */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, zIndex: 1000,
          width: 360, height: minimized ? 52 : 520,
          background: '#fff', borderRadius: 16,
          border: '1px solid var(--border)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.15)',
          display: 'flex', flexDirection: 'column',
          overflow: 'hidden',
          transition: 'height 0.2s ease',
        }}>
          {/* Header */}
          <div style={{
            background: 'var(--ink)',
            padding: '12px 14px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 34, height: 34, borderRadius: '50%',
                background: 'var(--blue)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 16,
              }}>🤖</div>
              <div>
                <p style={{ fontWeight: 700, fontSize: 13, color: '#fff' }}>ResolveX Assistant</p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', display: 'inline-block' }} />
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>Powered by Gemma 3</p>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4 }}>
              <button onClick={() => setMinimized(m => !m)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', fontSize: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {minimized ? '▲' : '▼'}
              </button>
              <button onClick={clear} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }} title="Clear chat">
                ↺
              </button>
              <button onClick={() => setOpen(false)} style={{ background: 'rgba(255,255,255,0.1)', border: 'none', color: '#fff', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', fontSize: 16, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                ×
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '14px 14px 8px', display: 'flex', flexDirection: 'column', gap: 10, background: '#FAFBFD' }}>
                {messages.map((m, i) => (
                  <div key={i} className="chat-msg" style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    {m.role === 'assistant' && (
                      <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, marginRight: 7, flexShrink: 0, alignSelf: 'flex-end' }}>🤖</div>
                    )}
                    <div style={{
                      maxWidth: '78%',
                      padding: '9px 12px',
                      borderRadius: m.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      background: m.role === 'user' ? 'var(--blue)' : '#fff',
                      color: m.role === 'user' ? '#fff' : 'var(--text-1)',
                      fontSize: 13,
                      lineHeight: 1.55,
                      border: m.role === 'assistant' ? '1px solid var(--border)' : 'none',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}>
                      {m.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>🤖</div>
                    <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '14px 14px 14px 4px', padding: '10px 14px', display: 'flex', gap: 5, alignItems: 'center' }}>
                      <Spinner size={12} />
                      <span style={{ fontSize: 12, color: 'var(--text-3)' }}>Thinking…</span>
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Suggestions — only show if only the greeting is present */}
              {messages.length === 1 && (
                <div style={{ padding: '6px 12px', display: 'flex', gap: 5, flexWrap: 'wrap', borderTop: '1px solid var(--border)', background: '#fff' }}>
                  {SUGGESTED.map((s, i) => (
                    <button key={i} onClick={() => send(s)} style={{
                      fontSize: 11, padding: '4px 9px', borderRadius: 999,
                      border: '1px solid var(--border)', background: '#fff',
                      color: 'var(--text-2)', cursor: 'pointer', transition: 'all 0.12s',
                    }}
                    onMouseEnter={e => { e.target.style.borderColor = 'var(--blue)'; e.target.style.color = 'var(--blue)'; }}
                    onMouseLeave={e => { e.target.style.borderColor = 'var(--border)'; e.target.style.color = 'var(--text-2)'; }}>
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border)', background: '#fff', display: 'flex', gap: 7 }}>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
                  placeholder="Ask anything about IT support…"
                  style={{
                    flex: 1, padding: '8px 12px', borderRadius: 8,
                    border: '1.5px solid var(--border)', fontSize: 13, outline: 'none',
                    fontFamily: 'inherit', background: '#FAFBFD',
                  }}
                  onFocus={e => e.target.style.borderColor = 'var(--blue)'}
                  onBlur={e => e.target.style.borderColor = 'var(--border)'}
                  disabled={loading}
                />
                <button onClick={() => send()} disabled={!input.trim() || loading}
                  style={{
                    width: 36, height: 36, borderRadius: 8, border: 'none',
                    background: input.trim() && !loading ? 'var(--blue)' : 'var(--border)',
                    color: '#fff', cursor: input.trim() && !loading ? 'pointer' : 'default',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, transition: 'background 0.12s',
                    flexShrink: 0,
                  }}>
                  {loading ? <Spinner size={13} color="#fff" /> : '↑'}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}