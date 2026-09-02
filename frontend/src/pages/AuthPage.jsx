import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/AuthPage.css';

function LoginForm({ onSwitch }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} id="login-form">
      <div className="auth-form-header">
        <h2>Welcome back 👋</h2>
        <p>Sign in to your StudyMate AI workspace</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-group">
        <label className="form-label">Email Address</label>
        <input
          id="login-email"
          type="email"
          className="form-input"
          placeholder="you@college.edu"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          required
          autoComplete="email"
        />
      </div>

      <div className="form-group">
        <label className="form-label">Password</label>
        <input
          id="login-password"
          type="password"
          className="form-input"
          placeholder="••••••••"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          required
          autoComplete="current-password"
        />
      </div>

      <button id="login-submit" type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
        {loading ? <><span className="spinner" /> Signing in...</> : '→ Sign In'}
      </button>

      <p className="auth-switch-text">
        Don't have an account?{' '}
        <button type="button" className="auth-link" onClick={onSwitch}>Create one free</button>
      </p>
    </form>
  );
}

function RegisterForm({ onSwitch }) {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    first_name: '', last_name: '', username: '', email: '',
    institution: '', password: '', password2: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.password2) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      if (typeof data === 'object') {
        const firstError = Object.values(data)[0];
        setError(Array.isArray(firstError) ? firstError[0] : firstError);
      } else {
        setError('Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit} id="register-form">
      <div className="auth-form-header">
        <h2>Join StudyMate AI 🎓</h2>
        <p>Create your academic workspace</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="grid-2">
        <div className="form-group">
          <label className="form-label">First Name</label>
          <input id="reg-first-name" type="text" className="form-input" placeholder="Harish"
            value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} required />
        </div>
        <div className="form-group">
          <label className="form-label">Last Name</label>
          <input id="reg-last-name" type="text" className="form-input" placeholder="S"
            value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} required />
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Username</label>
        <input id="reg-username" type="text" className="form-input" placeholder="harish_s"
          value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required />
      </div>

      <div className="form-group">
        <label className="form-label">Email Address</label>
        <input id="reg-email" type="email" className="form-input" placeholder="you@college.edu"
          value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      </div>

      <div className="form-group">
        <label className="form-label">Institution (optional)</label>
        <input id="reg-institution" type="text" className="form-input" placeholder="Your College / University"
          value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} />
      </div>

      <div className="grid-2">
        <div className="form-group">
          <label className="form-label">Password</label>
          <input id="reg-password" type="password" className="form-input" placeholder="••••••••"
            value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        </div>
        <div className="form-group">
          <label className="form-label">Confirm Password</label>
          <input id="reg-password2" type="password" className="form-input" placeholder="••••••••"
            value={form.password2} onChange={(e) => setForm({ ...form, password2: e.target.value })} required />
        </div>
      </div>

      <button id="register-submit" type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
        {loading ? <><span className="spinner" /> Creating account...</> : '🚀 Get Started Free'}
      </button>

      <p className="auth-switch-text">
        Already have an account?{' '}
        <button type="button" className="auth-link" onClick={onSwitch}>Sign in</button>
      </p>
    </form>
  );
}

export default function AuthPage() {
  const [mode, setMode] = useState('login');

  return (
    <div className="auth-page">
      {/* Animated background */}
      <div className="auth-bg">
        <div className="auth-bg-orb auth-bg-orb-1" />
        <div className="auth-bg-orb auth-bg-orb-2" />
        <div className="auth-bg-orb auth-bg-orb-3" />
      </div>

      <div className="auth-container">
        {/* Left panel */}
        <div className="auth-left">
          <div className="auth-brand">
            <div className="auth-logo">🎓</div>
            <h1 className="gradient-text">StudyMate AI</h1>
            <p className="auth-tagline">
              Turn your scattered academic materials into an intelligent, searchable learning space.
            </p>
          </div>

          <div className="auth-features">
            {[
              { icon: '📄', title: 'Upload PDFs & PPTs', desc: 'Lecture notes, textbooks, question banks' },
              { icon: '🧠', title: 'RAG-Powered Answers', desc: 'Answers grounded in YOUR study material' },
              { icon: '📝', title: 'Quiz & Summaries', desc: 'Generate MCQs, summaries, exam answers' },
              { icon: '⚡', title: 'Powered by Groq', desc: 'Ultra-fast Llama 3 responses' },
            ].map((f, i) => (
              <div key={i} className="auth-feature-item">
                <span className="auth-feature-icon">{f.icon}</span>
                <div>
                  <div className="auth-feature-title">{f.title}</div>
                  <div className="auth-feature-desc">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right panel */}
        <div className="auth-right">
          <div className="auth-card glass-card animate-fade-in">
            {mode === 'login'
              ? <LoginForm onSwitch={() => setMode('register')} />
              : <RegisterForm onSwitch={() => setMode('login')} />
            }
          </div>
        </div>
      </div>
    </div>
  );
}
