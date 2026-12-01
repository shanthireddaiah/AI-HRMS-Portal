import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { FileText, Search, Upload, Sparkles, BookOpen, Trash2, Database } from 'lucide-react';

export default function HRDocumentsRAG() {
  const { user } = useAuth();
  const isLeader = ['Admin', 'HR', 'Manager', 'Director'].includes(user?.role);

  const [docs, setDocs] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [ragAnswer, setRagAnswer] = useState(null);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [docForm, setDocForm] = useState({ title: '', category: 'Policy', file: null });
  const [previewDoc, setPreviewDoc] = useState(null);

  const loadDocs = async () => {
    try {
      const [docsRes, statusRes] = await Promise.all([
        apiFetch('/documents'),
        apiFetch('/documents/ai-status'),
      ]);
      setDocs(docsRes || []);
      setAiStatus(statusRes);
    } catch (err) {
      console.error('Documents load error:', err);
    }
  };

  useEffect(() => {
    loadDocs();
  }, []);

  const handleAskRag = async (e, presetQ) => {
    if (e) e.preventDefault();
    const q = (presetQ ?? question).trim();
    if (!q) return;
    if (presetQ) setQuestion(presetQ);
    setAsking(true);
    try {
      const res = await apiFetch('/documents/ask', {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });
      setRagAnswer(res);
    } catch (err) {
      alert(err.message);
    } finally {
      setAsking(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!docForm.file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('title', docForm.title);
      fd.append('category', docForm.category);
      fd.append('file', docForm.file);
      await apiFetch('/documents/upload', { method: 'POST', body: fd });
      setUploadOpen(false);
      setDocForm({ title: '', category: 'Policy', file: null });
      loadDocs();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId) => {
    if (!confirm('Delete this policy document?')) return;
    try {
      await apiFetch(`/documents/${docId}`, { method: 'DELETE' });
      loadDocs();
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePreview = async (docId) => {
    try {
      const res = await apiFetch(`/documents/${docId}/content`);
      setPreviewDoc(res);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* RAG Policy Question Answering Panel */}
      <div className="card">
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
          <div>
            <h3 className="card-title d-flex align-items-center gap-2">
              <Sparkles size={19} color="var(--color-primary)" />
              <span>Ask Company Policy Questions (AI Search)</span>
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)', margin: '4px 0 0 0' }}>
              Ask any question in plain English and get answers directly from uploaded HR PDF, Word, Excel, and text files.
            </p>
          </div>
          {aiStatus && (
            <div className="d-flex flex-wrap gap-2">
              <span className="tag-chip tag-info"><Database size={12} /> {aiStatus.indexed_chunks} Policy Sections</span>
              <span className="tag-chip tag-success">AI Search Ready</span>
            </div>
          )}
        </div>

        <form onSubmit={handleAskRag} className="d-flex gap-2 flex-wrap">
          <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
            <Search size={17} color="var(--color-secondary-text)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '38px' }}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g. What is the maternity leave rule or weekend holiday policy?"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={asking}>
            <Sparkles size={16} />
            <span>{asking ? 'Searching...' : 'Ask Question'}</span>
          </button>
        </form>

        <div className="d-flex flex-wrap gap-2 mt-2">
          {[
            'How many General and Sick leaves do employees receive?',
            'What are the hybrid work hours and VPN rules?',
            'What health insurance benefits does AI HRMS Portal provide?',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '4px 10px' }}
              onClick={() => handleAskRag(null, preset)}
            >
              {preset}
            </button>
          ))}
        </div>

        {ragAnswer && (
          <div
            className="mt-3 p-3"
            style={{
              backgroundColor: 'var(--color-surface-soft)',
              border: '1px solid var(--color-card-border)',
              borderRadius: 'var(--radius-md)',
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-primary)', marginBottom: '6px' }}>
              Answer from Company Policies ({ragAnswer.chunks_searched} sections checked)
            </div>
            <div style={{ whiteSpace: 'pre-line', fontSize: '0.88rem', lineHeight: 1.55 }}>{ragAnswer.answer}</div>

            {ragAnswer.citations?.length > 0 && (
              <div className="mt-3 pt-2" style={{ borderTop: '1px solid var(--color-card-border)' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--color-secondary-text)', marginBottom: '8px' }}>
                  Source Documents
                </div>
                <div className="row g-2">
                  {ragAnswer.citations.map((cit) => (
                    <div key={cit.index} className="col-12 col-md-6">
                      <div style={{ padding: '10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-background)', border: '1px solid var(--color-card-border)', fontSize: '0.79rem' }}>
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <strong>[{cit.index}] {cit.title}</strong>
                          <span className="tag-chip tag-info" style={{ fontSize: '0.68rem' }}>{cit.location}</span>
                        </div>
                        <div style={{ color: 'var(--color-secondary-text)' }}>{cit.excerpt}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Indexed HR Documents Repository */}
      <div className="card">
        <div className="card-header-row">
          <h3 className="card-title d-flex align-items-center gap-2">
            <BookOpen size={18} color="var(--color-primary)" />
            <span>Company Policies & HR Files ({docs.length})</span>
          </h3>
          {isLeader && (
            <button className="btn btn-primary" onClick={() => setUploadOpen(true)}>
              <Upload size={16} />
              <span>Upload Policy File</span>
            </button>
          )}
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Document Title</th>
                <th>Category</th>
                <th>File Type</th>
                <th>Sections</th>
                <th>Uploaded By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{d.title}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--color-secondary-text)' }}>{d.filename}</div>
                  </td>
                  <td><span className="tag-chip tag-info">{d.category}</span></td>
                  <td><span className="tag-chip tag-success">{d.file_type}</span></td>
                  <td>{d.chunk_count} sections</td>
                  <td>{d.uploaded_by_name}</td>
                  <td>
                    <div className="d-flex gap-2">
                      <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => handlePreview(d.id)}>
                        <FileText size={14} /> View
                      </button>
                      {['Admin', 'HR', 'Director'].includes(user?.role) && (
                        <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.78rem', color: 'var(--color-error)' }} onClick={() => handleDeleteDoc(d.id)}>
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3" style={{ fontWeight: 700 }}>Upload Company Policy</h4>
            <form onSubmit={handleUpload}>
              <div className="form-group">
                <label>Document Title</label>
                <input className="form-input" required value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} placeholder="e.g. Employee Travel & Expense Policy 2026" />
              </div>
              <div className="form-group">
                <label>Category</label>
                <select className="form-select" value={docForm.category} onChange={(e) => setDocForm({ ...docForm, category: e.target.value })}>
                  <option value="Policy">Policy</option>
                  <option value="Handbook">Handbook</option>
                  <option value="Benefits">Benefits</option>
                  <option value="Compliance">Compliance</option>
                  <option value="SOP">SOP</option>
                </select>
              </div>
              <div className="form-group">
                <label>Select File (.pdf, .docx, .xlsx, .txt, .md)</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.docx,.xlsx,.txt,.md"
                  className="form-input"
                  onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] || null })}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setUploadOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload File'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Document Preview Modal */}
      {previewDoc && (
        <div className="modal-overlay">
          <div className="modal-card" style={{ maxWidth: '680px' }}>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h4 style={{ fontWeight: 700, margin: 0 }}>{previewDoc.title}</h4>
              <span className="tag-chip tag-info">{previewDoc.file_type} • {previewDoc.chunk_count} sections</span>
            </div>
            <div
              style={{
                maxHeight: '380px',
                overflowY: 'auto',
                whiteSpace: 'pre-wrap',
                fontSize: '0.84rem',
                padding: '14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-surface-soft)',
                border: '1px solid var(--color-card-border)',
              }}
            >
              {previewDoc.content_text}
            </div>
            <div className="d-flex justify-content-end mt-3">
              <button className="btn btn-primary" onClick={() => setPreviewDoc(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
