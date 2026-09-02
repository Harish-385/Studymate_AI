import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import ProfileModal from './ProfileModal';
import '../../styles/Sidebar.css';

const navItems = [
  { to: '/dashboard',   icon: '🏠', label: 'Dashboard' },
  { to: '/documents',   icon: '📄', label: 'My Documents' },
  { to: '/chat',        icon: '💬', label: 'AI Chat' },
  { to: '/study-tools', icon: '📝', label: 'Study Tools' },
];

export default function Sidebar() {
  const { user } = useAuth();
  const [showProfile, setShowProfile] = useState(false);

  return (
    <>
      <aside className="sidebar">
        {/* Logo */}
        <div className="sidebar-brand">
          <span className="sidebar-logo">🎓</span>
          <div>
            <div className="sidebar-app-name">StudyMate AI</div>
            <div className="sidebar-app-sub">Academic Assistant</div>
          </div>
        </div>

        {/* Active Module */}
        <div className="sidebar-active-module">
          <span className="module-label">Active Workspace</span>
          <div className="module-card">
            <span className="module-dot"></span>
            <span className="module-name">Study Hub</span>
          </div>
        </div>

        {/* Navigation Title */}
        <div className="sidebar-nav-header">Navigation</div>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `sidebar-nav-item ${isActive ? 'sidebar-nav-item--active' : ''}`
              }
              id={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <span className="sidebar-nav-icon">{item.icon}</span>
              <span className="sidebar-nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* User info & Logout */}
        <div className="sidebar-footer">
          <div 
            className="sidebar-user" 
            onClick={() => setShowProfile(true)} 
            style={{ cursor: 'pointer' }}
            title="Edit Profile & Curriculum"
          >
            <div className="sidebar-user-avatar">
              {user?.first_name?.[0] || user?.username?.[0] || '?'}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">
                {user?.first_name ? `${user.first_name}` : user?.username}
              </div>
              <div className="sidebar-user-email">Settings ⚙️</div>
            </div>
          </div>
        </div>
      </aside>

      <ProfileModal isOpen={showProfile} onClose={() => setShowProfile(false)} />
    </>
  );
}
