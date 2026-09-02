import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { chatService, academicsService, documentsService } from '../services/services';
import ReactMarkdown from 'react-markdown';
import '../styles/ChatPage.css';

function TypingIndicator() {
  return (
    <div className="chat-bubble chat-bubble--assistant">
      <div className="chat-avatar chat-avatar--ai">🤖</div>
      <div className="typing-indicator">
        <span /><span /><span />
      </div>
    </div>
  );
}

function SourcesPanel({ sources }) {
  if (!sources || sources.length === 0) return null;
  return (
    <div className="sources-panel">
      <div className="sources-title">📚 Sources from your materials</div>
      {sources.map((s, i) => (
        <div key={i} className="source-item">
          <div className="source-doc">{s.document_title}</div>
          <div className="source-meta">
            {s.section && <span>{s.section}</span>}
            {s.page && <span>Page {s.page}</span>}
            <span className="source-score">{Math.round(s.similarity * 100)}% match</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  const [showSources, setShowSources] = useState(false);

  let displayContent = message.content;

  if (!isUser && displayContent) {
    displayContent = displayContent.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }

  return (
    <div className={`chat-message ${isUser ? 'chat-message--user' : 'chat-message--assistant'}`}>
      <div className={`chat-bubble ${isUser ? 'chat-bubble--user' : 'chat-bubble--assistant'}`}>
        {!isUser && <div className="chat-avatar chat-avatar--ai">🤖</div>}
        <div className="chat-content">
          {isUser ? (
            <p>{displayContent}</p>
          ) : (
            <ReactMarkdown>{displayContent}</ReactMarkdown>
          )}
          {!isUser && message.sources?.length > 0 && (
            <button className="sources-toggle" onClick={() => setShowSources(!showSources)}>
              📚 {showSources ? 'Hide' : 'Show'} {message.sources.length} source{message.sources.length > 1 ? 's' : ''}
            </button>
          )}
          {showSources && <SourcesPanel sources={message.sources} />}
        </div>
        {isUser && <div className="chat-avatar chat-avatar--user">👤</div>}
      </div>
      <div className={`chat-time ${isUser ? 'chat-time--right' : ''}`}>
        {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </div>
    </div>
  );
}

function SessionSidebar({ sessions, activeId, onSelect, onCreate, onDelete }) {
  return (
    <div className="chat-sessions">
      <div className="chat-sessions-header">
        <span>💬 Chats</span>
        <button id="new-chat-btn" className="btn btn-primary btn-sm" onClick={onCreate}>+ New</button>
      </div>
      <div className="chat-sessions-list">
        {sessions.length === 0 && (
          <div className="empty-state" style={{ padding: 24 }}>
            <div style={{ fontSize: '2rem' }}>💬</div>
            <p style={{ fontSize: '0.8rem' }}>No chats yet</p>
          </div>
        )}
        {sessions.map((s) => (
          <div
            key={s.id}
            id={`session-${s.id}`}
            className={`session-item ${activeId === s.id ? 'session-item--active' : ''}`}
            onClick={() => onSelect(s)}
          >
            <div className="session-title">{s.title}</div>
            <div className="session-meta">{s.message_count} msg · {s.unit_title || 'General'}</div>
            <button className="session-delete" onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ChatPage() {
  const [searchParams] = useSearchParams();
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [units, setUnits] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedUnit, setSelectedUnit] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadSessions();
    loadUnits();
  }, []);

  useEffect(() => {
    const sid = searchParams.get('session');
    if (sid && sessions.length > 0) {
      const s = sessions.find(x => String(x.id) === sid);
      if (s) selectSession(s);
    }
  }, [sessions, searchParams]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadSessions = async () => {
    const r = await chatService.getSessions();
    setSessions(r.data.results || r.data);
  };

  const loadUnits = async () => {
    try {
      const docRes = await documentsService.getDocuments();
      const docsList = docRes.data.results || docRes.data;
      setDocuments(docsList.filter(d => d.status === 'ready'));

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
              const ur = await academicsService.getUnits(subj.id);
              allUnits = allUnits.concat((ur.data.results || ur.data).map(u => ({
                ...u,
                label: `${subj.name} › Unit ${u.number}: ${u.title}`,
              })));
            }
          }
        }
      }
      setUnits(allUnits);
    } catch {}
  };

  const selectSession = async (session) => {
    setActiveSession(session);
    if (session.unit) setSelectedUnit(`unit_${session.unit}`);
    const r = await chatService.getSession(session.id);
    setMessages(r.data.messages || []);
  };

  const createSession = async () => {
    const u_id = selectedUnit.startsWith('unit_') ? selectedUnit.replace('unit_', '') : null;
    const r = await chatService.createSession({ title: 'New Chat', unit: u_id || null });
    await loadSessions();
    setActiveSession(r.data);
    setMessages([]);
  };

  const deleteSession = async (id) => {
    if (!confirm('Delete this chat?')) return;
    await chatService.deleteSession(id);
    if (activeSession?.id === id) { setActiveSession(null); setMessages([]); }
    loadSessions();
  };

  const sendMessage = async () => {
    if (!input.trim() || sending || !activeSession) return;
    const content = input.trim();
    setInput('');
    setSending(true);

    // Optimistic user message
    const tempUserMsg = { id: Date.now(), role: 'user', content, sources: [], created_at: new Date().toISOString() };
    setMessages((m) => [...m, tempUserMsg]);

    let doc_id = null;
    let u_id = null;
    if (selectedUnit.startsWith('doc_')) doc_id = selectedUnit.replace('doc_', '');
    else if (selectedUnit.startsWith('unit_')) u_id = selectedUnit.replace('unit_', '');

    try {
      const r = await chatService.sendMessage(activeSession.id, {
        content,
        unit_id: u_id || null,
        document_id: doc_id || null,
      });
      setMessages((m) => [
        ...m.filter((x) => x.id !== tempUserMsg.id),
        r.data.user_message,
        r.data.assistant_message,
      ]);
      loadSessions();
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== tempUserMsg.id));
      alert('Failed to send message. Check your connection.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const suggestions = [
    'Explain the key concepts from this unit',
    'Generate 5 important questions for exam',
    'Summarize the main topics covered',
    'What are the formulas I need to remember?',
  ];

  return (
    <div className="chat-page">
      <SessionSidebar
        sessions={sessions}
        activeId={activeSession?.id}
        onSelect={selectSession}
        onCreate={createSession}
        onDelete={deleteSession}
      />

      <div className="chat-main">
        {/* Header */}
        <div className="chat-header">
          <div className="chat-header-info">
            <h2>{activeSession ? activeSession.title : '💬 AI Chat'}</h2>
            <p className="chat-header-sub">
              {activeSession ? 'Ask questions from your uploaded study materials' : 'Select or create a chat to start'}
            </p>
          </div>
          <div className="chat-header-controls">
            <select
              id="chat-unit-select"
              className="form-select"
              style={{ width: 260, fontSize: '0.8rem' }}
              value={selectedUnit}
              onChange={(e) => setSelectedUnit(e.target.value)}
            >
              <option value="">All uploaded documents</option>
              {documents.length > 0 && (
                <optgroup label="Documents">
                  {documents.map((d) => <option key={`doc_${d.id}`} value={`doc_${d.id}`}>{d.title}</option>)}
                </optgroup>
              )}
              {units.length > 0 && (
                <optgroup label="Units">
                  {units.map((u) => <option key={`unit_${u.id}`} value={`unit_${u.id}`}>{u.label}</option>)}
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Messages */}
        <div className="chat-messages">
          {!activeSession && (
            <div className="chat-welcome">
              <div className="chat-welcome-icon">🧠</div>
              <h2>StudyMate AI</h2>
              <p>Ask questions from your uploaded academic materials. The AI retrieves relevant context from your documents and generates grounded answers.</p>
              <div className="chat-suggestions">
                {suggestions.map((s, i) => (
                  <button key={i} className="suggestion-chip" onClick={() => { if (!activeSession) createSession().then(() => setInput(s)); else setInput(s); }}>
                    {s}
                  </button>
                ))}
              </div>
              <button className="btn btn-primary btn-lg" onClick={createSession} style={{ marginTop: 24 }}>
                🚀 Start New Chat
              </button>
            </div>
          )}

          {activeSession && messages.length === 0 && !sending && (
            <div className="chat-welcome">
              <div className="chat-welcome-icon">💬</div>
              <h2>New Conversation</h2>
              <p>Ask me anything about your study materials!</p>
              <div className="chat-suggestions">
                {suggestions.map((s, i) => (
                  <button key={i} className="suggestion-chip" onClick={() => setInput(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => <ChatMessage key={msg.id} message={msg} />)}
          {sending && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="chat-input-area">
          <div className="chat-input-box">
            <textarea
              id="chat-input"
              className="chat-textarea"
              placeholder={activeSession ? 'Ask a question from your study materials...' : 'Create or select a chat first...'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              rows={1}
              disabled={!activeSession || sending}
            />
            <button
              id="send-btn"
              className="btn btn-primary chat-send-btn"
              onClick={sendMessage}
              disabled={!input.trim() || sending || !activeSession}
            >
              {sending ? <span className="spinner" /> : '→'}
            </button>
          </div>
          <p className="chat-input-hint">Press Enter to send · Shift+Enter for new line · Answers are grounded in your uploaded materials</p>
        </div>
      </div>
    </div>
  );
}
