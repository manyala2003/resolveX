import { useState, createContext, useContext, useCallback } from 'react';

const Ctx = createContext(null);
const ICONS = { success: '✓', error: '✕', info: 'i', warning: '!' };
const COLORS = { success: '#16A34A', error: '#DC2626', info: '#F59E0B', warning: '#EA580C' };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const add = useCallback((msg, type = 'info', ms = 4000) => {
    const id = Date.now() + Math.random();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), ms);
  }, []);

  const remove = useCallback((id) => setToasts(p => p.filter(t => t.id !== id)), []);

  const api = {
    success: m => add(m, 'success'),
    error: m => add(m, 'error'),
    info: m => add(m, 'info'),
    warning: m => add(m, 'warning'),
  };

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`} onClick={() => remove(t.id)}>
            <span className="toast-icon" style={{ color: COLORS[t.type] }}>
              <span style={{ display: 'inline-flex', width: 16, height: 16, borderRadius: '50%', background: COLORS[t.type], alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff' }}>
                {ICONS[t.type]}
              </span>
            </span>
            <span className="toast-msg">{t.msg}</span>
            <span className="toast-close">×</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() { return useContext(Ctx); }