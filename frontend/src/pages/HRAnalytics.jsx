import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch, apiDownloadBlob } from '../api';
import { BarChart3, Download, BrainCircuit, Shield } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';

export default function HRAnalytics() {
  const { user } = useAuth();
  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  const [data, setData] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await apiFetch('/analytics/overview');
        setData(res);
        if (['Admin', 'HR', 'Director'].includes(user?.role)) {
          const logs = await apiFetch('/analytics/audit-logs').catch(() => []);
          setAuditLogs(logs || []);
        }
      } catch (err) {
        console.error(err);
      }
    };
    load();
  }, [user?.role]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await apiDownloadBlob('/analytics/export-excel', 'AI_HRMS_Portal_Enterprise_Report.xlsx');
    } catch (err) {
      alert(err.message);
    } finally {
      setExporting(false);
    }
  };

  if (!data) {
    return <div className="card text-center py-5">Loading Reports & Insights...</div>;
  }

  const { kpis, charts, ai_insights } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header Banner */}
      <div className="card">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 className="card-title d-flex align-items-center gap-2">
              <BarChart3 size={19} color="var(--color-primary)" />
              <span>Team Reports & Simple Insights</span>
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              See clear charts on team size, attendance, hiring, support tickets, and download Excel reports.
            </p>
          </div>
          {isLeader && (
            <button className="btn btn-primary" onClick={handleExportExcel} disabled={exporting}>
              <Download size={16} />
              <span>{exporting ? 'Preparing Excel...' : 'Download Excel Report'}</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="row g-3">
        {[
          { label: 'Total Team Members', value: kpis.total_employees },
          { label: 'Attendance Rate', value: `${kpis.attendance_rate}%` },
          { label: 'Average Goal Progress', value: `${kpis.avg_okr_progress}%` },
          { label: 'Policy Sections', value: kpis.rag_chunks_count },
        ].map((item) => (
          <div key={item.label} className="col-6 col-md-3">
            <div className="card text-center">
              <div style={{ fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--color-secondary-text)' }}>{item.label}</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-primary)', marginTop: '4px' }}>{item.value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* AI Workforce Insights */}
      <div className="card">
        <h4 className="card-title d-flex align-items-center gap-2 mb-2">
          <BrainCircuit size={18} color="var(--color-primary)" />
          <span>Quick AI Summary</span>
        </h4>
        <p style={{ fontSize: '0.9rem', marginBottom: '10px' }}>{ai_insights?.executive_summary}</p>
        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.84rem', color: 'var(--color-secondary-text)' }}>
          {(ai_insights?.insights || []).map((ins, i) => (
            <li key={i} className="mb-1">{ins}</li>
          ))}
        </ul>
      </div>

      {/* Charts Row */}
      <div className="row g-3">
        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <h4 className="card-title mb-3">Team Members by Department</h4>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={charts.headcount_by_domain || []}>
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-secondary-text)" />
                  <YAxis allowDecimals={false} fontSize={12} stroke="var(--color-secondary-text)" />
                  <Tooltip />
                  <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <h4 className="card-title mb-3">Hiring Stages</h4>
            <div style={{ width: '100%', height: 240 }}>
              <ResponsiveContainer>
                <BarChart data={charts.recruitment_funnel || []}>
                  <XAxis dataKey="stage" fontSize={12} stroke="var(--color-secondary-text)" />
                  <YAxis allowDecimals={false} fontSize={12} stroke="var(--color-secondary-text)" />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4F46E5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <h4 className="card-title mb-3">Help Tickets by Topic</h4>
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={charts.tickets_by_category || []}>
                  <XAxis dataKey="name" fontSize={11} stroke="var(--color-secondary-text)" />
                  <YAxis allowDecimals={false} fontSize={12} stroke="var(--color-secondary-text)" />
                  <Tooltip />
                  <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="card h-100">
            <h4 className="card-title mb-3">Attendance Check-ins Trend</h4>
            <div style={{ width: '100%', height: 220 }}>
              <ResponsiveContainer>
                <AreaChart data={charts.attendance_trend || []}>
                  <XAxis dataKey="date" fontSize={12} stroke="var(--color-secondary-text)" />
                  <YAxis allowDecimals={false} fontSize={12} stroke="var(--color-secondary-text)" />
                  <Tooltip />
                  <Area type="monotone" dataKey="checkins" stroke="#0284C7" fill="#38BDF8" fillOpacity={0.22} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Security Audit Trail (Admin/HR/Director) */}
      {auditLogs.length > 0 && (
        <div className="card">
          <h4 className="card-title d-flex align-items-center gap-2 mb-3">
            <Shield size={17} color="var(--color-primary)" />
            <span>Recent Activity Log</span>
          </h4>
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Resource</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 12).map((l) => (
                  <tr key={l.id}>
                    <td><span className="tag-chip tag-info">{l.action}</span></td>
                    <td>{l.user_email || 'System'}</td>
                    <td>{l.resource}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)' }}>{l.details}</td>
                    <td style={{ fontSize: '0.78rem' }}>{new Date(l.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
