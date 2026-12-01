import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { Target, Plus, Sparkles, Star, CheckCircle2 } from 'lucide-react';

export default function PerformanceManagement() {
  const { user } = useAuth();
  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  const [reviews, setReviews] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);

  const [newOkr, setNewOkr] = useState({
    user_id: '',
    review_period: 'Q4 2026',
    okr_title: '',
    okr_progress: 50,
    self_rating: 4.0,
    employee_self_review: '',
  });

  const [managerEval, setManagerEval] = useState({
    okr_progress: 80,
    manager_rating: 4.5,
    manager_feedback: '',
    status: 'reviewed',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [revRes, empRes] = await Promise.all([
        apiFetch('/performance/reviews'),
        isLeader ? apiFetch('/employees') : Promise.resolve([]),
      ]);
      setReviews(revRes || []);
      setEmployees(empRes || []);
    } catch (err) {
      console.error('Performance load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateOkr = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/performance/reviews', {
        method: 'POST',
        body: JSON.stringify({
          user_id: newOkr.user_id ? Number(newOkr.user_id) : undefined,
          review_period: newOkr.review_period,
          okr_title: newOkr.okr_title,
          okr_progress: Number(newOkr.okr_progress),
          self_rating: Number(newOkr.self_rating),
          employee_self_review: newOkr.employee_self_review,
        }),
      });
      setCreateOpen(false);
      setNewOkr({ ...newOkr, okr_title: '', employee_self_review: '' });
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSubmitManagerEval = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    try {
      await apiFetch(`/performance/reviews/${reviewTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          okr_progress: Number(managerEval.okr_progress),
          manager_rating: Number(managerEval.manager_rating),
          manager_feedback: managerEval.manager_feedback,
          status: 'reviewed',
        }),
      });
      setReviewTarget(null);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <div className="card">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 className="card-title d-flex align-items-center gap-2">
              <Target size={19} color="var(--color-primary)" />
              <span>Goals & Performance Reviews</span>
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              Track work goals, submit self-reviews, and share manager feedback with helpful AI summaries.
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} />
            <span>Add Goal / Review</span>
          </button>
        </div>
      </div>

      <div className="row g-3">
        {loading ? (
          <div className="col-12 card text-center py-4">Loading goals & reviews...</div>
        ) : reviews.length === 0 ? (
          <div className="col-12 card text-center py-4" style={{ color: 'var(--color-secondary-text)' }}>No goals or reviews added yet.</div>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="col-12 col-lg-6">
              <div className="card h-100 d-flex flex-column justify-content-between gap-3">
                <div>
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <span className="tag-chip tag-info mb-1">{r.review_period}</span>
                      <h4 style={{ fontSize: '1.02rem', fontWeight: 700, margin: '4px 0 0 0' }}>{r.okr_title}</h4>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)' }}>
                        {r.employee_name} {r.reviewer_name ? `• Reviewer: ${r.reviewer_name}` : ''}
                      </div>
                    </div>
                    <span className={`tag-chip ${r.status === 'reviewed' ? 'tag-success' : 'tag-warning'}`}>
                      {r.status}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-3 mt-2">
                    <div className="d-flex justify-content-between" style={{ fontSize: '0.78rem', fontWeight: 600, marginBottom: '4px' }}>
                      <span>Goal Progress</span>
                      <span>{r.okr_progress}%</span>
                    </div>
                    <div className="progress" style={{ height: '8px', backgroundColor: 'var(--color-surface-soft)' }}>
                      <div
                        className="progress-bar"
                        style={{
                          width: `${r.okr_progress}%`,
                          backgroundColor: r.okr_progress >= 80 ? 'var(--color-success)' : 'var(--color-primary)',
                        }}
                      />
                    </div>
                  </div>

                  {r.employee_self_review && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--color-secondary-text)', marginBottom: '8px' }}>
                      <strong>Self-Review:</strong> {r.employee_self_review}
                    </div>
                  )}

                  {r.ai_feedback_summary && (
                    <div
                      style={{
                        fontSize: '0.82rem',
                        backgroundColor: 'var(--color-primary-tint)',
                        borderRadius: 'var(--radius-md)',
                        padding: '10px 12px',
                        color: 'var(--color-heading)',
                      }}
                    >
                      <div className="d-flex align-items-center gap-1 mb-1" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                        <Sparkles size={14} /> AI Review Summary
                      </div>
                      {r.ai_feedback_summary}
                    </div>
                  )}
                </div>

                <div className="d-flex justify-content-between align-items-center pt-2" style={{ borderTop: '1px solid var(--color-card-border)', fontSize: '0.82rem' }}>
                  <div className="d-flex gap-3">
                    <span><Star size={14} color="#F59E0B" /> Self: <strong>{r.self_rating ?? '—'}</strong></span>
                    <span><CheckCircle2 size={14} color="var(--color-success)" /> Manager: <strong>{r.manager_rating ?? '—'}</strong></span>
                  </div>
                  {isLeader && (
                    <button
                      className="btn btn-secondary"
                      style={{ padding: '5px 12px', fontSize: '0.78rem' }}
                      onClick={() => {
                        setReviewTarget(r);
                        setManagerEval({
                          okr_progress: r.okr_progress,
                          manager_rating: r.manager_rating || 4.5,
                          manager_feedback: r.manager_feedback || '',
                          status: 'reviewed',
                        });
                      }}
                    >
                      Evaluate & Summarize
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create OKR Modal */}
      {createOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3" style={{ fontWeight: 700 }}>Add Goal & Self-Review</h4>
            <form onSubmit={handleCreateOkr}>
              {isLeader && employees.length > 0 && (
                <div className="form-group">
                  <label>Employee (Optional - defaults to yourself)</label>
                  <select className="form-select" value={newOkr.user_id} onChange={(e) => setNewOkr({ ...newOkr, user_id: e.target.value })}>
                    <option value="">Myself ({user?.name})</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.name} ({emp.role})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="row g-2">
                <div className="col-6 form-group">
                  <label>Review Period</label>
                  <input className="form-input" required value={newOkr.review_period} onChange={(e) => setNewOkr({ ...newOkr, review_period: e.target.value })} />
                </div>
                <div className="col-3 form-group">
                  <label>Progress %</label>
                  <input type="number" min="0" max="100" className="form-input" value={newOkr.okr_progress} onChange={(e) => setNewOkr({ ...newOkr, okr_progress: e.target.value })} />
                </div>
                <div className="col-3 form-group">
                  <label>Self Rating (1-5)</label>
                  <input type="number" step="0.1" min="1" max="5" className="form-input" value={newOkr.self_rating} onChange={(e) => setNewOkr({ ...newOkr, self_rating: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Goal Title</label>
                <input className="form-input" required value={newOkr.okr_title} onChange={(e) => setNewOkr({ ...newOkr, okr_title: e.target.value })} placeholder="e.g. Complete mobile app update on time" />
              </div>
              <div className="form-group">
                <label>Your Notes</label>
                <textarea className="form-textarea" rows={3} value={newOkr.employee_self_review} onChange={(e) => setNewOkr({ ...newOkr, employee_self_review: e.target.value })} />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Goal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manager Evaluation Modal */}
      {reviewTarget && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-2" style={{ fontWeight: 700 }}>Evaluate: {reviewTarget.employee_name}</h4>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)' }}>{reviewTarget.okr_title}</p>
            <form onSubmit={handleSubmitManagerEval}>
              <div className="row g-2">
                <div className="col-6 form-group">
                  <label>Verified Progress %</label>
                  <input type="number" min="0" max="100" className="form-input" value={managerEval.okr_progress} onChange={(e) => setManagerEval({ ...managerEval, okr_progress: e.target.value })} />
                </div>
                <div className="col-6 form-group">
                  <label>Manager Rating (1-5)</label>
                  <input type="number" step="0.1" min="1" max="5" className="form-input" value={managerEval.manager_rating} onChange={(e) => setManagerEval({ ...managerEval, manager_rating: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Manager Feedback (AI Summary will auto-generate)</label>
                <textarea className="form-textarea" rows={3} required value={managerEval.manager_feedback} onChange={(e) => setManagerEval({ ...managerEval, manager_feedback: e.target.value })} />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setReviewTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Submit Review & AI Summary</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
