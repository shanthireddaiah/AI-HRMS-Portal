import React from 'react';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  Video,
  LifeBuoy,
  Receipt,
  UserCheck,
  UserCircle,
  Briefcase,
  Target,
  FileText,
  Bell,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

export default function Sidebar({
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  unreadCount = 0,
}) {
  const { user } = useAuth();
  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  const sections = [
    {
      label: 'Main',
      items: [
        { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
        { id: 'notifications', label: 'Notices & Updates', icon: Bell, badge: unreadCount },
      ],
    },
    {
      label: 'Daily Work',
      items: [
        { id: 'employees', label: 'Team Directory', icon: Users },
        { id: 'leaves', label: 'Leave & Holidays', icon: CalendarDays },
        { id: 'attendance', label: 'Attendance', icon: UserCheck },
        { id: 'payroll', label: 'Salary & Payslips', icon: Receipt },
      ],
    },
    {
      label: 'Hiring & Goals',
      items: [
        ...(isLeader ? [{ id: 'recruitment', label: 'Hiring & Candidates', icon: Briefcase }] : []),
        { id: 'performance', label: 'Goals & Reviews', icon: Target },
      ],
    },
    {
      label: 'Help & Tools',
      items: [
        { id: 'documents', label: 'Company Policies', icon: FileText },
        { id: 'meetings', label: 'Meetings', icon: Video },
        { id: 'tickets', label: 'Help Desk', icon: LifeBuoy },
        { id: 'analytics', label: 'Reports & Insights', icon: BarChart3 },
      ],
    },
    {
      label: 'Account',
      items: [{ id: 'profile', label: 'My Profile', icon: UserCircle }],
    },
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    if (setMobileOpen) setMobileOpen(false);
  };

  return (
    <>
      <div
        className={`sidebar-backdrop ${mobileOpen ? 'mobile-open' : ''}`}
        onClick={() => setMobileOpen && setMobileOpen(false)}
      />
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div className="innowell-logo-badge" style={{ fontSize: '0.92rem' }}>AI</div>
            {!collapsed && (
              <div style={{ overflow: 'hidden' }}>
                <div className="brand-text-title">AI HRMS Portal</div>
                <div className="brand-text-subtitle">HR & Team Portal</div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn d-none d-lg-inline-flex"
            style={{ width: '28px', height: '28px', flexShrink: 0 }}
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>

          <button
            type="button"
            className="icon-btn d-inline-flex d-lg-none"
            style={{ width: '30px', height: '30px' }}
            onClick={() => setMobileOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.label}>
              {!collapsed && <div className="sidebar-section-label">{section.label}</div>}
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <div
                    key={item.id}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelect(item.id)}
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon size={18} style={{ flexShrink: 0 }} />
                    {!collapsed && (
                      <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.label}
                      </span>
                    )}
                    {!collapsed && item.badge > 0 && (
                      <span
                        className="badge rounded-pill"
                        style={{ backgroundColor: 'var(--color-error)', color: '#FFF', fontSize: '0.7rem' }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div
            style={{
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid var(--color-card-border)',
              fontSize: '0.79rem',
              color: 'var(--color-secondary-text)',
            }}
          >
            <div>Signed in as</div>
            <div style={{ fontWeight: 600, color: 'var(--color-heading)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name}
            </div>
            <div style={{ marginTop: '4px' }}>
              <span className="tag-chip tag-info">{user?.role}</span>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
