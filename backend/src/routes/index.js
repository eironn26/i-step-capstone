const express = require('express');
const router = express.Router();

const { authenticate, authorize, requireClassroomAccess } = require('../middleware/auth');

const auth = require('../controllers/authController');
const classroom = require('../controllers/classroomController');
const quiz = require('../controllers/quizController');
const gamification = require('../controllers/gamificationController');
const dashboard = require('../controllers/dashboardController');
const developer = require('../controllers/developerController');
const comments = require('../controllers/commentController');
const activity = require('../controllers/activityController');
const assessment = require('../controllers/assessmentController');
const grades = require('../controllers/gradeController');
const students = require('../controllers/studentController');

// ============================================================
// AUTH ROUTES
// ============================================================
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);
router.post('/auth/refresh', auth.refreshToken);
router.post('/auth/forgot-password', auth.forgotPassword);
router.post('/auth/reset-password', auth.resetPassword);
router.get('/auth/me', authenticate, auth.getMe);
router.put('/auth/profile', authenticate, auth.updateProfile);
router.post('/auth/change-password', authenticate, auth.changePassword);

// ============================================================
// CLASSROOM ROUTES
// ============================================================
router.get('/classrooms', authenticate, classroom.getClassrooms);
router.post('/classrooms', authenticate, authorize('teacher', 'admin'), classroom.createClassroom);
router.post('/classrooms/join', authenticate, authorize('student'), classroom.joinClassroom);

router.get('/classrooms/:classroomId', authenticate, requireClassroomAccess, classroom.getClassroom);
router.get('/classrooms/:classroomId/announcements', authenticate, requireClassroomAccess, classroom.getAnnouncements);
router.post('/classrooms/:classroomId/announcements', authenticate, requireClassroomAccess, classroom.createAnnouncement);
router.get('/classrooms/:classroomId/materials', authenticate, requireClassroomAccess, classroom.getMaterials);
router.get('/classrooms/:classroomId/quizzes', authenticate, requireClassroomAccess, quiz.getClassroomQuizzes);
router.get('/classrooms/:classroomId/analytics', authenticate, authorize('teacher', 'admin'), dashboard.getClassroomAnalytics);

// ============================================================
// QUIZ ROUTES
// ============================================================
router.get('/quizzes', authenticate, quiz.getMyQuizzes);
router.post('/quizzes', authenticate, authorize('teacher', 'admin'), quiz.createQuiz);

// ⚠️ IMPORTANT: static sub-routes MUST come before /:quizId param routes
router.post('/quizzes/join', authenticate, quiz.joinQuizSession);
router.post('/quizzes/sessions/:sessionId/answer', authenticate, quiz.submitAnswer);
router.get('/quizzes/sessions/:sessionId/leaderboard', authenticate, quiz.getLeaderboard);

router.get('/quizzes/:quizId', authenticate, quiz.getQuiz);
router.put('/quizzes/:quizId', authenticate, authorize('teacher', 'admin'), quiz.updateQuiz);
router.post('/quizzes/:quizId/questions', authenticate, authorize('teacher', 'admin'), quiz.addQuestion);
router.delete('/quizzes/:quizId/questions', authenticate, authorize('teacher', 'admin'), quiz.deleteQuestions);
router.post('/quizzes/:quizId/launch', authenticate, authorize('teacher', 'admin'), quiz.launchQuiz);

// ============================================================
// STREAM COMMENTS (announcements + discussions)
// ============================================================
const post = '/classrooms/:classroomId/announcements/:announcementId/comments';
router.get(post, authenticate, comments.listComments);
router.post(post, authenticate, comments.createComment);
router.put(`${post}/:commentId`, authenticate, comments.updateComment);
router.delete(`${post}/:commentId`, authenticate, comments.deleteComment);

// ============================================================
// ACTIVITIES, ATTENDANCE, PARTICIPATION, MATERIALS
// ============================================================
router.get('/classrooms/:classroomId/assignments', authenticate, activity.listAssignments);
router.post('/classrooms/:classroomId/assignments', authenticate, authorize('teacher', 'admin'), activity.createAssignment);
router.delete('/assignments/:assignmentId', authenticate, authorize('teacher', 'admin'), activity.deleteAssignment);
router.post('/assignments/:assignmentId/submit', authenticate, authorize('student'), activity.submitAssignment);
router.get('/assignments/:assignmentId/submissions', authenticate, authorize('teacher', 'admin'), activity.listSubmissions);
router.put('/submissions/:submissionId/grade', authenticate, authorize('teacher', 'admin'), activity.gradeSubmission);

router.get('/classrooms/:classroomId/attendance', authenticate, activity.getAttendance);
router.post('/classrooms/:classroomId/attendance', authenticate, authorize('teacher', 'admin'), activity.createAttendance);
router.put('/classrooms/:classroomId/attendance/:sessionId', authenticate, authorize('teacher', 'admin'), activity.updateAttendance);
router.delete('/classrooms/:classroomId/attendance/:sessionId', authenticate, authorize('teacher', 'admin'), activity.deleteAttendance);

router.get('/classrooms/:classroomId/participation', authenticate, activity.getParticipation);
router.post('/classrooms/:classroomId/participation', authenticate, authorize('teacher', 'admin'), activity.addParticipation);
router.delete('/classrooms/:classroomId/participation/:recordId', authenticate, authorize('teacher', 'admin'), activity.deleteParticipation);

router.get('/classrooms/:classroomId/materials/progress', authenticate, authorize('student'), activity.myMaterialProgress);
router.post('/classrooms/:classroomId/materials', authenticate, authorize('teacher', 'admin'), activity.createMaterial);
router.delete('/classrooms/:classroomId/materials/:materialId', authenticate, authorize('teacher', 'admin'), activity.deleteMaterial);

// ============================================================
// SELF-PACED QUIZZES & EXAMS (answers + explanations after submit)
// ⚠️ static "attempts" routes before /:quizId
// ============================================================
router.get('/assessments', authenticate, assessment.listAssessments);
router.post('/assessments/attempts/:attemptId/submit', authenticate, authorize('student'), assessment.submitAttempt);
router.post('/assessments/attempts/:attemptId/paste-attempt', authenticate, authorize('student'), assessment.logPasteAttempt);
router.get('/assessments/attempts/:attemptId/result', authenticate, assessment.getResult);
router.get('/assessments/attempts/:attemptId/review', authenticate, authorize('teacher', 'admin'), assessment.listAttemptResponses);
router.put('/assessments/responses/:responseId/grade', authenticate, authorize('teacher', 'admin'), assessment.gradeResponse);
router.post('/assessments/:quizId/start', authenticate, authorize('student'), assessment.startAttempt);
router.get('/assessments/:quizId/attempts', authenticate, authorize('teacher', 'admin'), assessment.listAttempts);
router.post('/assessments/:quizId/release-answers', authenticate, authorize('teacher', 'admin'), assessment.releaseAnswers);

// ============================================================
// GRADE CALCULATOR
// ============================================================
router.get('/grades/me', authenticate, authorize('student'), grades.myGrades);
router.get('/grades/config/:classroomId', authenticate, grades.getConfig);
router.put('/grades/config/:classroomId', authenticate, authorize('teacher', 'admin'), grades.putConfig);
router.get('/grades/classroom/:classroomId', authenticate, authorize('teacher', 'admin'), grades.classroomGrades);
router.get('/grades/classroom/:classroomId/students/:studentId', authenticate, authorize('teacher', 'admin'), grades.studentGrade);
router.put('/grades/classroom/:classroomId/students/:studentId', authenticate, authorize('teacher', 'admin'), grades.saveStudentGrade);

// ============================================================
// STUDENT ANALYTICS, PROGRESS REPORTS, RECOMMENDATIONS
// ============================================================
router.get('/teacher/students', authenticate, authorize('teacher', 'admin'), students.listStudents);
router.get('/teacher/students/:studentId/report', authenticate, authorize('teacher', 'admin'), students.studentReportForTeacher);
router.post('/teacher/students/:studentId/recommendations', authenticate, authorize('teacher', 'admin'), students.createRecommendation);
router.delete('/recommendations/:id', authenticate, authorize('teacher', 'admin'), students.deleteRecommendation);
router.patch('/recommendations/:id', authenticate, authorize('teacher', 'admin', 'student'), students.updateRecommendation);

router.get('/students/me/report', authenticate, authorize('student'), students.myReport);
router.get('/students/me/recommendations', authenticate, authorize('student'), students.myRecommendations);
router.post('/students/me/materials/:materialId/complete', authenticate, authorize('student'), students.completeMaterial);

// ============================================================
// GAMIFICATION ROUTES
// ============================================================
router.get('/gamification/me', authenticate, gamification.getMyGamification);
router.get('/gamification/leaderboard', authenticate, gamification.getGlobalLeaderboard);
router.get('/gamification/badges', authenticate, gamification.getAllBadges);

// ============================================================
// DASHBOARD ROUTES
// ============================================================
router.get('/dashboard/student', authenticate, authorize('student'), dashboard.getStudentDashboard);
router.get('/dashboard/teacher', authenticate, authorize('teacher', 'admin'), dashboard.getTeacherDashboard);
router.get('/dashboard/admin', authenticate, authorize('admin'), dashboard.getAdminDashboard);

// ============================================================
// ADMIN ROUTES
// ============================================================
router.get('/admin/users', authenticate, authorize('admin'), async (req, res) => {
  const { query } = require('../config/database');
  const { page = 1, limit = 20, role, search } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE 1=1';
  const params = [];
  let paramIdx = 1;

  if (role) {
    whereClause += ` AND role = $${paramIdx++}`;
    params.push(role);
  }

  if (search) {
    whereClause += ` AND (email ILIKE $${paramIdx} OR username ILIKE $${paramIdx} OR first_name ILIKE $${paramIdx})`;
    params.push(`%${search}%`);
    paramIdx++;
  }

  const result = await query(
    `SELECT id, email, first_name, last_name, username, role, is_active, created_at, last_login
     FROM users
     ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limit, offset]
  );

  const count = await query(
    `SELECT COUNT(*) FROM users ${whereClause}`,
    params
  );

  res.json({
    success: true,
    data: result.rows,
    total: parseInt(count.rows[0].count)
  });
});

router.patch('/admin/users/:userId/status', authenticate, authorize('admin'), async (req, res) => {
  const { query } = require('../config/database');
  const { isActive } = req.body;
  await query('UPDATE users SET is_active = $1 WHERE id = $2', [isActive, req.params.userId]);
  res.json({ success: true, message: 'User status updated' });
});

// ============================================================
// DEVELOPER ROUTES (role: developer only)
// ============================================================
router.get('/dev/users', authenticate, authorize('developer'), developer.listUsers);
router.post('/dev/users/:userId/reset-password', authenticate, authorize('developer'), developer.resetPassword);
router.patch('/dev/users/:userId/status', authenticate, authorize('developer'), developer.setStatus);
router.patch('/dev/users/:userId/role', authenticate, authorize('developer'), developer.setRole);
router.delete('/dev/users/:userId', authenticate, authorize('developer'), developer.deleteUser);
router.get('/dev/audit-logs', authenticate, authorize('developer'), developer.getAuditLogs);

// ============================================================
// NOTIFICATIONS
// ============================================================
router.get('/notifications', authenticate, async (req, res) => {
  const { query } = require('../config/database');
  const result = await query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30',
    [req.user.id]
  );
  res.json({ success: true, data: result.rows });
});

router.put('/notifications/:id/read', authenticate, async (req, res) => {
  const { query } = require('../config/database');
  await query(
    'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
    [req.params.id, req.user.id]
  );
  res.json({ success: true });
});

router.put('/notifications/read-all', authenticate, async (req, res) => {
  const { query } = require('../config/database');
  await query('UPDATE notifications SET is_read = true WHERE user_id = $1', [req.user.id]);
  res.json({ success: true });
});

// ============================================================
module.exports = router;