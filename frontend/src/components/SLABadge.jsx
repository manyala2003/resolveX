export default function SLABadge({ slaStatus, remainingHours, compact = false }) {
  const config = {
    on_track: { color: '#059669', bg: '#ECFDF5', label: 'On track', icon: '✓' },
    at_risk: { color: '#D97706', bg: '#FFFBEB', label: 'At risk', icon: '⚠' },
    critical: { color: '#DC2626', bg: '#FEF2F2', label: 'Critical', icon: '🚨' },
    breached: { color: '#DC2626', bg: '#FEF2F2', label: 'SLA Breached', icon: '⛔' },
    met: { color: '#059669', bg: '#ECFDF5', label: 'SLA Met', icon: '✓' },
    unknown: { color: '#94A3B8', bg: '#F8FAFC', label: 'Unknown', icon: '?' },
  };

  const c = config[slaStatus] || config.unknown;

  if (compact) {
    return (
      <span style={{
        display: 'inline-flex', alignItems: 'center', gap: 3,
        padding: '2px 7px', borderRadius: 4,
        fontSize: 10, fontWeight: 700,
        background: c.bg, color: c.color,
        border: `1px solid ${c.color}30`,
      }}>
        {c.icon} {c.label}
      </span>
    );
  }

  return (
    <div style={{
      background: c.bg, border: `1px solid ${c.color}30`,
      borderRadius: 8, padding: '8px 12px',
      display: 'flex', alignItems: 'center', gap: 8,
    }}>
      <span style={{ fontSize: 16 }}>{c.icon}</span>
      <div>
        <p style={{ fontSize: 12, fontWeight: 700, color: c.color }}>{c.label}</p>
        {remainingHours !== null && remainingHours !== undefined && slaStatus !== 'met' && (
          <p style={{ fontSize: 11, color: c.color, opacity: 0.8 }}>
            {remainingHours > 0 ? `${remainingHours}h remaining` : `${Math.abs(remainingHours)}h overdue`}
          </p>
        )}
      </div>
    </div>
  );
}