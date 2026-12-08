const { query } = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');
const { assertClassroomTeacher } = require('../middleware/access');

/**
 * GET /api/dashboard/student - Student dashboard data
 */
const getStudentDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Enrolled classrooms
  const classrooms = await query(
    `SELECT c.id, c.name, c.subject, c.color_theme,
      u.first_name as teacher_first_name, u.last_name as teacher_last_name
     FROM classrooms c
     JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = $1 AND cm.is_active = true
     JOIN users u ON u.id = c.teacher_id
     WHERE c.is_active = true LIMIT 6`,
    [userId]
  );

  // Upcoming assignments
  const assignments = await query(
    `SELECT a.id, a.title, a.due_date, a.total_points, a.activity_type,
      c.name as classroom_name, c.color_theme,
      s.status as submission_status
     FROM assignments a
     JOIN classrooms c ON c.id = a.classroom_id
     JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = $1 AND cm.is_active = true
     LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $1
     WHERE a.is_published = true AND a.due_date > NOW()
     ORDER BY a.due_date ASC LIMIT 5`,
    [userId]
  );

  // Gamification
  const gamification = await query(
    `SELECT g.total_xp, g.current_level, g.current_streak, g.longest_streak,
      COUNT(DISTINCT ub.badge_id) as badge_count
     FROM user_gamification g
     LEFT JOIN user_badges ub ON ub.user_id = $1
     WHERE g.user_id = $1 GROUP BY g.total_xp, g.current_level, g.current_streak, g.longest_streak`,
    [userId]
  );

  // Recent quiz results
  const quizResults = await query(
    `SELECT q.title, qp.total_score, q.total_points, qs.ended_at,
      ROUND(qp.total_score::numeric / NULLIF(q.total_points, 0) * 100) as percent,
      RANK() OVER (PARTITION BY qs.id ORDER BY qp.total_score DESC) as rank
     FROM quiz_participants qp
     JOIN quiz_sessions qs ON qs.id = qp.session_id
     JOIN quizzes q ON q.id = qs.quiz_id
     WHERE qp.user_id = $1 ORDER BY qs.created_at DESC LIMIT 5`,
    [userId]
  );

  // Recent notifications
  const notifications = await query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5',
    [userId]
  );

  // Progress stats
  const stats = await query(
    `SELECT
      (SELECT COUNT(*) FROM classroom_members WHERE user_id = $1 AND is_active = true) as classrooms_enrolled,
      (SELECT COUNT(*) FROM submissions WHERE student_id = $1 AND status = 'graded') as assignments_graded,
      (SELECT COUNT(*) FROM quiz_participants WHERE user_id = $1) as quizzes_taken,
      (SELECT COUNT(*) FROM video_progress WHERE user_id = $1 AND completed = true) as videos_watched`,
    [userId]
  );

  res.json({
    success: true,
    data: {
      classrooms: classrooms.rows,
      upcomingAssignments: assignments.rows,
      gamification: gamification.rows[0] || {},
      recentQuizResults: quizResults.rows,
      notifications: notifications.rows,
      stats: stats.rows[0]
    }
  });
});

/**
 * GET /api/dashboard/teacher - Teacher dashboard
 */
const getTeacherDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // My classrooms with stats
  const classrooms = await query(
    `SELECT c.id, c.name, c.subject, c.color_theme, c.invite_code,
      COUNT(DISTINCT cm.id) as student_count,
      COUNT(DISTINCT a.id) as assignment_count,
      COUNT(DISTINCT q.id) as quiz_count
     FROM classrooms c
     LEFT JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.is_active = true
     LEFT JOIN assignments a ON a.classroom_id = c.id
     LEFT JOIN quizzes q ON q.classroom_id = c.id
     WHERE c.teacher_id = $1 AND c.is_active = true
     GROUP BY c.id ORDER BY c.created_at DESC LIMIT 6`,
    [userId]
  );

  // Pending submissions to grade
  const pendingGrades = await query(
    `SELECT s.id, s.submitted_at, u.first_name, u.last_name,
      a.title as assignment_title, c.name as classroom_name
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN classrooms c ON c.id = a.classroom_id
     JOIN users u ON u.id = s.student_id
     WHERE c.teacher_id = $1 AND s.status = 'submitted'
     ORDER BY s.submitted_at ASC LIMIT 10`,
    [userId]
  );

  // Overview stats
  const stats = await query(
    `SELECT
      (SELECT COUNT(*) FROM classrooms WHERE teacher_id = $1 AND is_active = true) as total_classrooms,
      (SELECT COUNT(DISTINCT cm.user_id) FROM classroom_members cm JOIN classrooms c ON c.id = cm.classroom_id WHERE c.teacher_id = $1 AND cm.is_active = true) as total_students,
      (SELECT COUNT(*) FROM assignments a JOIN classrooms c ON c.id = a.classroom_id WHERE c.teacher_id = $1) as total_assignments,
      (SELECT COUNT(*) FROM quizzes WHERE creator_id = $1) as total_quizzes`,
    [userId]
  );

  // Activity over last 7 days (submissions)
  const activityChart = await query(
    `SELECT DATE(s.submitted_at) as date, COUNT(*) as submissions
     FROM submissions s
     JOIN assignments a ON a.id = s.assignment_id
     JOIN classrooms c ON c.id = a.classroom_id
     WHERE c.teacher_id = $1 AND s.submitted_at > NOW() - INTERVAL '7 days'
     GROUP BY DATE(s.submitted_at) ORDER BY date`,
    [userId]
  );

  res.json({
    success: true,
    data: {
      classrooms: classrooms.rows,
      pendingGrades: pendingGrades.rows,
      stats: stats.rows[0],
      activityChart: activityChart.rows
    }
  });
});

/**
 * GET /api/dashboard/admin - Admin dashboard
 */
const getAdminDashboard = asyncHandler(async (req, res) => {
  const stats = await query(
    `SELECT
      (SELECT COUNT(*) FROM users WHERE is_active = true AND role::text <> 'developer') as total_users,
      (SELECT COUNT(*) FROM users WHERE role = 'teacher' AND is_active = true) as total_teachers,
      (SELECT COUNT(*) FROM users WHERE role = 'student' AND is_active = true) as total_students,
      (SELECT COUNT(*) FROM classrooms WHERE is_active = true) as total_classrooms,
      (SELECT COUNT(*) FROM quizzes) as total_quizzes,
      (SELECT COUNT(*) FROM submissions) as total_submissions,
      (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '30 days' AND role::text <> 'developer') as new_users_month`
  );

  const recentUsers = await query(
    "SELECT id, first_name, last_name, email, role, created_at FROM users WHERE role::text <> 'developer' ORDER BY created_at DESC LIMIT 10"
  );

  const userGrowth = await query(
    `SELECT DATE_TRUNC('day', created_at) as date, COUNT(*) as count, role
     FROM users WHERE created_at > NOW() - INTERVAL '30 days' AND role::text <> 'developer'
     GROUP BY DATE_TRUNC('day', created_at), role ORDER BY date`
  );

  res.json({
    success: true,
    data: {
      stats: stats.rows[0],
      recentUsers: recentUsers.rows,
      userGrowth: userGrowth.rows
    }
  });
});

/**
 * GET /api/classrooms/:classroomId/analytics - Classroom analytics for teacher
 */
const getClassroomAnalytics = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId); // teachers only see their own classes

  const students = await query(
    `SELECT u.id, u.first_name, u.last_name, u.avatar_url,
      (SELECT COUNT(*)::int FROM submissions s JOIN assignments a ON a.id = s.assignment_id
         WHERE s.student_id = u.id AND a.classroom_id = $1 AND s.status = 'graded') AS assignments_graded,
      (SELECT AVG(s.score) FROM submissions s JOIN assignments a ON a.id = s.assignment_id
         WHERE s.student_id = u.id AND a.classroom_id = $1 AND s.score IS NOT NULL) AS avg_score,
      (SELECT COUNT(*)::int FROM assessment_attempts t JOIN quizzes q ON q.id = t.quiz_id
         WHERE t.student_id = u.id AND q.classroom_id = $1 AND t.status <> 'in_progress') AS quizzes_taken,
      (SELECT AVG(t.percent) FROM assessment_attempts t JOIN quizzes q ON q.id = t.quiz_id
         WHERE t.student_id = u.id AND q.classroom_id = $1 AND t.status <> 'in_progress') AS avg_quiz_score,
      (SELECT COUNT(*)::int FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.attendance_session_id
         WHERE ar.student_id = u.id AND ses.classroom_id = $1 AND ar.status = 'present') AS attendance_present,
      (SELECT COUNT(*)::int FROM attendance_records ar JOIN attendance_sessions ses ON ses.id = ar.attendance_session_id
         WHERE ar.student_id = u.id AND ses.classroom_id = $1) AS total_sessions
     FROM classroom_members cm JOIN users u ON u.id = cm.user_id
     WHERE cm.classroom_id = $1 AND cm.is_active = true ORDER BY u.last_name`,
    [classroomId]
  );

  const assignments = await query(
    `SELECT a.title, a.due_date,
      COUNT(s.id)::int as total_submissions,
      (COUNT(s.id) FILTER (WHERE s.submitted_at IS NOT NULL))::int as submitted,
      AVG(s.score) FILTER (WHERE s.score IS NOT NULL) as avg_score
     FROM assignments a
     LEFT JOIN submissions s ON s.assignment_id = a.id
     WHERE a.classroom_id = $1 AND a.is_published = true
     GROUP BY a.id ORDER BY a.due_date DESC LIMIT 10`,
    [classroomId]
  );

  res.json({
    success: true,
    data: { students: students.rows, assignments: assignments.rows }
  });
});

module.exports = { getStudentDashboard, getTeacherDashboard, getAdminDashboard, getClassroomAnalytics };