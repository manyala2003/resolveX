export function Spinner({ size = 24, color = '#1e3a5f' }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', border: `3px solid ${color}20`, borderTop: `3px solid ${color}`, animation: 'spin 0.7s linear infinite' }} />
  );
}

export function PageLoader() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px', flexDirection: 'column', gap: '16px' }}>
      <Spinner size={40} />
      <p style={{ color: '#64748b', fontSize: '14px' }}>Loading...</p>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div className="skeleton" style={{ height: '20px', width: '40%' }} />
      <div className="skeleton" style={{ height: '14px', width: '70%' }} />
      <div className="skeleton" style={{ height: '14px', width: '55%' }} />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <tr>
      {[1,2,3,4,5].map(i => (
        <td key={i}><div className="skeleton" style={{ height: '14px', width: i === 2 ? '80%' : '60%' }} /></td>
      ))}
    </tr>
  );
}