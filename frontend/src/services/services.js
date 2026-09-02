import api from './api';

export const authService = {
  register: (data) => api.post('/auth/register/', data),
  login: (data) => api.post('/auth/login/', data),
  refreshToken: (refresh) => api.post('/auth/token/refresh/', { refresh }),
  getProfile: () => api.get('/auth/profile/'),
  updateProfile: (data) => api.patch('/auth/profile/', data),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
};

export const academicsService = {
  // Departments
  getDepartments: () => api.get('/academics/departments/'),
  createDepartment: (data) => api.post('/academics/departments/', data),
  
  // Academic Years
  getYears: (departmentId) => api.get('/academics/years/', { params: { department: departmentId } }),
  createYear: (data) => api.post('/academics/years/', data),
  
  // Semesters
  getSemesters: (yearId) => api.get('/academics/semesters/', { params: { academic_year: yearId } }),
  createSemester: (data) => api.post('/academics/semesters/', data),
  
  // Subjects
  getSubjects: (semesterId) => api.get('/academics/subjects/', { params: { semester: semesterId } }),
  createSubject: (data) => api.post('/academics/subjects/', data),
  
  // Units
  getUnits: (subjectId) => api.get('/academics/units/', { params: { subject: subjectId } }),
  getUnit: (id) => api.get(`/academics/units/${id}/`),
  createUnit: (data) => api.post('/academics/units/', data),
  deleteUnit: (id) => api.delete(`/academics/units/${id}/`),
};

export const documentsService = {
  getDocuments: (unitId) => api.get('/documents/', { params: unitId ? { unit: unitId } : {} }),
  uploadDocument: (formData) => api.post('/documents/', formData),
  deleteDocument: (id) => api.delete(`/documents/${id}/`),
  reprocessDocument: (id) => api.post(`/documents/${id}/reprocess/`),
};

export const chatService = {
  getSessions: () => api.get('/chat/sessions/'),
  createSession: (data) => api.post('/chat/sessions/', data),
  getSession: (id) => api.get(`/chat/sessions/${id}/`),
  updateSession: (id, data) => api.patch(`/chat/sessions/${id}/`, data),
  deleteSession: (id) => api.delete(`/chat/sessions/${id}/`),
  sendMessage: (sessionId, data) => api.post(`/chat/sessions/${sessionId}/message/`, data),
};

export const studyToolsService = {
  getSummary: (params) => api.post('/study/summary/', typeof params === 'object' ? params : { unit_id: params }),
  getQuiz: (params, count = 10, difficulty = 'medium') => {
    if (typeof params === 'object') {
      return api.post('/study/quiz/', { count, difficulty, ...params });
    }
    return api.post('/study/quiz/', { unit_id: params, count, difficulty });
  },
  getImportantQuestions: (params) => api.post('/study/important-questions/', typeof params === 'object' ? params : { unit_id: params }),
  getQuickRevision: (params) => api.post('/study/quick-revision/', typeof params === 'object' ? params : { unit_id: params }),
  getExamAnswer: (params, question, marks = 16) => {
    if (typeof params === 'object') {
      return api.post('/study/exam-answer/', { question, marks, ...params });
    }
    return api.post('/study/exam-answer/', { unit_id: params, question, marks });
  },
};
