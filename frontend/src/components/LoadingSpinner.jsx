export function Spinner({ size = 16, color = 'currentColor' }) {
  return (
    <span style={{
      display: 'inline-block', width: size, height: size,
      border: `1.5px solid transparent`,
      borderTop: `1.5px solid ${color}`,
      borderRight: `1.5px solid ${color}`,
      borderRadius: '50%',
      animation: 'spin 0.6s linear infinite',
      flexShrink: 0,
    }} />
  );
}

export function PageLoader() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '50vh', gap: 12 }}>
      <Spinner size={28} color="var(--amber)" />
      <p style={{ fontSize: 12, color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>Loading…</p>
    </div>
  );
}

export function SkeletonRow({ cols = 5 }) {
  return (
    <tr>
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} style={{ padding: '12px 16px' }}>
          <div className="skel" style={{ height: 12, width: i === 0 ? '60%' : i === 1 ? '85%' : '50%' }} />
        </td>
      ))}
    </tr>
  );
}

export function SkeletonKPI() {
  return (
    <div className="kpi-card">
      <div className="skel" style={{ height: 10, width: '45%', marginBottom: 12 }} />
      <div className="skel" style={{ height: 28, width: '35%', marginBottom: 8 }} />
      <div className="skel" style={{ height: 10, width: '55%' }} />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="page">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14, marginBottom: 20 }}>
        {[1,2,3,4].map(i => <SkeletonKPI key={i} />)}
      </div>
      <div className="card">
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
          <div className="skel" style={{ height: 14, width: 120 }} />
        </div>
        <table className="tbl">
          <thead><tr>{['','','','',''].map((_, i) => <th key={i}><div className="skel" style={{ height: 10, width: 60 }} /></th>)}</tr></thead>
          <tbody>{[1,2,3,4,5].map(i => <SkeletonRow key={i} />)}</tbody>
        </table>
      </div>
    </div>
  );
}