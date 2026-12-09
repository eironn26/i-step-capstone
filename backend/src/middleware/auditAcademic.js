/**
 * Academic audit trail: records every SUCCESSFUL state-changing action a teacher performs
 * (grades, attendance, activities, quizzes, materials, posts, recommendations...).
 * Stored in developer_audit_logs with actor_role = 'teacher' so the Dean can review it
 * (Dean dashboard / Academic Monitoring) and developers can filter it in the Audit Logs page.
 * Logging failures never affect the request.
 */
const { query } = require('../config/database');

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// [method, route pattern, action code (<= 50 chars), label]
const RULES = [
  ['POST', '/classrooms', 'academic.classroom.create', 'Created a classroom'],
  ['POST', '/classrooms/:classroomId/announcements', 'academic.post.create', 'Posted in the class stream'],
  ['POST', '/classrooms/:classroomId/announcements/:announcementId/comments', 'academic.comment.create', 'Commented in the class stream'],
  ['PUT', '/classrooms/:classroomId/announcements/:announcementId/comments/:commentId', 'academic.comment.update', 'Edited a comment'],
  ['DELETE', '/classrooms/:classroomId/announcements/:announcementId/comments/:commentId', 'academic.comment.delete', 'Deleted a comment'],
  ['POST', '/classrooms/:classroomId/assignments', 'academic.activity.create', 'Created an activity'],
  ['DELETE', '/assignments/:assignmentId', 'academic.activity.delete', 'Deleted an activity'],
  ['PUT', '/submissions/:submissionId/grade', 'academic.submission.grade', 'Graded a submission'],
  ['POST', '/classrooms/:classroomId/attendance', 'academic.attendance.create', 'Recorded attendance'],
  ['PUT', '/classrooms/:classroomId/attendance/:sessionId', 'academic.attendance.update', 'Edited attendance'],
  ['DELETE', '/classrooms/:classroomId/attendance/:sessionId', 'academic.attendance.delete', 'Deleted an attendance session'],
  ['POST', '/classrooms/:classroomId/participation', 'academic.participation.create', 'Recorded class participation'],
  ['DELETE', '/classrooms/:classroomId/participation/:recordId', 'academic.participation.delete', 'Deleted a participation record'],
  ['POST', '/classrooms/:classroomId/materials', 'academic.material.create', 'Added a learning material'],
  ['DELETE', '/classrooms/:classroomId/materials/:materialId', 'academic.material.delete', 'Deleted a learning material'],
  ['POST', '/quizzes', 'academic.quiz.create', 'Created a quiz / exam'],
  ['PUT', '/quizzes/:quizId', 'academic.quiz.update', 'Updated a quiz / exam'],
  ['POST', '/quizzes/:quizId/questions', 'academic.quiz.question', 'Added a quiz question'],
  ['DELETE', '/quizzes/:quizId/questions', 'academic.quiz.clear', 'Replaced quiz questions'],
  ['POST', '/quizzes/:quizId/launch', 'academic.quiz.launch', 'Launched a live quiz'],
  ['PUT', '/assessments/responses/:responseId/grade', 'academic.response.grade', 'Graded an assessment answer'],
  ['POST', '/assessments/:quizId/release-answers', 'academic.assessment.release', 'Changed answer release for an assessment'],
  ['PUT', '/grades/config/:classroomId', 'academic.grade.config', 'Changed grading weights'],
  ['PUT', '/grades/classroom/:classroomId/students/:studentId', 'academic.grade.save', 'Saved a student grade'],
  ['POST', '/teacher/students/:studentId/recommendations', 'academic.recommendation.create', 'Added a student recommendation'],
  ['PATCH', '/recommendations/:id', 'academic.recommendation.update', 'Edited a recommendation'],
  ['DELETE', '/recommendations/:id', 'academic.recommendation.delete', 'Deleted a recommendation']
];

const describeAction = (method, routePath) => {
  const hit = RULES.find((r) => r[0] === method && r[1] === routePath);
  if (hit) return { code: hit[2], label: hit[3] };
  return { code: `academic.${method.toLowerCase()}`.slice(0, 50), label: `${method} ${routePath}`.slice(0, 120) };
};

const auditAcademic = (req, res, next) => {
  if (!req.user || req.user.role !== 'teacher' || SAFE_METHODS.includes(req.method)) return next();
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    try {
      const routePath = (req.route && req.route.path) || (req.path || '');
      const { code, label } = describeAction(req.method, typeof routePath === 'string' ? routePath : String(routePath));
      const cid = req.params && req.params.classroomId ? req.params.classroomId : (req.body && req.body.classroomId);
      const classroomId = typeof cid === 'string' && UUID_RE.test(cid) ? cid : null;
      query(
        `INSERT INTO developer_audit_logs (actor_id, actor_email, actor_role, action, target_id, details)
         VALUES ($1,$2,'teacher',$3,$4,$5)`,
        [req.user.id, req.user.email || null, code, classroomId, JSON.stringify({ label, method: req.method, status: res.statusCode })]
      ).catch((e) => console.error('Academic audit log failed:', e.message));
    } catch (e) { console.error('Academic audit log failed:', e.message); }
  });
  next();
};

module.exports = { auditAcademic, describeAction, RULES };
