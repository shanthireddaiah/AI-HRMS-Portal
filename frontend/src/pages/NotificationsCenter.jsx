import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { Bell, CheckCheck, Megaphone, ArrowRight } from 'lucide-react';

export default function NotificationsCenter({ setActiveTab, onRefreshUnread }) {
  const { user } = useAuth();
  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', priority: 'info', link_tab: 'dashboard' });

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/notifications');
      setItems(res || []);
      if (onRefreshUnread) onRefreshUnread();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PUT' });
    loadNotifications();
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'PUT' });
    loadNotifications();
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/notifications', {
        method: 'POST',
        body: JSON.stringify({ ...form, category: 'announcement' }),
      });
      setModalOpen(false);
      setForm({ title: '', message: '', priority: 'info', link_tab: 'dashboard' });
      loadNotifications();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="card">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 className="card-title d-flex align-items-center gap-2">
              <Bell size={19} color="var(--color-primary)" />
              <span>Notices & Updates</span>
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              Stay up to date on leave approvals, help tickets, reviews, and company notices.
            </p>
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-secondary" onClick={markAllRead}>
              <CheckCheck size={16} />
              <span>Mark All Read</span>
            </button>
            {isLeader && (
              <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Megaphone size={16} />
                <span>Send Notice</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="d-flex flex-column gap-2">
        {loading ? (
          <div className="card text-center py-4">Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className="card text-center py-4" style={{ color: 'var(--color-secondary-text)' }}>All caught up! No notifications yet.</div>
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              className="card"
              style={{
                borderLeft: n.is_read ? '1px solid var(--color-card-border)' : '4px solid var(--color-primary)',
                opacity: n.is_read ? 0.85 : 1,
                padding: '16px 20px',
              }}
            >
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`tag-chip ${n.priority === 'urgent' ? 'tag-error' : n.priority === 'warning' ? 'tag-warning' : 'tag-info'}`}>
                      {n.category}
                    </span>
                    {!n.is_read && <span className="tag-chip tag-success">Unread</span>}
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-secondary-text)' }}>
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--color-secondary-text)', marginTop: '4px' }}>{n.message}</div>
                </div>
                <div className="d-flex gap-2">
                  {n.link_tab && (
                    <button className="btn btn-secondary" style={{ padding: '5px 10px', fontSize: '0.78rem' }} onClick={() => setActiveTab(n.link_tab)}>
                      Open <ArrowRight size={13} />
                    </button>
                  )}
                  {!n.is_read && (
                    <button className="btn btn-primary" style={{ padding: '5px 10px', fontSize: '0.78rem' }} onClick={() => markRead(n.id)}>
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3" style={{ fontWeight: 700 }}>Send Company Notice</h4>
            <form onSubmit={handlePublish}>
              <div className="form-group">
                <label>Notice Title</label>
                <input className="form-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="row g-2">
                <div className="col-6 form-group">
                  <label>Priority</label>
                  <select className="form-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option value="info">Info</option>
                    <option value="warning">Important</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
                <div className="col-6 form-group">
                  <label>Target Module</label>
                  <select className="form-select" value={form.link_tab} onChange={(e) => setForm({ ...form, link_tab: e.target.value })}>
                    <option value="dashboard">Dashboard</option>
                    <option value="documents">HR Documents</option>
                    <option value="leaves">Leaves</option>
                    <option value="performance">Performance</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label>Message</label>
                <textarea className="form-textarea" rows={3} required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish Broadcast</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
