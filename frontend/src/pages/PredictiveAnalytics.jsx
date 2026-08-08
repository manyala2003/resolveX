import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import NotificationCenter from '../components/NotificationCenter';
import { PageLoader, Spinner } from '../components/LoadingSpinner';
import { useToast } from '../components/Toast';
import Tooltip from '../components/Tooltip';
import api from '../api/axios';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartTooltip, ResponsiveContainer, Legend, LineChart, Line, Cell, RadarChart, PolarGrid, PolarAngleAxis, Radar,
} from 'recharts';

const COLORS = ['#1A56DB','#059669','#D97706','#DC2626','#7C3AED','#0891B2'];

function StatCard({ label, value, sub, color, icon, tip }) {
  return (
    <Tooltip text={tip || label}>
      <div className="kpi">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <p className="kpi-label">{label}</p>
          {icon && <span style={{ fontSize: 18 }}>{icon}</span>}
        </div>
        <p className="kpi-value" style={{ color: color || 'var(--blue)' }}>{value}</p>
        {sub && <p className="kpi-sub">{sub}</p>}
      </div>
    </Tooltip>
  );
}

export default function PredictiveAnalytics() {
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [techData, setTechData] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('predictive');
  const [grouping, setGrouping] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();
  const logout = () => { localStorage.clear(); window.location.href = '/login'; };

  const load = async () => {
    try {
      const [u, pred, tech, inc] = await Promise.all([
        api.get('/auth/me/'),
        api.get('/ai/predictive/'),
        api.get('/ai/technician-analytics/'),
        api.get('/ai/incidents/'),
      ]);
      setUser(u.data);
      setData(pred.data);
      setTechData(tech.data);
      setIncidents(inc.data.incidents || []);
    } catch (e) {
      if (e.response?.status === 401) navigate('/login');
      else toast?.error('Failed to load analytics');
    } finally { setLoading(false); setRefreshing(false); }
  };

  useEffect(() => { load(); }, []);

  const refresh = async () => { setRefreshing(true); await load(); toast?.success('Analytics refreshed'); };

  const groupIncident = async (incident) => {
    setGrouping(incident.category);
    try {
      const res = await api.post('/ai/incidents/group/', {
        ticket_ids: incident.ticket_ids,
        incident_title: `${incident.category.toUpperCase()} incident — ${incident.ticket_count} affected tickets`,
        category: incident.category,
      });
      toast?.success(`Incident ticket ${res.data.incident_ticket.ticket_number} created`);
      load();
    } catch (_) { toast?.error('Failed to create incident ticket'); }
    finally { setGrouping(null); }
  };

  if (loading) return (
    <div className="app-shell">
      <Sidebar role={user?.role || 'admin'} user={null} onLogout={logout} />
      <div className="main-content"><PageLoader /></div>
    </div>
  );

  const TABS = ['predictive', 'incidents', 'technicians'];

  const trendColor = (pct) => pct > 0 ? 'var(--red)' : 'var(--green)';
  const trendIcon = (pct) => pct > 10 ? '↑' : pct < -10 ? '↓' : '→';

  return (
    <div className="app-shell">
      <Sidebar role={user?.role} user={user} onLogout={logout} />
      <div className="main-content">
        <div className="topbar">
          <div>
            <p className="topbar-title">AI Analytics</p>
            <p className="topbar-sub">Predictive insights · Incident detection · Technician performance</p>
          </div>
          <div className="topbar-actions">
            <NotificationCenter userId={user?.id} />
            <button onClick={refresh} disabled={refreshing} className="btn btn-ghost btn-sm">
              {refreshing ? <Spinner size={12} /> : '↺'} Refresh
            </button>
          </div>
        </div>

        <div className="page">
          {/* Incident alert banner */}
          {incidents.length > 0 && (
            <div style={{ background: 'var(--red-bg)', border: '1px solid #FECACA', borderRadius: 'var(--r)', padding: '12px 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                <span style={{ fontSize: 20 }}>🚨</span>
                <div>
                  <p style={{ fontWeight: 700, fontSize: 13, color: 'var(--red)' }}>{incidents.length} potential incident{incidents.length > 1 ? 's' : ''} detected</p>
                  <p style={{ fontSize: 12, color: 'var(--text-2)' }}>Multiple related tickets in a short time window. Review and group them.</p>
                </div>
              </div>
              <button onClick={() => setActiveTab('incidents')} className="btn btn-danger btn-sm">View incidents →</button>
            </div>
          )}

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 2, background: 'var(--surface)', borderRadius: 8, padding: 3, marginBottom: 20, width: 'fit-content', border: '1px solid var(--border)' }}>
            {TABS.map(t => (
              <button key={t} onClick={() => setActiveTab(t)} style={{
                padding: '7px 16px', borderRadius: 6, border: 'none', cursor: 'pointer',
                fontSize: 12, fontWeight: 600, transition: 'all 0.12s',
                background: activeTab === t ? 'var(--card)' : 'transparent',
                color: activeTab === t ? 'var(--text-1)' : 'var(--text-3)',
                boxShadow: activeTab === t ? 'var(--shadow-xs)' : 'none',
                textTransform: 'capitalize',
              }}>{t === 'predictive' ? '📊 Predictive' : t === 'incidents' ? '🚨 Incidents' : '👥 Technicians'}</button>
            ))}
          </div>

          {/* ── Predictive tab ── */}
          {activeTab === 'predictive' && data && (
            <>
              {/* Top KPIs */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 12, marginBottom: 20 }}>
                <StatCard label="Total (30 days)" value={data.total_last_30d} color="var(--blue)" icon="📋" tip="Total tickets created in last 30 days" />
                <StatCard label="Avg daily volume" value={data.avg_daily_volume} sub="tickets/day" color="var(--blue)" icon="📈" tip="Average tickets submitted per day" />
                <StatCard label="Tomorrow (predicted)" value={data.predicted_tomorrow} sub="estimated tickets" color="var(--purple)" icon="🔮" tip="Predicted ticket volume for tomorrow based on 7-day trend" />
                <StatCard label="SLA at risk" value={data.at_risk_sla} color="var(--amber)" icon="⚠️" tip="Tickets with SLA deadline within 2 hours" />
                <StatCard label="SLA breached" value={data.sla_breached} color="var(--red)" icon="⛔" tip="Open tickets that have exceeded their SLA deadline" />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 20 }}>
                <StatCard label="Resolution rate (30d)" value={`${data.resolution_rate_30d}%`} color="var(--green)" icon="✅" tip="Percentage of tickets resolved within 30 days" />
                <StatCard label="Peak category" value={data.peak_category} color="var(--blue)" icon="🏷️" tip="Most frequently reported issue category this month" />
                <StatCard label="Busiest day" value={data.busiest_day} color="var(--purple)" icon="📅" tip="Day of the week with highest ticket volume" />
              </div>

              {/* 7-day trend */}
              <div className="card" style={{ padding: 18, marginBottom: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 14 }}>7-day ticket activity</p>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={data.daily_volumes}>
                    <defs>
                      <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1A56DB" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#1A56DB" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.15} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                    <RechartTooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12, background: 'var(--card)', color: 'var(--text-1)' }} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Area type="monotone" dataKey="created" stroke="#1A56DB" strokeWidth={2} fill="url(#gc)" name="Created" dot={{ fill: '#1A56DB', r: 3 }} />
                    <Area type="monotone" dataKey="resolved" stroke="#059669" strokeWidth={2} fill="url(#gr)" name="Resolved" dot={{ fill: '#059669', r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Category trends */}
              {data.category_trends?.length > 0 && (
                <div className="card" style={{ padding: 18 }}>
                  <p style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 14 }}>Category trends (this fortnight vs last fortnight)</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {data.category_trends.map((t, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <p style={{ fontSize: 12.5, fontWeight: 600, textTransform: 'capitalize', width: 110, flexShrink: 0 }}>{t.category}</p>
                        <div style={{ flex: 1, height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${Math.min(100, (t.current / (t.current + t.previous)) * 100)}%`, background: t.change_pct > 0 ? 'var(--red)' : 'var(--green)', borderRadius: 3, transition: 'width 0.5s ease' }} />
                        </div>
                        <p style={{ fontSize: 12, fontWeight: 700, color: trendColor(t.change_pct), width: 60, textAlign: 'right', flexShrink: 0 }}>
                          {trendIcon(t.change_pct)} {Math.abs(t.change_pct)}%
                        </p>
                        <p style={{ fontSize: 11, color: 'var(--text-3)', width: 60, flexShrink: 0 }}>{t.previous} → {t.current}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── Incidents tab ── */}
          {activeTab === 'incidents' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
                  Incidents are detected when {3}+ tickets of the same category are submitted within 30 minutes.
                </p>
                <button onClick={load} className="btn btn-ghost btn-sm">🔍 Re-scan now</button>
              </div>

              {incidents.length === 0 ? (
                <div className="card" style={{ padding: '48px 20px', textAlign: 'center' }}>
                  <p style={{ fontSize: 24, marginBottom: 10 }}>✅</p>
                  <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>No incidents detected</p>
                  <p style={{ fontSize: 13, color: 'var(--text-3)' }}>No unusual clustering of tickets in the last 30 minutes.</p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {incidents.map((inc, i) => (
                    <div key={i} className="card-accent accent-red" style={{ padding: 18 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                        <div>
                          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                            <span style={{ fontWeight: 700, fontSize: 14, textTransform: 'capitalize' }}>{inc.category} Incident</span>
                            <span className={`badge badge-${inc.severity}`}>{inc.severity}</span>
                          </div>
                          <p style={{ fontSize: 12, color: 'var(--text-3)' }}>
                            {inc.ticket_count} tickets in last {inc.window_minutes} minutes
                          </p>
                        </div>
                        <button onClick={() => groupIncident(inc)} disabled={grouping === inc.category} className="btn btn-danger btn-sm">
                          {grouping === inc.category ? <Spinner size={12} color="#fff" /> : '🗂️ Group into incident'}
                        </button>
                      </div>

                      <div style={{ background: 'var(--surface)', borderRadius: 'var(--r-sm)', padding: '10px 12px', marginBottom: 12, fontSize: 12, color: 'var(--amber)', fontWeight: 500, border: '1px solid var(--border)' }}>
                        💡 {inc.suggested_action}
                      </div>

                      <div>
                        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-3)', textTransform: 'uppercase', marginBottom: 6 }}>Affected tickets</p>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {inc.ticket_numbers.map((num, j) => (
                            <a key={j} href={`/tickets/${inc.ticket_ids[j]}`} style={{ fontSize: 11, fontWeight: 700, color: 'var(--blue)', padding: '2px 8px', background: 'var(--blue-light)', borderRadius: 4, textDecoration: 'none' }}>
                              {num}
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* ── Technicians tab ── */}
          {activeTab === 'technicians' && techData && (
            <>
              {/* Leaderboard */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 14, marginBottom: 20 }}>
                {techData.slice(0, 3).map((tech, i) => (
                  <div key={i} className="card" style={{ padding: 18, borderTop: `3px solid ${i === 0 ? '#F59E0B' : i === 1 ? '#94A3B8' : '#CD7F32'}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                      <div>
                        <p style={{ fontSize: 20 }}>{i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</p>
                        <p style={{ fontWeight: 700, fontSize: 13.5, marginTop: 4 }}>{tech.name}</p>
                        <p style={{ fontSize: 11, color: 'var(--text-3)' }}>@{tech.username}</p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <p style={{ fontSize: 22, fontWeight: 800, color: 'var(--blue)' }}>{tech.performance_score}</p>
                        <p style={{ fontSize: 10, color: 'var(--text-3)' }}>score</p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, background: 'var(--green-bg)', color: 'var(--green)', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>{tech.resolution_rate}% resolve rate</span>
                      <span style={{ fontSize: 11, background: 'var(--blue-light)', color: 'var(--blue)', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>{tech.sla_compliance_pct}% SLA</span>
                      {tech.avg_rating && <span style={{ fontSize: 11, background: 'var(--amber-bg)', color: 'var(--amber)', padding: '2px 7px', borderRadius: 4, fontWeight: 600 }}>★ {tech.avg_rating}</span>}
                    </div>
                  </div>
                ))}
              </div>

              {/* Workload comparison chart */}
              <div className="card" style={{ padding: 18, marginBottom: 16 }}>
                <p style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 14 }}>Workload comparison</p>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={techData.map(t => ({ name: t.name.split(' ')[0], assigned: t.total_assigned, resolved: t.total_resolved, pending: t.pending }))} barSize={14}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-3)' }} axisLine={false} tickLine={false} />
                    <RechartTooltip contentStyle={{ borderRadius: 8, border: '1px solid var(--border)', fontSize: 12, background: 'var(--card)', color: 'var(--text-1)' }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="assigned" name="Assigned" fill="#1A56DB" radius={[4,4,0,0]} />
                    <Bar dataKey="resolved" name="Resolved" fill="#059669" radius={[4,4,0,0]} />
                    <Bar dataKey="pending" name="Pending" fill="#D97706" radius={[4,4,0,0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Full table */}
              <div className="card overflow-x">
                <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between' }}>
                  <p style={{ fontWeight: 700, fontSize: 13.5 }}>Full performance breakdown</p>
                </div>
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Technician</th>
                      <th>
                        <Tooltip text="Composite score based on rating, SLA compliance, and resolution rate">Score</Tooltip>
                      </th>
                      <th>Assigned</th>
                      <th>Resolved</th>
                      <th>Rate</th>
                      <th>
                        <Tooltip text="Average hours to resolve a ticket">Avg Resolve</Tooltip>
                      </th>
                      <th>
                        <Tooltip text="Average hours to first respond to a ticket">Avg Response</Tooltip>
                      </th>
                      <th>SLA %</th>
                      <th>Rating</th>
                      <th>Trend</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {techData.map((tech, i) => (
                      <tr key={i}>
                        <td style={{ fontSize: 12, color: 'var(--text-3)', fontWeight: 700 }}>#{i+1}</td>
                        <td>
                          <p style={{ fontWeight: 600, fontSize: 12.5 }}>{tech.name}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-3)' }}>@{tech.username}</p>
                        </td>
                        <td>
                          <span style={{ fontWeight: 800, fontSize: 14, color: tech.performance_score >= 70 ? 'var(--green)' : tech.performance_score >= 40 ? 'var(--amber)' : 'var(--red)' }}>
                            {tech.performance_score}
                          </span>
                        </td>
                        <td style={{ fontSize: 12.5 }}>{tech.total_assigned}</td>
                        <td style={{ fontSize: 12.5, color: 'var(--green)', fontWeight: 600 }}>{tech.total_resolved}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <div style={{ width: 44, height: 5, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
                              <div style={{ height: '100%', width: `${tech.resolution_rate}%`, background: tech.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)', borderRadius: 3 }} />
                            </div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: tech.resolution_rate >= 70 ? 'var(--green)' : 'var(--amber)' }}>{tech.resolution_rate}%</span>
                          </div>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{tech.avg_resolution_hours ? `${tech.avg_resolution_hours}h` : '—'}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-2)' }}>{tech.avg_first_response_hours ? `${tech.avg_first_response_hours}h` : '—'}</td>
                        <td>
                          <span style={{ fontSize: 11, fontWeight: 700, color: tech.sla_compliance_pct >= 90 ? 'var(--green)' : tech.sla_compliance_pct >= 70 ? 'var(--amber)' : 'var(--red)' }}>
                            {tech.sla_compliance_pct}%
                          </span>
                        </td>
                        <td style={{ color: 'var(--amber)', fontSize: 12 }}>{tech.avg_rating ? `★ ${tech.avg_rating}` : '—'}</td>
                        <td>
                          <span style={{ fontSize: 12, fontWeight: 600, color: tech.workload_trend === 'up' ? 'var(--red)' : tech.workload_trend === 'down' ? 'var(--green)' : 'var(--text-3)' }}>
                            {tech.workload_trend === 'up' ? '↑ Up' : tech.workload_trend === 'down' ? '↓ Down' : '→ Stable'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: 11, fontWeight: 600, color: tech.is_available ? 'var(--green)' : 'var(--text-3)' }}>
                            {tech.is_available ? '● Available' : '○ Busy'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}