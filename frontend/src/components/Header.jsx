import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LogOut, Sparkles, Sun, Moon, Bell, Menu } from 'lucide-react';

export default function Header({
  title,
  onToggleChatbot,
  onOpenMobileMenu,
  onOpenNotifications,
  unreadCount = 0,
}) {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const getInitials = (name) => {
    if (!name) return 'I';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .substring(0, 2);
  };

  return (
    <header className="top-header">
      <div className="header-title-area">
        <button
          type="button"
          className="icon-btn d-inline-flex d-lg-none"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>
        <div>
          <h1>{title}</h1>
        </div>
      </div>

      <div className="header-right">
        <button
          type="button"
          className="btn btn-ai"
          onClick={onToggleChatbot}
          style={{ padding: '7px 14px' }}
        >
          <Sparkles size={16} />
          <span className="d-none d-sm-inline">Ask AI Helper</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onOpenNotifications}
          title="Notifications & Announcements"
          aria-label="Notifications"
        >
          <Bell size={17} />
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: '5px',
                right: '6px',
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: 'var(--color-error)',
              }}
            />
          )}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Theme"
        >
          {isDark ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div className="user-profile-badge d-none d-md-flex">
          <div className="avatar-circle">{getInitials(user?.name)}</div>
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--color-heading)', lineHeight: 1.2 }}>
              {user?.name}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--color-secondary-text)' }}>{user?.role}</div>
          </div>
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={logout}
          title="Sign Out"
          aria-label="Sign Out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
