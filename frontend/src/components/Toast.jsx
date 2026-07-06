import { useState, createContext, useContext, useCallback } from 'react';

const Ctx = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const add = useCallback((msg, type = 'info', ms = 4000) => {
    const id = Date.now() + Math.random();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), ms);
  }, []);

  const remove = useCallback((id) => setToasts(p => p.filter(t => t.id !== id)), []);

  const icons = { success: '✓', error: '✕', info: 'i', warning: '!' };
  const colors = { success: '#059669', error: '#DC2626', info: '#1A56DB', warning: '#D97706' };

  return (
    <Ctx.Provider value={{
      success: m => add(m, 'success'),
      error: m => add(m, 'error'),
      info: m => add(m, 'info'),
      warning: m => add(m, 'warning'),
    }}>
      {children}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`} onClick={() => remove(t.id)}>
            <span style={{ width: 20, height: 20, borderRadius: '50%', background: colors[t.type], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>
              {icons[t.type]}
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