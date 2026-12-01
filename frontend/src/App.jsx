import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { apiFetch } from './api';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import InnowellChatbot from './components/InnowellChatbot';

import Login from './pages/Login';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import EmployeeDirectory from './pages/EmployeeDirectory';
import LeaveManagement from './pages/LeaveManagement';
import MeetingScheduler from './pages/MeetingScheduler';
import TicketDesk from './pages/TicketDesk';
import PayrollAttendance from './pages/PayrollAttendance';
import ProfileSettings from './pages/ProfileSettings';
import RecruitmentATS from './pages/RecruitmentATS';
import PerformanceManagement from './pages/PerformanceManagement';
import HRDocumentsRAG from './pages/HRDocumentsRAG';
import NotificationsCenter from './pages/NotificationsCenter';
import HRAnalytics from './pages/HRAnalytics';

export default function App() {
  const { user, loading } = useAuth();
  const [authView, setAuthView] = useState('login');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnread = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch('/notifications/unread-count');
      setUnreadCount(res?.unread_count || 0);
    } catch {
      // silent
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshUnread();
    }
  }, [user, activeTab, refreshUnread]);

  if (loading) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-shell-bg)', color: 'var(--color-secondary-text)' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="innowell-logo-badge" style={{ margin: '0 auto 16px auto', width: '56px', height: '56px', fontSize: '1.3rem' }}>AI</div>
          <div style={{ fontWeight: 600, fontSize: '1.1rem', color: 'var(--color-heading)' }}>Loading AI HRMS Portal...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    if (authView === 'signup') {
      return <Signup onSwitchToLogin={() => setAuthView('login')} />;
    }
    if (authView === 'forgot') {
      return <ForgotPassword onSwitchToLogin={() => setAuthView('login')} />;
    }
    return (
      <Login
        onSwitchToSignup={() => setAuthView('signup')}
        onSwitchToForgot={() => setAuthView('forgot')}
      />
    );
  }

  const getPageTitle = () => {
    switch (activeTab) {
      case 'dashboard': return 'Home Dashboard';
      case 'notifications': return 'Notices & Updates';
      case 'employees': return 'Team Directory';
      case 'leaves': return 'Leave Requests & Holidays';
      case 'meetings': return 'Meetings & Schedule';
      case 'tickets': return 'Help & Support Desk';
      case 'payroll': return 'Salary & Payslips';
      case 'attendance': return 'Daily Attendance';
      case 'recruitment': return 'Hiring & Candidates';
      case 'performance': return 'Goals & Reviews';
      case 'documents': return 'Company Policies & Help';
      case 'analytics': return 'Reports & Insights';
      case 'profile': return 'My Profile';
      default: return 'AI HRMS Portal';
    }
  };

  return (
    <div className="app-container">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        setMobileOpen={setMobileMenuOpen}
        unreadCount={unreadCount}
      />

      <div className="main-content">
        <Header
          title={getPageTitle()}
          onToggleChatbot={() => setChatbotOpen(!chatbotOpen)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenNotifications={() => setActiveTab('notifications')}
          unreadCount={unreadCount}
        />

        <main className="page-body">
          {activeTab === 'dashboard' && <Dashboard setActiveTab={setActiveTab} onOpenChatbot={() => setChatbotOpen(true)} />}
          {activeTab === 'notifications' && <NotificationsCenter setActiveTab={setActiveTab} onRefreshUnread={refreshUnread} />}
          {activeTab === 'employees' && <EmployeeDirectory />}
          {activeTab === 'leaves' && <LeaveManagement />}
          {activeTab === 'meetings' && <MeetingScheduler />}
          {activeTab === 'tickets' && <TicketDesk />}
          {activeTab === 'payroll' && <PayrollAttendance type="payroll" />}
          {activeTab === 'attendance' && <PayrollAttendance type="attendance" />}
          {activeTab === 'recruitment' && <RecruitmentATS />}
          {activeTab === 'performance' && <PerformanceManagement />}
          {activeTab === 'documents' && <HRDocumentsRAG />}
          {activeTab === 'analytics' && <HRAnalytics />}
          {activeTab === 'profile' && <ProfileSettings />}
        </main>
      </div>

      <InnowellChatbot isOpen={chatbotOpen} onClose={() => setChatbotOpen(false)} />

      <button
        className="chatbot-fab"
        onClick={() => setChatbotOpen(!chatbotOpen)}
        title={chatbotOpen ? 'Close AI HRMS Portal Assistant' : 'Open AI HRMS Portal Assistant'}
        aria-label="Toggle AI HRMS Portal Assistant"
      >
        {chatbotOpen ? <X size={22} color="#FFFFFF" /> : <Sparkles size={22} color="#FFFFFF" />}
      </button>
    </div>
  );
}
