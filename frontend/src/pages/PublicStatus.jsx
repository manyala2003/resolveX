import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';

const STATUS_STEPS = ['new', 'assigned', 'in_progress', 'resolved', 'closed'];
const STATUS_LABELS = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Closed'];

export default function PublicStatus() {
  const { token } = useParams();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get(`/tickets/public/${token}/`);
        setTicket(res.data);
      } catch (_) {
        setError('Ticket not found or link has expired.');
      } finally { setLoading(false); }
    };
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [token]);

  const currentStep = ticket ? STATUS_STEPS.indexOf(ticket.status) : 0;

  const slaColors = {
    on_track: '#059669', at_risk: '#D97706',
    critical: '#DC2626', breached: '#DC2626', met: '#059669',
  };

  return (
    <div style={{ minHeight: '100vh', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 560 }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 40, height: 40, background: '#1A56DB', borderRadius: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: 16, marginBottom: 10 }}>Rx</div>
          <p style={{ fontWeight: 700, fontSize: 16, color: '#0A0F1E' }}>ResolveX — Ticket Status</p>
          <p style={{ fontSize: 13, color: '#64748B' }}>Live status page · Updates every 30 seconds</p>
        </div>

        {loading && (
          <div style={{ background: '#fff', borderRadius: 14, padding: 32, textAlign: 'center', border: '1px solid #E2E8F0' }}>
            <p style={{ color: '#64748B' }}>Loading ticket status…</p>
          </div>
        )}

        {error && (
          <div style={{ background: '#FEF2F2', borderRadius: 14, padding: 24, textAlign: 'center', border: '1px solid #FECACA' }}>
            <p style={{ fontSize: 20, marginBottom: 8 }}>⚠️</p>
            <p style={{ fontWeight: 600, color: '#DC2626' }}>{error}</p>
          </div>
        )}

        {ticket && (
          <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #E2E8F0', overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}>
            {/* Header */}
            <div style={{ background: '#0A0F1E', padding: '20px 24px' }}>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', marginBottom: 4 }}>{ticket.ticket_number}</p>
              <p style={{ fontSize: 17, fontWeight: 700, color: '#fff', marginBottom: 8 }}>{ticket.title}</p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 4, background: 'rgba(255,255,255,0.1)', color: '#fff', textTransform: 'capitalize' }}>{ticket.priority} priority</span>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 4, background: 'rgba(255,255,255,0.1)', color: '#fff', textTransform: 'capitalize' }}>{ticket.category}</span>
              </div>
            </div>

            {/* Status timeline */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #F1F5F9' }}>
              <p style={{ fontSize: 12, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 16 }}>Current progress</p>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {STATUS_STEPS.map((s, i) => (
                  <div key={s} style={{ display: 'flex', alignItems: 'center', flex: i < STATUS_STEPS.length - 1 ? 1 : 0 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                      <div style={{
                        width: 28, height: 28, borderRadius: '50%',
                        background: i <= currentStep ? '#1A56DB' : '#F1F5F9',
                        border: i <= currentStep ? 'none' : '2px solid #E2E8F0',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: 11, fontWeight: 700,
                        color: i <= currentStep ? '#fff' : '#94A3B8',
                      }}>
                        {i <= currentStep ? '✓' : i + 1}
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 600, color: i <= currentStep ? '#1A56DB' : '#94A3B8', whiteSpace: 'nowrap' }}>
                        {STATUS_LABELS[i]}
                      </span>
                    </div>
                    {i < STATUS_STEPS.length - 1 && (
                      <div style={{ flex: 1, height: 2, background: i < currentStep ? '#1A56DB' : '#E2E8F0', margin: '0 4px', marginBottom: 16 }} />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* SLA & details */}
            <div style={{ padding: '16px 24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: '#F8FAFC', borderRadius: 8, padding: 12 }}>
                  <p style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600, marginBottom: 4 }}>SLA Status</p>
                  <p style={{ fontWeight: 700, fontSize: 14, color: slaColors[ticket.sla_status] || '#94A3B8', textTransform: 'capitalize' }}>
                    {ticket.sla_status?.replace('_', ' ') || '—'}
                  </p>
                </div>
                <div style={{ background: '#F8FAFC', borderRadius: 8, padding: 12 }}>
                  <p style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600, marginBottom: 4 }}>Technician assigned</p>
                  <p style={{ fontWeight: 700, fontSize: 14 }}>{ticket.assigned ? 'Yes ✓' : 'Pending'}</p>
                </div>
                <div style={{ background: '#F8FAFC', borderRadius: 8, padding: 12 }}>
                  <p style={{ fontSize: 11, color: '#94A3B8', fontWeight: 600, marginBottom: 4 }}>Submitted</p>
                  <p style={{ fontWeight: 600, fontSize: 13 }}>{new Date(ticket.created_at).toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                </div>
                {ticket.resolved_at && (
                  <div style={{ background: '#ECFDF5', borderRadius: 8, padding: 12 }}>
                    <p style={{ fontSize: 11, color: '#059669', fontWeight: 600, marginBottom: 4 }}>Resolved</p>
                    <p style={{ fontWeight: 600, fontSize: 13, color: '#059669' }}>{new Date(ticket.resolved_at).toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding: '12px 24px', background: '#F8FAFC', borderTop: '1px solid #F1F5F9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ fontSize: 11, color: '#94A3B8' }}>Auto-refreshes every 30 seconds</p>
              <a href="/login" style={{ fontSize: 11, color: '#1A56DB', fontWeight: 600, textDecoration: 'none' }}>Sign in to ResolveX →</a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}