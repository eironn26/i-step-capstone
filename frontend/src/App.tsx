import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './context/authStore';
import AppLayout from './components/shared/AppLayout';
import AuthLayout from './components/auth/AuthLayout';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import StudentDashboard from './pages/dashboard/StudentDashboard';
import TeacherDashboard from './pages/dashboard/TeacherDashboard';
import AdminDashboard from './pages/dashboard/AdminDashboard';
import ClassroomsPage from './pages/classroom/ClassroomsPage';
import ClassroomDetailPage from './pages/classroom/ClassroomDetailPage';
import QuizzesPage from './pages/quiz/QuizzesPage';
import QuizBuilderPage from './pages/quiz/QuizBuilderPage';
import LiveQuizPage from './pages/quiz/LiveQuizPage';
import JoinQuizPage from './pages/quiz/JoinQuizPage';
import LeaderboardPage from './pages/gamification/LeaderboardPage';
import BadgesPage from './pages/gamification/BadgesPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminTeachersPage from './pages/admin/AdminTeachersPage';
import AcademicMonitoringPage from './pages/admin/AcademicMonitoringPage';
import DeveloperUsersPage from './pages/developer/DeveloperUsersPage';
import DeveloperAuditPage from './pages/developer/DeveloperAuditPage';
import DeveloperLayout from './components/developer/DeveloperLayout';
import ProfilePage from './pages/ProfilePage';
import StudentsPage from './pages/students/StudentsPage';
import StudentProfilePage from './pages/students/StudentProfilePage';
import MyProgressPage from './pages/students/MyProgressPage';
import GradeCalculatorPage from './pages/grades/GradeCalculatorPage';
import TakeAssessmentPage from './pages/assessments/TakeAssessmentPage';
import AssessmentResultPage from './pages/assessments/AssessmentResultPage';
import AssessmentAttemptsPage from './pages/assessments/AssessmentAttemptsPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode; roles?: string[] }> = ({ children, roles }) => {
  const { isAuthenticated, user } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.mustChangePassword) return <Navigate to="/change-password" replace />;
  if (roles && user && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

const DashboardRouter: React.FC = () => {
  const { user } = useAuthStore();
  if (user?.role === 'developer') return <Navigate to="/developer/users" replace />;
  if (user?.role === 'admin') return <AdminDashboard />;
  if (user?.role === 'teacher') return <TeacherDashboard />;
  return <StudentDashboard />;
};

function App() {
  const { fetchMe, isAuthenticated } = useAuthStore();
  useEffect(() => {
    if (isAuthenticated) fetchMe();
  }, []);

  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'font-sans text-sm',
          style: { maxWidth: '400px' },
          success: { iconTheme: { primary: '#4f46e5', secondary: '#fff' } }
        }}
      />
      <Routes>
        {/* Public */}
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />

        {/* App Routes */}
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<DashboardRouter />} />
          <Route path="/classrooms" element={<ProtectedRoute roles={['teacher', 'student']}><ClassroomsPage /></ProtectedRoute>} />
          <Route path="/classrooms/:classroomId" element={<ClassroomDetailPage />} />
          <Route path="/quizzes" element={<ProtectedRoute roles={['teacher', 'student']}><QuizzesPage /></ProtectedRoute>} />
          <Route path="/quizzes/builder/:quizId?" element={<ProtectedRoute roles={['teacher']}><QuizBuilderPage /></ProtectedRoute>} />
          <Route path="/quizzes/live/:sessionId" element={<LiveQuizPage />} />
          <Route path="/quizzes/join" element={<JoinQuizPage />} />
          <Route path="/assessments/:quizId/take" element={<ProtectedRoute roles={['student']}><TakeAssessmentPage /></ProtectedRoute>} />
          <Route path="/assessments/attempts/:attemptId/result" element={<AssessmentResultPage />} />
          <Route path="/assessments/:quizId/attempts" element={<ProtectedRoute roles={['teacher', 'admin']}><AssessmentAttemptsPage /></ProtectedRoute>} />
          <Route path="/students" element={<ProtectedRoute roles={['teacher', 'admin']}><StudentsPage /></ProtectedRoute>} />
          <Route path="/students/:studentId" element={<ProtectedRoute roles={['teacher', 'admin']}><StudentProfilePage /></ProtectedRoute>} />
          <Route path="/my-progress" element={<ProtectedRoute roles={['student']}><MyProgressPage /></ProtectedRoute>} />
          <Route path="/grades" element={<GradeCalculatorPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/badges" element={<BadgesPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin/users" element={<ProtectedRoute roles={['admin']}><AdminUsersPage /></ProtectedRoute>} />
          <Route path="/admin/teachers" element={<ProtectedRoute roles={['admin']}><AdminTeachersPage /></ProtectedRoute>} />
          <Route path="/admin/monitoring" element={<ProtectedRoute roles={['admin']}><AcademicMonitoringPage /></ProtectedRoute>} />
        </Route>

        {/* Developer area (separate layout, not part of the dashboard) */}
        <Route path="/developer" element={<ProtectedRoute roles={['developer']}><DeveloperLayout /></ProtectedRoute>}>
          <Route index element={<Navigate to="users" replace />} />
          <Route path="users" element={<DeveloperUsersPage />} />
          <Route path="audit" element={<DeveloperAuditPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;