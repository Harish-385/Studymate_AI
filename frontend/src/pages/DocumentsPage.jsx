import { useState, useEffect, useRef } from 'react';
import { documentsService, academicsService } from '../services/services';
import '../styles/DocumentsPage.css';

function UploadZone({ onUpload }) {
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState([]);
  const [units, setUnits] = useState([]);
  const [form, setForm] = useState({ unit: '', title: '' });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef();

  useEffect(() => {
    // Load all units (flattened) for the dropdown
    async function loadUnits() {
      try {
        const depts = await academicsService.getDepartments();
        const deptList = depts.data.results || depts.data;
        let allUnits = [];
        for (const dept of deptList) {
          const yrs = await academicsService.getYears(dept.id);
          for (const yr of (yrs.data.results || yrs.data)) {
            const sems = await academicsService.getSemesters(yr.id);
            for (const sem of (sems.data.results || sems.data)) {
              const subjs = await academicsService.getSubjects(sem.id);
              for (const subj of (subjs.data.results || subjs.data)) {
                const unitRes = await academicsService.getUnits(subj.id);
                const unitList = unitRes.data.results || unitRes.data;
                allUnits = allUnits.concat(unitList.map(u => ({
                  ...u,
                  label: `${dept.code} › ${yr.year_label} › Sem ${sem.number} › ${subj.name} › Unit ${u.number}`,
                })));
              }
            }
          }
        }
        setUnits(allUnits);
      } catch {}
    }
    loadUnits();
  }, []);

  const handleDrop = (e) => {
    e.preventDefault(); setDragging(false);
    const selectedFiles = Array.from(e.dataTransfer.files);
    if (selectedFiles.length > 0) {
      setFiles(prev => [...prev, ...selectedFiles]);
      if (files.length === 0 && selectedFiles.length === 1) {
        setForm((prev) => ({ ...prev, title: selectedFiles[0].name.replace(/\.[^.]+$/, '') }));
      }
    }
  };

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length > 0) {
      setFiles(prev => [...prev, ...selectedFiles]);
      if (files.length === 0 && selectedFiles.length === 1) {
        setForm((prev) => ({ ...prev, title: selectedFiles[0].name.replace(/\.[^.]+$/, '') }));
      }
    }
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      setError('Please select at least one file.'); return;
    }
    setError(''); setUploading(true);
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        if (form.unit) {
          fd.append('unit', form.unit);
        }
        const title = files.length === 1 && form.title ? form.title : file.name.replace(/\.[^.]+$/, '');
        fd.append('title', title);
        await documentsService.uploadDocument(fd);
      }
      setFiles([]); setForm({ unit: '', title: '' });
      onUpload();
    } catch (e) {
      setError(e.response?.data?.file?.[0] || e.response?.data?.detail || 'Upload failed.');
    } finally { setUploading(false); }
  };

  return (
    <div className="upload-zone-wrapper glass-card">
      <h3 className="upload-title">📤 Upload Documents</h3>

      <div
        id="drop-zone"
        className={`drop-zone ${dragging ? 'drop-zone--active' : ''} ${files.length > 0 ? 'drop-zone--has-file' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
      >
        <input ref={fileRef} type="file" accept=".pdf,.pptx,.ppt" multiple hidden onChange={handleFileChange} />
        {files.length > 0 ? (
          <div className="drop-zone-file-list" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {files.map((file, idx) => (
              <div key={idx} className="drop-zone-file" onClick={(e) => e.stopPropagation()}>
                <span className="drop-zone-file-icon">{file.name.endsWith('.pdf') ? '📄' : '📊'}</span>
                <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                  <div className="drop-zone-file-name" style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{file.name}</div>
                  <div className="drop-zone-file-size">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); setFiles(prev => prev.filter((_, i) => i !== idx)); }}>✕</button>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="drop-zone-icon">📁</div>
            <div className="drop-zone-text">
              <strong>Drop PDF or PowerPoint here</strong>
              <span>or click to browse</span>
            </div>
            <div className="drop-zone-hint">Supported: .pdf, .pptx, .ppt · Max 50MB (Multiple allowed)</div>
          </>
        )}
      </div>

      <div className="upload-fields">
        <div className="form-group">
          <label className="form-label">Document Title (Only applicable for single upload)</label>
          <input id="doc-title" type="text" className="form-input" placeholder="e.g. Unit 3 Lecture Notes"
            value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} disabled={files.length > 1} />
        </div>
        <div className="form-group">
          <label className="form-label">Select Unit (Optional)</label>
          <select id="doc-unit" className="form-select" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
            <option value="">Choose unit (Optional)...</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <button id="upload-btn" className="btn btn-primary w-full" onClick={handleUpload} disabled={uploading || files.length === 0}>
        {uploading ? <><span className="spinner" /> Processing...</> : '🚀 Upload & Process'}
      </button>
    </div>
  );
}

function DocumentCard({ doc, onDelete, onReprocess }) {
  return (
    <div className="doc-card glass-card animate-fade-in">
      <div className="doc-card-header">
        <span className="doc-card-icon">{doc.file_type === 'pdf' ? '📄' : '📊'}</span>
        <div className="doc-card-info">
          <div className="doc-card-title">{doc.title}</div>
          <div className="doc-card-meta">
            {doc.file_type?.toUpperCase()} · {(doc.file_size / 1024 / 1024).toFixed(2)}MB
          </div>
        </div>
        <span className={`badge badge-${doc.status}`}>
          {doc.status === 'processing' && <span className="spinner" style={{ width: 10, height: 10, borderWidth: 2 }} />}
          {doc.status}
        </span>
      </div>

      {doc.status === 'ready' && (
        <div className="doc-card-stats">
          <div className="doc-stat">
            <span className="doc-stat-value">{doc.chunk_count}</span>
            <span className="doc-stat-label">Chunks</span>
          </div>
          <div className="doc-stat">
            <span className="doc-stat-value">✅</span>
            <span className="doc-stat-label">Indexed</span>
          </div>
        </div>
      )}

      {doc.status === 'failed' && (
        <div className="alert alert-error" style={{ fontSize: '0.75rem', padding: '8px 12px' }}>
          {doc.error_message || 'Processing failed'}
        </div>
      )}

      <div className="doc-card-unit">{doc.unit_title}</div>

      <div className="doc-card-actions">
        {doc.status === 'failed' && (
          <button className="btn btn-secondary btn-sm" onClick={() => onReprocess(doc.id)}>🔄 Retry</button>
        )}
        <button className="btn btn-danger btn-sm" onClick={() => onDelete(doc.id)}>🗑 Delete</button>
      </div>
    </div>
  );
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const fetchDocs = async () => {
    setLoading(true);
    try {
      const r = await documentsService.getDocuments();
      setDocs(r.data.results || r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { fetchDocs(); }, []);

  // Poll for processing documents
  useEffect(() => {
    const hasProcessing = docs.some((d) => d.status === 'processing' || d.status === 'pending');
    if (!hasProcessing) return;
    const interval = setInterval(fetchDocs, 5000);
    return () => clearInterval(interval);
  }, [docs]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this document and all its chunks?')) return;
    await documentsService.deleteDocument(id);
    fetchDocs();
  };

  const handleReprocess = async (id) => {
    await documentsService.reprocessDocument(id);
    fetchDocs();
  };

  const filtered = filter === 'all' ? docs : docs.filter((d) => d.status === filter);

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">📄 My Documents</h1>
        <p className="page-subtitle">Upload and manage your academic PDFs and PowerPoint presentations</p>
      </div>

      <div className="documents-layout">
        <div className="documents-upload-panel">
          <UploadZone onUpload={fetchDocs} />
        </div>

        <div className="documents-list-panel">
          <div className="documents-list-header">
            <div className="filter-tabs">
              {['all', 'ready', 'processing', 'pending', 'failed'].map((f) => (
                <button
                  key={f}
                  id={`filter-${f}`}
                  className={`filter-tab ${filter === f ? 'filter-tab--active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="doc-count">{filtered.length} documents</span>
          </div>

          {loading ? (
            <div className="empty-state"><div className="spinner spinner-lg" /></div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">📭</div>
              <h3>No documents found</h3>
              <p>Upload a PDF or PPTX to get started with AI-powered study</p>
            </div>
          ) : (
            <div className="documents-grid">
              {filtered.map((doc) => (
                <DocumentCard key={doc.id} doc={doc} onDelete={handleDelete} onReprocess={handleReprocess} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
