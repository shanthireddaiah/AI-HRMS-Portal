import React, { useState, useEffect } from 'react';
import { apiFetch } from '../api';
import { Briefcase, UserPlus, Plus, Sparkles, Upload, FileText, MapPin, Award } from 'lucide-react';

export default function RecruitmentATS() {
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [tab, setTab] = useState('candidates');
  const [loading, setLoading] = useState(true);

  // Modals
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [candModalOpen, setCandModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [newJob, setNewJob] = useState({
    title: '',
    department: 'Artificial Intelligence',
    location: 'Bengaluru / Hybrid',
    employment_type: 'Full-Time',
    experience_range: '2-5 years',
    salary_range: '15-24 LPA',
    description: '',
    skillsText: 'Python, FastAPI, LangChain, React',
  });

  const [newCand, setNewCand] = useState({
    job_id: '',
    full_name: '',
    email: '',
    phone: '',
    resume_text: '',
    notes: '',
    file: null,
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [jobsRes, candRes] = await Promise.all([
        apiFetch('/recruitment/jobs'),
        apiFetch(`/recruitment/candidates${selectedJobId ? `?job_id=${selectedJobId}` : ''}`),
      ]);
      setJobs(jobsRes || []);
      setCandidates(candRes || []);
      if (jobsRes?.length && !newCand.job_id) {
        setNewCand((prev) => ({ ...prev, job_id: String(jobsRes[0].id) }));
      }
    } catch (err) {
      console.error('Recruitment load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedJobId]);

  const handleCreateJob = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const required_skills = newJob.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await apiFetch('/recruitment/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title: newJob.title,
          department: newJob.department,
          location: newJob.location,
          employment_type: newJob.employment_type,
          experience_range: newJob.experience_range,
          salary_range: newJob.salary_range,
          description: newJob.description,
          required_skills,
        }),
      });
      setJobModalOpen(false);
      setNewJob({ ...newJob, title: '', description: '' });
      loadData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCandidate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (newCand.file) {
        const fd = new FormData();
        fd.append('job_id', newCand.job_id);
        fd.append('full_name', newCand.full_name);
        fd.append('email', newCand.email);
        if (newCand.phone) fd.append('phone', newCand.phone);
        if (newCand.notes) fd.append('notes', newCand.notes);
        fd.append('resume_file', newCand.file);
        await apiFetch('/recruitment/candidates/upload', { method: 'POST', body: fd });
      } else {
        await apiFetch('/recruitment/candidates', {
          method: 'POST',
          body: JSON.stringify({
            job_id: Number(newCand.job_id),
            full_name: newCand.full_name,
            email: newCand.email,
            phone: newCand.phone,
            resume_text: newCand.resume_text,
            notes: newCand.notes,
          }),
        });
      }
      setCandModalOpen(false);
      setNewCand({ ...newCand, full_name: '', email: '', phone: '', resume_text: '', notes: '', file: null });
      loadData();
    } catch (err) {
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStageChange = async (candId, stage) => {
    try {
      await apiFetch(`/recruitment/candidates/${candId}/stage`, {
        method: 'PUT',
        body: JSON.stringify({ stage }),
      });
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleJobStatusChange = async (jobId, status) => {
    try {
      await apiFetch(`/recruitment/jobs/${jobId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Top Action Bar */}
      <div className="card">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h3 className="card-title d-flex align-items-center gap-2">
              <Briefcase size={19} color="var(--color-primary)" />
              <span>Hiring & Candidate Tracking</span>
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              Upload resumes (PDF or Word) to automatically find skills, score job fit, and track hiring stages.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-secondary" onClick={() => setJobModalOpen(true)}>
              <Plus size={16} />
              <span>Post New Job</span>
            </button>
            <button className="btn btn-primary" onClick={() => setCandModalOpen(true)}>
              <UserPlus size={16} />
              <span>Add & Check Candidate</span>
            </button>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3" style={{ borderTop: '1px solid var(--color-card-border)' }}>
          <div className="d-flex gap-2">
            <button className={`btn ${tab === 'candidates' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('candidates')}>
              Candidates ({candidates.length})
            </button>
            <button className={`btn ${tab === 'jobs' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('jobs')}>
              Open Jobs ({jobs.length})
            </button>
          </div>

          {tab === 'candidates' && (
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '220px' }}
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
            >
              <option value="">All Job Openings</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Candidate Pipeline */}
      {tab === 'candidates' ? (
        <div className="row g-3">
          {loading ? (
            <div className="col-12 card text-center py-4" style={{ color: 'var(--color-secondary-text)' }}>Loading candidates...</div>
          ) : candidates.length === 0 ? (
            <div className="col-12 card text-center py-4" style={{ color: 'var(--color-secondary-text)' }}>No candidates in pipeline yet.</div>
          ) : (
            candidates.map((c) => (
              <div key={c.id} className="col-12 col-lg-6">
                <div className="card h-100 d-flex flex-column justify-content-between gap-3">
                  <div>
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <h4 style={{ fontSize: '1.02rem', fontWeight: 700, margin: 0 }}>{c.full_name}</h4>
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)' }}>
                          {c.email} • {c.job_title}
                        </div>
                      </div>
                      <span
                        className={`tag-chip ${
                          c.ai_match_score >= 85 ? 'tag-success' : c.ai_match_score >= 65 ? 'tag-info' : 'tag-warning'
                        }`}
                      >
                        <Sparkles size={12} /> {c.ai_match_score}% Fit
                      </span>
                    </div>

                    {c.ai_match_summary && (
                      <div
                        style={{
                          fontSize: '0.83rem',
                          backgroundColor: 'var(--color-surface-soft)',
                          border: '1px solid var(--color-card-border)',
                          borderRadius: 'var(--radius-md)',
                          padding: '10px 12px',
                          marginBottom: '10px',
                        }}
                      >
                        {c.ai_match_summary}
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-1 mb-2">
                      {(c.parsed_skills || []).slice(0, 7).map((sk, idx) => (
                        <span key={idx} className="tag-chip tag-info" style={{ fontSize: '0.7rem' }}>{sk}</span>
                      ))}
                    </div>
                  </div>

                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2" style={{ borderTop: '1px solid var(--color-card-border)' }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--color-secondary-text)' }}>
                      {c.years_experience} yrs exp {c.resume_filename ? `• ${c.resume_filename}` : ''}
                    </div>
                    <select
                      className="form-select"
                      style={{ width: 'auto', padding: '5px 10px', fontSize: '0.82rem' }}
                      value={c.stage}
                      onChange={(e) => handleStageChange(c.id, e.target.value)}
                    >
                      <option value="applied">Applied</option>
                      <option value="screening">AI Screening</option>
                      <option value="interview">Interview</option>
                      <option value="offer">Offer Extended</option>
                      <option value="hired">Hired</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="row g-3">
          {jobs.map((j) => (
            <div key={j.id} className="col-12 col-md-6">
              <div className="card h-100 d-flex flex-column justify-content-between gap-2">
                <div>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <h4 style={{ fontSize: '1.02rem', fontWeight: 700, margin: 0 }}>{j.title}</h4>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-secondary-text)', marginTop: '2px' }}>
                        <MapPin size={13} /> {j.department} • {j.location}
                      </div>
                    </div>
                    <span className={`tag-chip ${j.status === 'open' ? 'tag-success' : 'tag-warning'}`}>{j.status}</span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', marginBottom: '10px' }}>{j.description}</p>
                  <div className="d-flex flex-wrap gap-1 mb-2">
                    {(j.required_skills || []).map((sk, idx) => (
                      <span key={idx} className="tag-chip tag-info" style={{ fontSize: '0.7rem' }}>{sk}</span>
                    ))}
                  </div>
                </div>
                <div className="d-flex justify-content-between align-items-center pt-2" style={{ borderTop: '1px solid var(--color-card-border)', fontSize: '0.8rem' }}>
                  <span><Award size={14} /> {j.experience_range} • {j.salary_range} • <strong>{j.candidate_count} applicants</strong></span>
                  <select
                    className="form-select"
                    style={{ width: 'auto', padding: '4px 10px', fontSize: '0.8rem' }}
                    value={j.status}
                    onChange={(e) => handleJobStatusChange(j.id, e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="paused">Paused</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Job Modal */}
      {jobModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3" style={{ fontWeight: 700 }}>Post a New Job</h4>
            <form onSubmit={handleCreateJob}>
              <div className="form-group">
                <label>Job Title</label>
                <input className="form-input" required value={newJob.title} onChange={(e) => setNewJob({ ...newJob, title: e.target.value })} placeholder="e.g. Staff AI Engineer" />
              </div>
              <div className="row g-2">
                <div className="col-6 form-group">
                  <label>Department</label>
                  <input className="form-input" required value={newJob.department} onChange={(e) => setNewJob({ ...newJob, department: e.target.value })} />
                </div>
                <div className="col-6 form-group">
                  <label>Experience Range</label>
                  <input className="form-input" value={newJob.experience_range} onChange={(e) => setNewJob({ ...newJob, experience_range: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Required Skills (comma-separated)</label>
                <input className="form-input" value={newJob.skillsText} onChange={(e) => setNewJob({ ...newJob, skillsText: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Role Description</label>
                <textarea className="form-textarea" rows={3} required value={newJob.description} onChange={(e) => setNewJob({ ...newJob, description: e.target.value })} />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setJobModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Saving...' : 'Post Job'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Screen Candidate Modal */}
      {candModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3 d-flex align-items-center gap-2" style={{ fontWeight: 700 }}>
              <Sparkles size={19} color="var(--color-primary)" />
              <span>Add & Score Candidate</span>
            </h4>
            <form onSubmit={handleCreateCandidate}>
              <div className="form-group">
                <label>Select Job Role</label>
                <select className="form-select" required value={newCand.job_id} onChange={(e) => setNewCand({ ...newCand, job_id: e.target.value })}>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>{j.title} ({j.department})</option>
                  ))}
                </select>
              </div>
              <div className="row g-2">
                <div className="col-6 form-group">
                  <label>Candidate Name</label>
                  <input className="form-input" required value={newCand.full_name} onChange={(e) => setNewCand({ ...newCand, full_name: e.target.value })} />
                </div>
                <div className="col-6 form-group">
                  <label>Email</label>
                  <input type="email" className="form-input" required value={newCand.email} onChange={(e) => setNewCand({ ...newCand, email: e.target.value })} />
                </div>
              </div>
              <div className="form-group">
                <label>Upload Resume (PDF, DOCX, or TXT)</label>
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  className="form-input"
                  onChange={(e) => setNewCand({ ...newCand, file: e.target.files?.[0] || null })}
                />
              </div>
              {!newCand.file && (
                <div className="form-group">
                  <label>Or Paste Resume Summary / Skills</label>
                  <textarea
                    className="form-textarea"
                    rows={3}
                    placeholder="4 years experience in Python, FastAPI, LangChain, React, MySQL..."
                    value={newCand.resume_text}
                    onChange={(e) => setNewCand({ ...newCand, resume_text: e.target.value })}
                  />
                </div>
              )}
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setCandModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  <Upload size={15} />
                  <span>{submitting ? 'Checking Resume...' : 'Check Fit & Add Candidate'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
