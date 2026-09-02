import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { documentsService, chatService, academicsService } from '../services/services';
import { useNavigate } from 'react-router-dom';
import ProfileModal from '../components/layout/ProfileModal';
import '../styles/DashboardPage.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [docs, setDocs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState([]);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    Promise.all([
      documentsService.getDocuments(),
      chatService.getSessions(),
    ]).then(([docsRes, sessRes]) => {
      setDocs(docsRes.data.results || docsRes.data || []);
      setSessions(sessRes.data.results || sessRes.data || []);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // Optional curriculum check without blocking the user
  useEffect(() => {
    if (user?.semester) {
      academicsService.getSubjects(user.semester)
        .then(async (res) => {
          const subjsList = res.data.results || res.data || [];
          const richSubjects = [];
          for (const s of subjsList) {
            try {
              const unitsRes = await academicsService.getUnits(s.id);
              richSubjects.push({
                ...s,
                units: unitsRes.data.results || unitsRes.data || []
              });
            } catch {
              richSubjects.push({ ...s, units: [] });
            }
          }
          setSubjects(richSubjects);
        })
        .catch(() => {});
    }
  }, [user?.semester]);

  const readyDocs = docs.filter(d => d.status === 'ready').length;

  const stats = [
    { icon: '📄', value: docs.length,      label: 'Study Materials', color: 'var(--primary)' },
    { icon: '⚡', value: readyDocs,         label: 'Ready for AI',   color: 'var(--success)' },
    { icon: '💬', value: sessions.length,   label: 'Chat Sessions',   color: 'var(--accent)'  },
    { icon: '🎯', value: '4 Tools',        label: 'AI Study Modes',  color: '#8b5cf6' },
  ];

  const studyTools = [
    {
      icon: '📋',
      title: 'Smart Summaries',
      desc: 'Condense large lecture notes and PDFs into clear, structured takeaways.',
      tab: 'summary',
      color: '#3b82f6',
    },
    {
      icon: '❓',
      title: 'Interactive Quiz',
      desc: 'Generate multiple-choice tests with instant scoring and explanations.',
      tab: 'quiz',
      color: '#10b981',
    },
    {
      icon: '⚡',
      title: 'Quick Revision',
      desc: 'Last-minute cramming guide with flashcard-style key definitions.',
      tab: 'revision',
      color: '#f59e0b',
    },
    {
      icon: '🎓',
      title: 'Exam Solver',
      desc: 'Generate detailed 2-mark to 16-mark model answers for test questions.',
      tab: 'exam',
      color: '#8b5cf6',
    },
  ];

  return (
    <div className="page-container">
      {/* Welcome Header */}
      <div className="dashboard-welcome animate-fade-in">
        <div className="dashboard-welcome-text">
          <h1 className="page-title">
            Good {getGreeting()}, {user?.first_name || user?.username || 'Scholar'} 👋
          </h1>
          <p className="page-subtitle">
            Your universal AI study assistant is ready. Upload any document, notes, or slides to learn faster.
          </p>
        </div>
        <div className="dashboard-header-actions">
          <button className="btn btn-primary" onClick={() => navigate('/documents')}>
            📤 Upload Materials
          </button>
          <button className="btn btn-secondary" onClick={() => navigate('/chat')}>
            💬 Ask AI
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid-4" style={{ marginBottom: 32 }}>
        {stats.map((stat, i) => (
          <div key={i} className="stat-card glass-card animate-fade-in" style={{ animationDelay: `${i * 0.08}s` }}>
            <div style={{ fontSize: '1.8rem', marginBottom: 8 }}>{stat.icon}</div>
            <div className="stat-value" style={{ color: stat.color }}>{loading ? '—' : stat.value}</div>
            <div className="stat-label">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* AI Study Tools Hub */}
      <div className="dashboard-section">
        <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
          <h2 className="dashboard-section-title" style={{ marginBottom: 0 }}>✨ AI Study Tools</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/study-tools')}>
            Open All Tools →
          </button>
        </div>
        <div className="grid-2">
          {studyTools.map((tool, i) => (
            <div
              key={tool.tab}
              className="study-tool-card glass-card animate-fade-in"
              onClick={() => navigate(`/study-tools?tab=${tool.tab}`)}
              style={{ animationDelay: `${0.1 + i * 0.06}s`, cursor: 'pointer' }}
            >
              <div className="study-tool-icon-wrapper" style={{ background: `${tool.color}15`, color: tool.color }}>
                {tool.icon}
              </div>
              <div style={{ flex: 1 }}>
                <h3 className="study-tool-title">{tool.title}</h3>
                <p className="study-tool-desc">{tool.desc}</p>
              </div>
              <span className="study-tool-arrow">→</span>
            </div>
          ))}
        </div>
      </div>

      {/* My Study Materials & Documents */}
      <div className="dashboard-section">
        <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
          <h2 className="dashboard-section-title" style={{ marginBottom: 0 }}>📚 My Study Materials</h2>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/documents')}>
            Manage Documents →
          </button>
        </div>

        {docs.length === 0 ? (
          <div className="glass-card text-center" style={{ padding: '36px 24px' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>📁</div>
            <h3 style={{ fontSize: '1.1rem', color: 'var(--text-primary)', marginBottom: 8 }}>No Study Materials Uploaded Yet</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: 460, margin: '0 auto 16px' }}>
              Upload any PDF notes, lecture slides (PPTX), or Word documents. StudyMate AI will analyze and index them for smart study tools.
            </p>
            <button className="btn btn-primary" onClick={() => navigate('/documents')}>
              📤 Upload Your First Document
            </button>
          </div>
        ) : (
          <div className="doc-grid">
            {docs.slice(0, 6).map((doc) => (
              <div key={doc.id} className="doc-card-mini glass-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                  <span style={{ fontSize: '1.5rem' }}>{doc.file_type === 'pdf' ? '📄' : '📊'}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="doc-card-title-text" title={doc.title}>{doc.title}</div>
                    <div className="doc-card-sub-text">
                      {doc.file_type?.toUpperCase()} · {doc.chunk_count ? `${doc.chunk_count} chunks` : 'Indexed'}
                    </div>
                  </div>
                  <span className={`badge badge-${doc.status}`}>{doc.status}</span>
                </div>
                <div className="doc-card-quick-btns">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => navigate('/chat')}
                    style={{ flex: 1, fontSize: '0.75rem' }}
                  >
                    💬 Chat
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate('/study-tools')}
                    style={{ flex: 1, fontSize: '0.75rem' }}
                  >
                    ✨ Study
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Optional: Configured Subjects (Only shown if user actually has subjects configured) */}
      {subjects.length > 0 && (
        <div className="dashboard-section">
          <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
            <h2 className="dashboard-section-title" style={{ marginBottom: 0 }}>🎓 My Curriculum Subjects</h2>
          </div>
          <div className="grid-2">
            {subjects.map((sub) => (
              <div key={sub.id} className="glass-card" style={{ padding: 18 }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>{sub.name}</h3>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Code: {sub.code || 'N/A'}</span>
                {sub.units && sub.units.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                    {sub.units.map(u => (
                      <span key={u.id} className="badge badge-ready" style={{ fontSize: '0.7rem' }}>
                        Unit {u.number}: {u.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Chats */}
      {sessions.length > 0 && (
        <div className="dashboard-section">
          <div className="flex items-center justify-between" style={{ marginBottom: 16 }}>
            <h2 className="dashboard-section-title" style={{ marginBottom: 0 }}>💬 Recent AI Chats</h2>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/chat')}>View all chats →</button>
          </div>
          <div className="doc-list">
            {sessions.slice(0, 4).map((s) => (
              <div
                key={s.id}
                className="doc-list-item glass-card"
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/chat?session=${s.id}`)}
              >
                <span className="doc-icon">💬</span>
                <div className="doc-info">
                  <div className="doc-name">{s.title || 'Study Discussion'}</div>
                  <div className="doc-meta">Click to resume conversation</div>
                </div>
                <span className="quick-action-arrow">→</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}
