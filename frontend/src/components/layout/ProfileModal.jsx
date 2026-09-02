import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { academicsService } from '../../services/services';
import './ProfileModal.css';

export default function ProfileModal({ isOpen, onClose }) {
  const { user, updateProfile } = useAuth();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    institution: '',
    department: '',
    academic_year: '',
    semester: '',
  });

  const [departments, setDepartments] = useState([]);
  const [years, setYears] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Initial populate
  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        institution: user.institution || '',
        department: user.department || '',
        academic_year: user.academic_year || '',
        semester: user.semester || '',
      });
    }
  }, [user, isOpen]);

  // Load departments
  useEffect(() => {
    if (isOpen) {
      academicsService.getDepartments()
        .then(res => setDepartments(res.data.results || res.data))
        .catch(() => {});
    }
  }, [isOpen]);

  // Load years when department changes
  useEffect(() => {
    if (formData.department) {
      academicsService.getYears(formData.department)
        .then(res => setYears(res.data.results || res.data))
        .catch(() => {});
    } else {
      setYears([]);
    }
  }, [formData.department]);

  // Load semesters when year changes
  useEffect(() => {
    if (formData.academic_year) {
      academicsService.getSemesters(formData.academic_year)
        .then(res => setSemesters(res.data.results || res.data))
        .catch(() => {});
    } else {
      setSemesters([]);
    }
  }, [formData.academic_year]);

  const handleChange = (field, val) => {
    setFormData(prev => {
      const updated = { ...prev, [field]: val };
      // Reset dependent fields
      if (field === 'department') {
        updated.academic_year = '';
        updated.semester = '';
      } else if (field === 'academic_year') {
        updated.semester = '';
      }
      return updated;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      // Clean nullable fields
      const patchData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        institution: formData.institution,
        department: formData.department || null,
        academic_year: formData.academic_year || null,
        semester: formData.semester || null,
      };
      await updateProfile(patchData);
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile settings.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content glass-card" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>⚙️ Profile & Curriculum Settings</h3>
          <button className="btn-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSave} className="modal-form">
          <div className="form-row">
            <div className="form-group">
              <label className="form-label">First Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={formData.first_name} 
                onChange={e => handleChange('first_name', e.target.value)} 
              />
            </div>
            <div className="form-group">
              <label className="form-label">Last Name</label>
              <input 
                type="text" 
                className="form-input" 
                value={formData.last_name} 
                onChange={e => handleChange('last_name', e.target.value)} 
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Institution / College</label>
            <input 
              type="text" 
              className="form-input" 
              value={formData.institution} 
              onChange={e => handleChange('institution', e.target.value)} 
            />
          </div>

          <div className="divider" />
          <h4 style={{ marginBottom: 12, fontSize: '0.85rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Academic Curriculum</h4>

          <div className="form-group">
            <label className="form-label">Department</label>
            <select 
              className="form-select" 
              value={formData.department} 
              onChange={e => handleChange('department', e.target.value)}
            >
              <option value="">Select Department...</option>
              {departments.map(d => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Academic Year</label>
              <select 
                className="form-select" 
                value={formData.academic_year} 
                onChange={e => handleChange('academic_year', e.target.value)}
                disabled={!formData.department}
              >
                <option value="">Select Year...</option>
                {years.map(y => <option key={y.id} value={y.id}>{y.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Semester</label>
              <select 
                className="form-select" 
                value={formData.semester} 
                onChange={e => handleChange('semester', e.target.value)}
                disabled={!formData.academic_year}
              >
                <option value="">Select Semester...</option>
                {semesters.map(s => <option key={s.id} value={s.id}>Semester {s.number}</option>)}
              </select>
            </div>
          </div>

          {error && <div className="alert alert-error" style={{ marginTop: 12 }}>{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
