export function Spinner({ size = 18, color = '#1A56DB' }) {
  return (
    <span style={{ display: 'inline-block', width: size, height: size, border: `2px solid ${color}25`, borderTop: `2px solid ${color}`, borderRadius: '50%', animation: 'spin 0.65s linear infinite', flexShrink: 0 }} />
  );
}

export function PageLoader() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 14 }}>
      <Spinner size={36} />
      <p style={{ fontSize: 13, color: '#94A3B8', fontWeight: 500 }}>Loading…</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: cols }).map((_, c) => (
            <td key={c} style={{ padding: '12px 16px' }}>
              <div className="skel" style={{ height: 13, width: c === 0 ? '60%' : c === 1 ? '80%' : '50%' }} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}