import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import StatusChip from '../components/StatusChip';
import {
  Sparkles,
  Calendar,
  LifeBuoy,
  Video,
  HeartPulse,
  Briefcase,
  Target,
  FileText,
  BrainCircuit,
  ArrowRight,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

export default function Dashboard({ setActiveTab, onOpenChatbot }) {
  const { user } = useAuth();
  const [balances, setBalances] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        const [balRes, mtgRes, tktRes, anaRes, notifRes] = await Promise.all([
          apiFetch('/leaves/balances'),
          apiFetch('/meetings'),
          apiFetch('/tickets'),
          apiFetch('/analytics/overview').catch(() => null),
          apiFetch('/notifications').catch(() => []),
        ]);
        setBalances(balRes || []);
        setMeetings(mtgRes || []);
        setTickets(tktRes || []);
        setAnalytics(anaRes);
        setNotifications(notifRes || []);
      } catch (err) {
        console.error('Dashboard error:', err);
      } finally {
        setLoading(false);
      }
    };
    loadDashboardData();
  }, []);

  const generalLeave = balances.find((b) => b.leave_type_code === 'GL')?.remaining_days ?? 0;
  const sickLeave = balances.find((b) => b.leave_type_code === 'SL')?.remaining_days ?? 0;
  const kpis = analytics?.kpis || {};
  const leavePieData = (analytics?.charts?.leave_by_status || []).filter((d) => d.value > 0);
  const attTrend = analytics?.charts?.attendance_trend || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Executive Welcome Banner */}
      <div
        className="card"
        style={{
          background: 'linear-gradient(135deg, var(--color-primary-tint), var(--color-info-tint))',
          borderColor: 'rgba(59, 130, 246, 0.28)',
        }}
      >
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <div className="d-flex align-items-center flex-wrap gap-2 mb-2">
              <span className="tag-chip tag-info">Role: {user?.role}</span>
              <span className="tag-chip tag-success">{user?.assigned_project || 'AI HRMS Portal'}</span>
              {analytics?.ai_engine?.provider && (
                <span className="tag-chip tag-warning">
                  <BrainCircuit size={12} /> {analytics.ai_engine.provider}
                </span>
              )}
            </div>
            <h2 style={{ fontSize: '1.38rem', fontWeight: 700, color: 'var(--color-heading)', margin: 0 }}>
              Welcome back, {user?.name}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              {isLeader
                ? 'Team Overview — Review leave requests, hiring progress, team goals, and HR updates.'
                : 'Your Personal Workspace — Check your leave balance, daily attendance, payslips, goals, and company policies.'}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-secondary" onClick={() => setActiveTab('documents')}>
              <FileText size={16} />
              <span>Check Policies</span>
            </button>
            <button className="btn btn-primary" onClick={onOpenChatbot}>
              <Sparkles size={16} />
              <span>Ask AI Helper</span>
            </button>
          </div>
        </div>
      </div>

      {/* Role-Aware KPI Cards */}
      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100 d-flex flex-row align-items-center gap-3" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('leaves')}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', backgroundColor: 'var(--color-primary-tint)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Calendar size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.73rem', color: 'var(--color-secondary-text)', fontWeight: 600, textTransform: 'uppercase' }}>General Leave</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{generalLeave} Days</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100 d-flex flex-row align-items-center gap-3" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('leaves')}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', backgroundColor: 'var(--color-success-tint)', color: 'var(--color-success)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <HeartPulse size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.73rem', color: 'var(--color-secondary-text)', fontWeight: 600, textTransform: 'uppercase' }}>Sick Leave</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{sickLeave} Days</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100 d-flex flex-row align-items-center gap-3" style={{ cursor: 'pointer' }} onClick={() => setActiveTab(isLeader ? 'recruitment' : 'performance')}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', backgroundColor: 'var(--color-info-tint)', color: 'var(--color-info)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {isLeader ? <Briefcase size={22} /> : <Target size={22} />}
            </div>
            <div>
              <div style={{ fontSize: '0.73rem', color: 'var(--color-secondary-text)', fontWeight: 600, textTransform: 'uppercase' }}>
                {isLeader ? 'Open Job Roles' : 'Goal Progress'}
              </div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                {isLeader ? `${kpis.open_jobs ?? 0} Open` : `${kpis.avg_okr_progress ?? 0}%`}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100 d-flex flex-row align-items-center gap-3" style={{ cursor: 'pointer' }} onClick={() => setActiveTab('tickets')}>
            <div style={{ width: '46px', height: '46px', borderRadius: '12px', backgroundColor: 'var(--color-warning-tint)', color: 'var(--color-warning)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <LifeBuoy size={22} />
            </div>
            <div>
              <div style={{ fontSize: '0.73rem', color: 'var(--color-secondary-text)', fontWeight: 600, textTransform: 'uppercase' }}>Help Tickets</div>
              <div style={{ fontSize: '1.35rem', fontWeight: 700 }}>{tickets.length} Total</div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick HR Summary */}
      {analytics?.ai_insights && (
        <div className="card">
          <div className="card-header-row">
            <h3 className="card-title d-flex align-items-center gap-2">
              <BrainCircuit size={18} color="var(--color-primary)" />
              <span>Quick HR Summary</span>
            </h3>
            <button className="btn btn-secondary" style={{ padding: '4px 12px', fontSize: '0.78rem' }} onClick={() => setActiveTab('analytics')}>
              View Reports <ArrowRight size={14} />
            </button>
          </div>
          <p style={{ fontSize: '0.9rem', color: 'var(--color-heading)', marginBottom: '12px', fontWeight: 500 }}>
            {analytics.ai_insights.executive_summary}
          </p>
          <div className="d-flex flex-wrap gap-2">
            {(analytics.ai_insights.insights || []).slice(0, 3).map((ins, idx) => (
              <span key={idx} className="tag-chip tag-info" style={{ textTransform: 'none', padding: '6px 12px', fontWeight: 500 }}>
                {ins}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Recharts Row */}
      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <div className="card h-100">
            <div className="card-header-row">
              <h3 className="card-title">Recent Attendance</h3>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => setActiveTab('attendance')}>
                View Attendance
              </button>
            </div>
            <div style={{ width: '100%', height: 220 }}>
              {attTrend.length > 0 ? (
                <ResponsiveContainer>
                  <AreaChart data={attTrend}>
                    <XAxis dataKey="date" stroke="var(--color-secondary-text)" fontSize={12} />
                    <YAxis stroke="var(--color-secondary-text)" fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Area type="monotone" dataKey="checkins" stroke="#2563EB" fill="#3B82F6" fillOpacity={0.18} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100" style={{ color: 'var(--color-secondary-text)', fontSize: '0.86rem' }}>
                  {loading ? 'Loading attendance chart...' : 'Attendance check-in data will appear as sessions are logged.'}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="card h-100">
            <div className="card-header-row">
              <h3 className="card-title">Leave Request Status</h3>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => setActiveTab('leaves')}>
                View Leaves
              </button>
            </div>
            <div style={{ width: '100%', height: 220 }}>
              {leavePieData.length > 0 ? (
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={leavePieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3}>
                      {leavePieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100" style={{ color: 'var(--color-secondary-text)', fontSize: '0.86rem' }}>
                  No leave requests recorded yet.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Operational Cards */}
      <div className="row g-3">
        <div className="col-12 col-lg-4">
          <div className="card h-100">
            <div className="card-header-row">
              <h3 className="card-title d-flex align-items-center gap-2">
                <Video size={17} color="var(--color-primary)" />
                <span>Upcoming Meetings</span>
              </h3>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => setActiveTab('meetings')}>
                Schedule
              </button>
            </div>
            {meetings.length === 0 ? (
              <div style={{ color: 'var(--color-secondary-text)', fontSize: '0.85rem' }}>No upcoming meetings scheduled.</div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {meetings.slice(0, 3).map((m) => (
                  <div key={m.id} style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-card-border)', backgroundColor: 'var(--color-surface-soft)' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{m.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-secondary-text)', marginTop: '3px' }}>
                      {new Date(m.parsed_datetime).toLocaleString()} ({m.duration_minutes}m)
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card h-100">
            <div className="card-header-row">
              <h3 className="card-title d-flex align-items-center gap-2">
                <LifeBuoy size={17} color="var(--color-primary)" />
                <span>Recent Help Tickets</span>
              </h3>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => setActiveTab('tickets')}>
                View All
              </button>
            </div>
            {tickets.length === 0 ? (
              <div style={{ color: 'var(--color-secondary-text)', fontSize: '0.85rem' }}>No active tickets reported.</div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {tickets.slice(0, 3).map((t) => (
                  <div key={t.id} style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-card-border)', backgroundColor: 'var(--color-surface-soft)' }}>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span style={{ fontWeight: 600, fontSize: '0.84rem' }}>{t.category}</span>
                      <StatusChip status={t.status} />
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)' }}>
                      {t.description.slice(0, 95)}{t.description.length > 95 ? '...' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="card h-100">
            <div className="card-header-row">
              <h3 className="card-title d-flex align-items-center gap-2">
                <Bell size={17} color="var(--color-primary)" />
                <span>Latest Notices</span>
              </h3>
              <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.76rem' }} onClick={() => setActiveTab('notifications')}>
                Inbox
              </button>
            </div>
            {notifications.length === 0 ? (
              <div style={{ color: 'var(--color-secondary-text)', fontSize: '0.85rem' }}>No announcements yet.</div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {notifications.slice(0, 3).map((n) => (
                  <div key={n.id} style={{ padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-card-border)', backgroundColor: 'var(--color-surface-soft)' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{n.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary-text)', marginTop: '3px' }}>
                      {n.message.slice(0, 90)}{n.message.length > 90 ? '...' : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
