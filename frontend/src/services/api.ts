import axios from 'axios';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

// Request interceptor - attach token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor - handle 401 / token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry && error.response?.data?.code === 'TOKEN_EXPIRED') {
      original._retry = true;
      try {
        const refreshToken = localStorage.getItem('refreshToken');
        const res = await axios.post(`${BASE_URL}/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefresh } = res.data.data;
        localStorage.setItem('accessToken', accessToken);
        localStorage.setItem('refreshToken', newRefresh);
        original.headers.Authorization = `Bearer ${accessToken}`;
        return api(original);
      } catch {
        localStorage.clear();
        window.location.href = '/login';
      }
    }
    // Temporary-password account: server blocks everything except change-password
    if (error.response?.status === 403 && error.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED'
        && window.location.pathname !== '/change-password') {
      window.location.href = '/change-password';
    }
    return Promise.reject(error);
  }
);

// ============================================================
// AUTH
// ============================================================
export const authAPI = {
  register: (data: RegisterData) => api.post('/auth/register', data),
  login: (data: LoginData) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  updateProfile: (data: any) => api.put('/auth/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) => api.post('/auth/change-password', data),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data: { token: string; password: string }) => api.post('/auth/reset-password', data),
  refresh: (refreshToken: string) => api.post('/auth/refresh', { refreshToken }),
};

// ============================================================
// CLASSROOMS
// ============================================================
export const classroomAPI = {
  getAll: () => api.get('/classrooms'),
  create: (data: any) => api.post('/classrooms', data),
  get: (id: string) => api.get(`/classrooms/${id}`),
  join: (inviteCode: string) => api.post('/classrooms/join', { inviteCode }),
  getAnnouncements: (id: string) => api.get(`/classrooms/${id}/announcements`),
  createAnnouncement: (id: string, data: any) => api.post(`/classrooms/${id}/announcements`, data),
  getMaterials: (id: string) => api.get(`/classrooms/${id}/materials`),
  getQuizzes: (id: string) => api.get(`/classrooms/${id}/quizzes`),
  getAnalytics: (id: string) => api.get(`/classrooms/${id}/analytics`),
};

// ============================================================
// QUIZZES
// ============================================================
export const quizAPI = {
  create: (data: any) => api.post('/quizzes', data),
  getMyQuizzes: () => api.get('/quizzes'),
  get: (id: string) => api.get(`/quizzes/${id}`),
  update: (id: string, data: any) => api.put(`/quizzes/${id}`, data),
  addQuestion: (quizId: string, data: any) => api.post(`/quizzes/${quizId}/questions`, data),
  deleteQuestions: (quizId: string) => api.delete(`/quizzes/${quizId}/questions`), // ✅ clears questions before re-save
  launch: (quizId: string) => api.post(`/quizzes/${quizId}/launch`),
  join: (gamePin: string, nickname?: string) => api.post('/quizzes/join', { gamePin, nickname }),
  submitAnswer: (sessionId: string, data: any) => api.post(`/quizzes/sessions/${sessionId}/answer`, data),
  getLeaderboard: (sessionId: string) => api.get(`/quizzes/sessions/${sessionId}/leaderboard`),
};

// ============================================================
// STREAM COMMENTS
// ============================================================
export const commentAPI = {
  list: (classroomId: string, postId: string) => api.get(`/classrooms/${classroomId}/announcements/${postId}/comments`),
  create: (classroomId: string, postId: string, content: string) => api.post(`/classrooms/${classroomId}/announcements/${postId}/comments`, { content }),
  update: (classroomId: string, postId: string, id: string, content: string) => api.put(`/classrooms/${classroomId}/announcements/${postId}/comments/${id}`, { content }),
  remove: (classroomId: string, postId: string, id: string) => api.delete(`/classrooms/${classroomId}/announcements/${postId}/comments/${id}`),
};

// ============================================================
// ACTIVITIES / ATTENDANCE / PARTICIPATION / MATERIALS
// ============================================================
export const activityAPI = {
  listAssignments: (cid: string) => api.get(`/classrooms/${cid}/assignments`),
  createAssignment: (cid: string, data: any) => api.post(`/classrooms/${cid}/assignments`, data),
  deleteAssignment: (id: string) => api.delete(`/assignments/${id}`),
  submit: (id: string, content: string) => api.post(`/assignments/${id}/submit`, { content }),
  listSubmissions: (id: string) => api.get(`/assignments/${id}/submissions`),
  grade: (submissionId: string, data: { score: number; feedback?: string }) => api.put(`/submissions/${submissionId}/grade`, data),
  getAttendance: (cid: string) => api.get(`/classrooms/${cid}/attendance`),
  createAttendance: (cid: string, data: any) => api.post(`/classrooms/${cid}/attendance`, data),
  updateAttendance: (cid: string, sid: string, data: any) => api.put(`/classrooms/${cid}/attendance/${sid}`, data),
  deleteAttendance: (cid: string, sid: string) => api.delete(`/classrooms/${cid}/attendance/${sid}`),
  getParticipation: (cid: string) => api.get(`/classrooms/${cid}/participation`),
  addParticipation: (cid: string, data: any) => api.post(`/classrooms/${cid}/participation`, data),
  deleteParticipation: (cid: string, id: string) => api.delete(`/classrooms/${cid}/participation/${id}`),
  createMaterial: (cid: string, data: any) => api.post(`/classrooms/${cid}/materials`, data),
  deleteMaterial: (cid: string, id: string) => api.delete(`/classrooms/${cid}/materials/${id}`),
};

// ============================================================
// SELF-PACED ASSESSMENTS
// ============================================================
export const assessmentAPI = {
  list: (classroomId?: string) => api.get('/assessments', { params: classroomId ? { classroomId } : {} }),
  start: (quizId: string) => api.post(`/assessments/${quizId}/start`),
  submit: (attemptId: string, answers: any[]) => api.post(`/assessments/attempts/${attemptId}/submit`, { answers }),
  result: (attemptId: string) => api.get(`/assessments/attempts/${attemptId}/result`),
  logPaste: (attemptId: string, questionId?: string) => api.post(`/assessments/attempts/${attemptId}/paste-attempt`, { questionId }),
  attempts: (quizId: string) => api.get(`/assessments/${quizId}/attempts`),
  review: (attemptId: string) => api.get(`/assessments/attempts/${attemptId}/review`),
  gradeResponse: (responseId: string, data: { points: number; feedback?: string }) => api.put(`/assessments/responses/${responseId}/grade`, data),
  releaseAnswers: (quizId: string, released: boolean) => api.post(`/assessments/${quizId}/release-answers`, { released }),
};

// ============================================================
// GRADES
// ============================================================
export const gradeAPI = {
  me: (classroomId?: string) => api.get('/grades/me', { params: classroomId ? { classroomId } : {} }),
  getConfig: (cid: string) => api.get(`/grades/config/${cid}`),
  putConfig: (cid: string, data: any) => api.put(`/grades/config/${cid}`, data),
  classroom: (cid: string) => api.get(`/grades/classroom/${cid}`),
  student: (cid: string, sid: string) => api.get(`/grades/classroom/${cid}/students/${sid}`),
  saveStudent: (cid: string, sid: string, data: any) => api.put(`/grades/classroom/${cid}/students/${sid}`, data),
};

// ============================================================
// STUDENT ANALYTICS / REPORTS / RECOMMENDATIONS
// ============================================================
export const studentAPI = {
  list: (params?: any) => api.get('/teacher/students', { params }),
  report: (studentId: string, classroomId?: string) => api.get(`/teacher/students/${studentId}/report`, { params: classroomId ? { classroomId } : {} }),
  addRecommendation: (studentId: string, data: any) => api.post(`/teacher/students/${studentId}/recommendations`, data),
  updateRecommendation: (id: string, data: any) => api.patch(`/recommendations/${id}`, data),
  deleteRecommendation: (id: string) => api.delete(`/recommendations/${id}`),
  myReport: () => api.get('/students/me/report'),
  myRecommendations: () => api.get('/students/me/recommendations'),
  completeMaterial: (materialId: string, completed: boolean) => api.post(`/students/me/materials/${materialId}/complete`, { completed }),
};

// ============================================================
// DASHBOARD
// ============================================================
export const dashboardAPI = {
  student: () => api.get('/dashboard/student'),
  teacher: () => api.get('/dashboard/teacher'),
  admin: () => api.get('/dashboard/admin'),
};

// ============================================================
// GAMIFICATION
// ============================================================
export const gamificationAPI = {
  getMyStats: () => api.get('/gamification/me'),
  getLeaderboard: (period?: string) => api.get(`/gamification/leaderboard?period=${period || 'all'}`),
  getAllBadges: () => api.get('/gamification/badges'),
};

// ============================================================
// NOTIFICATIONS
// ============================================================
export const notificationAPI = {
  getAll: () => api.get('/notifications'),
  markRead: (id: string) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

// ============================================================
// ADMIN
// ============================================================
export const adminAPI = {
  getUsers: (params?: any) => api.get('/admin/users', { params }),
  updateUserStatus: (userId: string, isActive: boolean) => api.patch(`/admin/users/${userId}/status`, { isActive }),
  getTeachers: (params?: any) => api.get('/admin/teachers', { params }),
  getDashboard: () => api.get('/dashboard/admin'),
};

// ============================================================
// DEAN (read-only school-wide monitoring + academic terms)
// ============================================================
export const deanAPI = {
  overview: (termId?: string) => api.get('/dean/overview', { params: termId ? { termId } : {} }),
  monitoring: (params?: any) => api.get('/dean/monitoring', { params }),
  attention: (params?: any) => api.get('/dean/attention', { params }),
  report: (type: string, params?: any) => api.get(`/dean/reports/${type}`, { params }),
  downloadReport: (type: string, params?: any) => api.get(`/dean/reports/${type}`, { params: { ...params, format: 'csv' }, responseType: 'blob' }),
  activity: (limit?: number) => api.get('/dean/activity', { params: limit ? { limit } : {} }),
  terms: () => api.get('/dean/terms'),
  createTerm: (data: any) => api.post('/dean/terms', data),
  updateTerm: (id: string, data: any) => api.patch(`/dean/terms/${id}`, data),
  deleteTerm: (id: string) => api.delete(`/dean/terms/${id}`),
};

// ============================================================
// DEVELOPER
// ============================================================
export const developerAPI = {
  getUsers: (params?: any) => api.get('/dev/users', { params }),
  resetPassword: (userId: string) => api.post(`/dev/users/${userId}/reset-password`),
  setStatus: (userId: string, isActive: boolean) => api.patch(`/dev/users/${userId}/status`, { isActive }),
  setRole: (userId: string, role: string) => api.patch(`/dev/users/${userId}/role`, { role }),
  deleteUser: (userId: string, permanent = false) => api.delete(`/dev/users/${userId}`, { params: { permanent } }),
  getAuditLogs: (params?: any) => api.get('/dev/audit-logs', { params }),
};

// Types
export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  username: string;
  role?: 'student' | 'teacher';
}

export interface LoginData {
  email: string;
  password: string;
}

export default api;