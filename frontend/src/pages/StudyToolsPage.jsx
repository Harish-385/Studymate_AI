import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { studyToolsService, documentsService } from '../services/services';
import ReactMarkdown from 'react-markdown';

import '../styles/StudyToolsPage.css';

const TABS = [
  { id: 'summary',   label: '📋 Summary',           icon: '📋' },
  { id: 'quiz',      label: '❓ Quiz',               icon: '❓' },
  { id: 'questions', label: '📝 Important Questions', icon: '📝' },
  { id: 'revision',  label: '⚡ Quick Revision',     icon: '⚡' },
  { id: 'exam',      label: '🎓 Exam Answer',        icon: '🎓' },
];

function DocumentSelector({ value, onChange, documents }) {
  return (
    <div className="form-group">
      <label className="form-label">Select Document</label>
      <select id="study-doc-select" className="form-select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a document...</option>
        {documents.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title} ({d.file_type?.toUpperCase()} · {d.unit_title || 'General'})
          </option>
        ))}
      </select>
    </div>
  );
}

function ResultBox({ content, loading, placeholder }) {
  const [copied, setCopied] = useState(false);

  if (loading) {
    return (
      <div className="result-box result-box--loading">
        <div className="spinner spinner-lg" />
        <p>Generating with StudyMate AI...</p>
      </div>
    );
  }
  if (!content) {
    return (
      <div className="result-box result-box--empty">
        <div style={{ fontSize: '2.5rem' }}>✨</div>
        <p>{placeholder}</p>
      </div>
    );
  }

  let displayContent = content.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

  const handleCopy = () => {
    navigator.clipboard.writeText(displayContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="result-box result-box--content glass-card">
      <div className="result-actions">
        <button className="btn btn-ghost btn-sm" onClick={handleCopy}>
          {copied ? '✅ Copied!' : '📋 Copy'}
        </button>
      </div>

      <div className="result-content">
        <ReactMarkdown>{displayContent}</ReactMarkdown>
      </div>
    </div>
  );
}

function parseQuizMarkdown(markdown) {
  if (!markdown) return [];
  
  const qblocks = markdown.split(/Q\s*\d+[\.:]/g);
  const questionsList = [];
  
  qblocks.forEach((block, index) => {
    if (!block.trim()) return;
    
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 4) return;
    
    let questionText = '';
    let options = {};
    let correctAnswer = '';
    let explanation = '';
    
    let optionStartIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].match(/^[A-D]\)/i) || lines[i].match(/^[A-D]\./i)) {
        optionStartIdx = i;
        break;
      }
    }
    
    if (optionStartIdx === -1) return;
    
    questionText = lines.slice(0, optionStartIdx).join(' ');
    
    for (let i = optionStartIdx; i < lines.length; i++) {
      const line = lines[i];
      const optMatch = line.match(/^([A-D])\)([\s\S]*)/i) || line.match(/^([A-D])\.([\s\S]*)/i);
      if (optMatch) {
        options[optMatch[1].toUpperCase()] = optMatch[2].trim();
      } else if (line.toLowerCase().startsWith('answer:')) {
        correctAnswer = line.replace(/answer:/i, '').trim().toUpperCase();
      } else if (line.toLowerCase().startsWith('explanation:')) {
        explanation = line.slice('explanation:'.length).trim();
        explanation += ' ' + lines.slice(i + 1).join(' ');
        break;
      }
    }
    
    const ansLetterMatch = correctAnswer.match(/[A-D]/i);
    const finalAns = ansLetterMatch ? ansLetterMatch[0].toUpperCase() : '';
    
    if (questionText && Object.keys(options).length >= 2 && finalAns) {
      questionsList.push({
        id: index,
        question: questionText,
        options,
        correctAnswer: finalAns,
        explanation: explanation || 'No explanation provided.'
      });
    }
  });
  
  return questionsList;
}

function InteractiveQuiz({ rawMarkdown, onReset }) {
  const [questions, setQuestions] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [checkedQuestions, setCheckedQuestions] = useState({});
  const [showResults, setShowResults] = useState(false);
  const [viewRaw, setViewRaw] = useState(false);

  useEffect(() => {
    if (rawMarkdown) {
      const parsed = parseQuizMarkdown(rawMarkdown);
      setQuestions(parsed);
      setCurrentIdx(0);
      setSelectedAnswers({});
      setCheckedQuestions({});
      setShowResults(false);
      setViewRaw(false);
    }
  }, [rawMarkdown]);

  if (viewRaw) {
    return (
      <div className="quiz-container">
        <div className="quiz-header">
          <h3>Raw Quiz Text</h3>
          <button className="btn btn-secondary btn-sm" onClick={() => setViewRaw(false)}>
            Back to Interactive Quiz
          </button>
        </div>
        <ResultBox content={rawMarkdown} loading={false} placeholder="" />
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="result-box result-box--empty">
        <p>⚠️ Could not parse the quiz interactive structure. You can view the raw text below.</p>
        <button className="btn btn-primary" onClick={() => setViewRaw(true)}>
          View Raw Text
        </button>
      </div>
    );
  }

  const currentQuestion = questions[currentIdx];
  const isChecked = checkedQuestions[currentQuestion.id];
  const selectedOpt = selectedAnswers[currentQuestion.id];

  const handleSelectOption = (opt) => {
    if (isChecked) return;
    setSelectedAnswers(prev => ({ ...prev, [currentQuestion.id]: opt }));
  };

  const handleCheckAnswer = () => {
    if (!selectedOpt) return;
    setCheckedQuestions(prev => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleNext = () => {
    if (currentIdx < questions.length - 1) {
      setCurrentIdx(prev => prev + 1);
    } else {
      setShowResults(true);
    }
  };

  const calculateScore = () => {
    let score = 0;
    questions.forEach(q => {
      if (selectedAnswers[q.id] === q.correctAnswer) {
        score++;
      }
    });
    return score;
  };

  if (showResults) {
    const score = calculateScore();
    const percent = Math.round((score / questions.length) * 100);
    let message = "Keep learning! You can do better.";
    if (percent >= 80) message = "Outstanding performance! You really know your stuff.";
    else if (percent >= 50) message = "Good job! You've got a solid foundation.";

    return (
      <div className="quiz-container glass-card" style={{ padding: 24 }}>
        <div className="quiz-results-card">
          <div className="quiz-score-circle">
            <div className="quiz-score-number">{score}/{questions.length}</div>
            <div className="quiz-score-label">{percent}% Score</div>
          </div>
          <div className="quiz-score-message">{message}</div>
          
          <div className="quiz-actions-row">
            <button className="btn btn-primary" onClick={onReset}>
              🔄 Generate New Quiz
            </button>
            <button className="btn btn-secondary" onClick={() => {
              setCurrentIdx(0);
              setSelectedAnswers({});
              setCheckedQuestions({});
              setShowResults(false);
            }}>
              🔁 Retake Quiz
            </button>
            <button className="btn btn-ghost" onClick={() => setViewRaw(true)}>
              📋 View Raw Text
            </button>
          </div>

          <div className="quiz-review-list">
            <h4>Review Questions</h4>
            {questions.map((q, idx) => {
              const userAns = selectedAnswers[q.id];
              const isCorrect = userAns === q.correctAnswer;
              return (
                <div key={q.id} className="quiz-review-item">
                  <div className="quiz-review-q">{idx + 1}. {q.question}</div>
                  <div className="quiz-review-ans">
                    <span>Your Answer:</span>
                    <span className={`quiz-badge ${isCorrect ? 'quiz-badge--correct' : 'quiz-badge--incorrect'}`}>
                      {userAns ? `${userAns}) ${q.options[userAns]}` : 'Skipped'}
                    </span>
                  </div>
                  {!isCorrect && (
                    <div className="quiz-review-ans">
                      <span>Correct Answer:</span>
                      <span className="quiz-badge quiz-badge--correct">
                        {q.correctAnswer}) {q.options[q.correctAnswer]}
                      </span>
                    </div>
                  )}
                  {q.explanation && (
                    <div className="quiz-explanation-box">
                      <div className="quiz-explanation-title">Explanation:</div>
                      <div>{q.explanation}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="quiz-container glass-card" style={{ padding: 24 }}>
      <div className="quiz-header">
        <div style={{ flex: 1, marginRight: 16 }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Question {currentIdx + 1} of {questions.length}
          </span>
          <div className="quiz-progress-container">
            <div 
              className="quiz-progress-bar" 
              style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }}
            />
          </div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setViewRaw(true)}>
          Raw Text
        </button>
      </div>

      <div className="quiz-question-card">
        <h3 className="quiz-question-text">{currentQuestion.question}</h3>
        
        <div className="quiz-options-list">
          {Object.entries(currentQuestion.options).map(([letter, text]) => {
            const isSelected = selectedOpt === letter;
            let btnClass = "quiz-option-btn";
            if (isSelected) btnClass += " quiz-option-btn--selected";
            
            if (isChecked) {
              if (letter === currentQuestion.correctAnswer) {
                btnClass += " quiz-option-btn--correct";
              } else if (isSelected) {
                btnClass += " quiz-option-btn--incorrect";
              }
            }

            return (
              <button 
                key={letter}
                className={btnClass}
                onClick={() => handleSelectOption(letter)}
                disabled={isChecked}
              >
                <span className="quiz-option-badge">{letter}</span>
                <span>{text}</span>
              </button>
            );
          })}
        </div>

        {selectedOpt && !isChecked && (
          <button className="btn btn-primary w-full" onClick={handleCheckAnswer}>
            Check Answer
          </button>
        )}

        {isChecked && (
          <div className="quiz-explanation-box">
            <div className="quiz-explanation-title">
              {selectedOpt === currentQuestion.correctAnswer ? '✅ Correct!' : '❌ Incorrect'}
            </div>
            <div>{currentQuestion.explanation}</div>
          </div>
        )}

        {isChecked && (
          <button className="btn btn-secondary w-full" onClick={handleNext} style={{ marginTop: 12 }}>
            {currentIdx < questions.length - 1 ? 'Next Question ➡️' : 'Finish & Show Score 🏆'}
          </button>
        )}
      </div>
    </div>
  );
}

export default function StudyToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'summary';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [documents, setDocuments] = useState([]);
  const [selectedDocument, setSelectedDocument] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  // Quiz-specific state
  const [quizCount, setQuizCount] = useState(10);
  const [quizDifficulty, setQuizDifficulty] = useState('medium');

  // Exam answer state
  const [examQuestion, setExamQuestion] = useState('');
  const [examMarks, setExamMarks] = useState(16);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && tabParam !== activeTab) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  useEffect(() => {
    setResult('');
    setError('');
  }, [activeTab]);


  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const res = await documentsService.getDocuments();
      const docsList = res.data.results || res.data;
      setDocuments(docsList.filter(d => d.status === 'ready'));
    } catch {}
  };

  const run = async () => {
    if (!selectedDocument) { setError('Please select a document first.'); return; }
    setError(''); setLoading(true); setResult('');
    try {
      let res;
      const params = { document_id: selectedDocument };
      switch (activeTab) {
        case 'summary':   
          res = await studyToolsService.getSummary(params); 
          setResult(res.data.summary); 
          break;
        case 'quiz':      
          res = await studyToolsService.getQuiz(params, quizCount, quizDifficulty); 
          setResult(res.data.quiz || res.data.raw_quiz || (typeof res.data === 'string' ? res.data : JSON.stringify(res.data))); 
          break;
        case 'questions': 
          res = await studyToolsService.getImportantQuestions(params); 
          setResult(res.data.questions); 
          break;
        case 'revision':  
          res = await studyToolsService.getQuickRevision(params); 
          setResult(res.data.revision); 
          break;
        case 'exam':
          if (!examQuestion) { setError('Please enter the exam question.'); setLoading(false); return; }
          res = await studyToolsService.getExamAnswer(params, examQuestion, examMarks);
          setResult(res.data.answer);
          break;
      }
    } catch (e) {
      setError(e.response?.data?.detail || e.response?.data?.error || 'AI generation failed. Make sure the document is fully processed.');
    } finally { setLoading(false); }

  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">📝 Study Tools</h1>
        <p className="page-subtitle">AI-powered tools to help you study smarter and ace your exams</p>
      </div>

      <div className="study-layout">
        {/* Left control panel */}
        <div className="study-panel glass-card">
          <div className="study-tabs">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                className={`study-tab ${activeTab === tab.id ? 'study-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="study-controls">
            <DocumentSelector value={selectedDocument} onChange={setSelectedDocument} documents={documents} />

            {activeTab === 'quiz' && (
              <>
                <div className="form-group">
                  <label className="form-label">Number of Questions</label>
                  <input id="quiz-count" type="number" className="form-input" min={3} max={20} value={quizCount}
                    onChange={(e) => setQuizCount(Number(e.target.value))} />
                </div>
                <div className="form-group">
                  <label className="form-label">Difficulty</label>
                  <select id="quiz-difficulty" className="form-select" value={quizDifficulty}
                    onChange={(e) => setQuizDifficulty(e.target.value)}>
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </>
            )}

            {activeTab === 'exam' && (
              <>
                <div className="form-group">
                  <label className="form-label">Exam Question</label>
                  <textarea id="exam-question" className="form-input" rows={4} placeholder="e.g. Explain overfitting with example"
                    value={examQuestion} onChange={(e) => setExamQuestion(e.target.value)}
                    style={{ resize: 'vertical' }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Marks</label>
                  <select id="exam-marks" className="form-select" value={examMarks}
                    onChange={(e) => setExamMarks(Number(e.target.value))}>
                    <option value={2}>2 Marks</option>
                    <option value={8}>8 Marks</option>
                    <option value={16}>16 Marks</option>
                  </select>
                </div>
              </>
            )}

            {error && <div className="alert alert-error">{error}</div>}

            <button id="generate-btn" className="btn btn-primary w-full btn-lg" onClick={run} disabled={loading || !selectedDocument}>
              {loading
                ? <><span className="spinner" /> Generating...</>
                : `✨ Generate ${TABS.find(t => t.id === activeTab)?.label}`
              }
            </button>
          </div>
        </div>

        {/* Right results panel */}
        <div className="study-results">
          {activeTab === 'quiz' && result && !loading ? (
            <InteractiveQuiz rawMarkdown={result} onReset={run} />
          ) : (
            <ResultBox
              content={result}
              loading={loading}
              placeholder={`Select a document and click Generate to create your ${TABS.find(t => t.id === activeTab)?.label.replace(/[^\w\s]/g, '').trim()}`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
