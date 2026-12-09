const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { teacherClassroomIds, sharedClassroomIds } = require('../middleware/access');
const { loadAcademicData } = require('../services/academicData');
const A = require('../services/analytics');

const REC_STATUSES = ['pending', 'in_progress', 'completed'];
const notify = (userId, type, title, message, data = {}) =>
  query('INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1,$2,$3,$4,$5)',
    [userId, type, title, message, JSON.stringify(data)]).catch(() => {});

const studentClassroomIds = async (studentId) => {
  const r = await query('SELECT classroom_id FROM classroom_members WHERE user_id = $1 AND is_active = true', [studentId]);
  return r.rows.map((x) => x.classroom_id);
};

// ============================================================
// TEACHER: GET /teacher/students
//   ?classroomId=&search=&performance=excelling|on_track|needs_support|no_data
//   &submission=late|missing|pending|clean &sort=name|performance|attendance
// ============================================================
const listStudents = asyncHandler(async (req, res) => {
  const mine = await teacherClassroomIds(req.user);
  let scope = mine;
  if (req.query.classroomId) {
    if (!mine.includes(req.query.classroomId)) throw createError('You can only view students of your own classes', 403);
    scope = [req.query.classroomId];
  }
  const classrooms = mine.length
    ? (await query(
      `SELECT c.id, c.name, c.subject, c.color_theme, c.teacher_id,
              u.first_name AS teacher_first_name, u.last_name AS teacher_last_name
         FROM classrooms c JOIN users u ON u.id = c.teacher_id
        WHERE c.id = ANY($1::uuid[]) ORDER BY c.name`, [mine])).rows : [];

  // Dean only: narrow by teacher and/or subject, and list the teachers for the filter dropdown
  let teachers = [];
  if (req.user.role === 'admin') {
    const seen = new Map();
    classrooms.forEach((c) => { if (!seen.has(c.teacher_id)) seen.set(c.teacher_id, { id: c.teacher_id, name: `${c.teacher_first_name} ${c.teacher_last_name}`.trim() }); });
    teachers = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
    if (req.query.teacherId) {
      const ok = new Set(classrooms.filter((c) => c.teacher_id === req.query.teacherId).map((c) => c.id));
      scope = scope.filter((id) => ok.has(id));
    }
    if (req.query.subject) {
      const sub = String(req.query.subject).trim().toLowerCase();
      const ok = new Set(classrooms.filter((c) => String(c.subject || '').trim().toLowerCase() === sub).map((c) => c.id));
      scope = scope.filter((id) => ok.has(id));
    }
  }
  if (!scope.length) return res.json({ success: true, data: { students: [], classrooms, teachers, stats: { total: 0, excelling: 0, on_track: 0, needs_support: 0, no_data: 0 } } });

  const mem = await query('SELECT DISTINCT user_id FROM classroom_members WHERE is_active = true AND classroom_id = ANY($1::uuid[])', [scope]);
  const ids = mem.rows.map((r) => r.user_id);
  const data = await loadAcademicData(ids, scope);
  let students = ids.map((id) => A.buildStudentSummary(data, id, scope));

  const stats = { total: students.length, excelling: 0, on_track: 0, needs_support: 0, no_data: 0 };
  students.forEach((s) => { stats[s.band] += 1; });

  const { search, performance, submission, sort } = req.query;
  if (search) {
    const t = String(search).toLowerCase();
    students = students.filter((s) => `${s.name} ${s.username} ${s.email}`.toLowerCase().includes(t));
  }
  if (performance) students = students.filter((s) => s.band === performance);
  if (submission) {
    students = students.filter((s) => {
      const c = s.counts;
      if (submission === 'late') return c.assignmentsLate > 0;
      if (submission === 'missing') return c.assignmentsMissing > 0 || c.activitiesMissed > 0;
      if (submission === 'pending') return c.assignmentsPending > 0 || c.quizzesPending > 0;
      if (submission === 'clean') return c.assignmentsLate === 0 && c.assignmentsMissing === 0 && c.activitiesMissed === 0;
      return true;
    });
  }
  const sorters = {
    performance: (a, b) => (b.performance ?? -1) - (a.performance ?? -1),
    attendance: (a, b) => (b.attendancePercent ?? -1) - (a.attendancePercent ?? -1),
    support: (a, b) => (a.performance ?? 101) - (b.performance ?? 101),
    name: (a, b) => (a.lastName || '').localeCompare(b.lastName || '')
  };
  students.sort(sorters[sort] || sorters.name);

  res.json({ success: true, data: { students, classrooms, teachers, stats } });
});

// ============================================================
// TEACHER: GET /teacher/students/:studentId/report?classroomId=
// ============================================================
const studentReportForTeacher = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const cids = await sharedClassroomIds(req.user, studentId, req.query.classroomId || null);
  const data = await loadAcademicData([studentId], cids);
  const report = A.buildProgressReport(data, studentId, cids);
  // resources the teacher can attach to a recommendation
  report.resources = {
    materials: data.materials.map((m) => ({ id: m.id, classroomId: m.classroom_id, title: m.title, topic: m.topic, type: m.resource_type })),
    practiceQuizzes: data.quizzes.filter((q) => q.is_practice).map((q) => ({ id: q.id, classroomId: q.classroom_id, title: q.title, topic: q.topic }))
  };
  report.completedResourceIds = data.materialProgress.map((m) => m.material_id);
  // classroom-level view of what the teacher is allowed to see
  report.scope = { classroomIds: cids };
  res.json({ success: true, data: report });
});

// ============================================================
// STUDENT: own report / recommendations
// ============================================================
const myReport = asyncHandler(async (req, res) => {
  const cids = await studentClassroomIds(req.user.id);
  const data = await loadAcademicData([req.user.id], cids);
  const report = A.buildProgressReport(data, req.user.id, cids);
  delete report.pasteAttempts; // teacher-only integrity signal
  report.completedResourceIds = data.materialProgress.map((m) => m.material_id);
  res.json({ success: true, data: report });
});

/** Create (at most one per week per key) real notifications from the generated insights. */
const syncInsightNotifications = async (userId, insights) => {
  for (const i of insights) {
    const dup = await query(
      `SELECT 1 FROM notifications WHERE user_id = $1 AND data->>'insightKey' = $2 AND created_at > NOW() - INTERVAL '7 days' LIMIT 1`,
      [userId, i.key]);
    if (!dup.rows.length) {
      await notify(userId, 'reminder', i.type === 'strength' ? '🌟 Keep it up!' : '📈 Learning insight', i.message, { insightKey: i.key });
    }
  }
};

const myRecommendations = asyncHandler(async (req, res) => {
  const cids = await studentClassroomIds(req.user.id);
  const data = await loadAcademicData([req.user.id], cids);
  const out = A.buildStudentRecommendations(data, req.user.id, cids);
  out.completedResourceIds = data.materialProgress.map((m) => m.material_id);
  syncInsightNotifications(req.user.id, out.insights).catch(() => {});
  res.json({ success: true, data: out });
});

/** POST /students/me/materials/:materialId/complete { completed } */
const completeMaterial = asyncHandler(async (req, res) => {
  const m = await query('SELECT id, classroom_id FROM materials WHERE id = $1 AND is_visible = true', [req.params.materialId]);
  if (!m.rows.length) throw createError('Resource not found', 404);
  const ok = await query('SELECT 1 FROM classroom_members WHERE classroom_id = $1 AND user_id = $2 AND is_active = true', [m.rows[0].classroom_id, req.user.id]);
  if (!ok.rows.length) throw createError('You are not enrolled in this class', 403);
  if (req.body.completed === false) {
    await query('DELETE FROM material_progress WHERE material_id = $1 AND student_id = $2', [m.rows[0].id, req.user.id]);
  } else {
    await query('INSERT INTO material_progress (material_id, student_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [m.rows[0].id, req.user.id]);
  }
  res.json({ success: true, data: { completed: req.body.completed !== false } });
});

// ============================================================
// RECOMMENDATIONS (teacher-authored)
// ============================================================
/** POST /teacher/students/:studentId/recommendations */
const createRecommendation = asyncHandler(async (req, res) => {
  const { studentId } = req.params;
  const { classroomId, topic, message, materialId, practiceQuizId } = req.body;
  if (!classroomId) throw createError('classroomId is required', 400);
  await sharedClassroomIds(req.user, studentId, classroomId);
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text) throw createError('Please write a recommendation or comment', 400);
  if (text.length > 2000) throw createError('Recommendation is too long (max 2000 characters)', 400);
  if (materialId) {
    const m = await query('SELECT 1 FROM materials WHERE id = $1 AND classroom_id = $2', [materialId, classroomId]);
    if (!m.rows.length) throw createError('That material does not belong to this class', 400);
  }
  if (practiceQuizId) {
    const q = await query('SELECT 1 FROM quizzes WHERE id = $1 AND classroom_id = $2', [practiceQuizId, classroomId]);
    if (!q.rows.length) throw createError('That quiz does not belong to this class', 400);
  }
  const r = await query(
    `INSERT INTO teacher_recommendations (classroom_id, student_id, teacher_id, topic, message, material_id, practice_quiz_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [classroomId, studentId, req.user.id, topic ? String(topic).trim() : null, text, materialId || null, practiceQuizId || null]);
  notify(studentId, 'reminder', 'New recommendation from your teacher', text.length > 120 ? `${text.slice(0, 117)}…` : text, { recommendationId: r.rows[0].id });
  res.status(201).json({ success: true, data: r.rows[0] });
});

/** PATCH /recommendations/:id — teacher edits; student may only change the status */
const updateRecommendation = asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM teacher_recommendations WHERE id = $1', [req.params.id]);
  if (!r.rows.length) throw createError('Recommendation not found', 404);
  const rec = r.rows[0];
  const { status } = req.body;
  if (status !== undefined && !REC_STATUSES.includes(status)) throw createError('Invalid status', 400);

  if (req.user.role === 'student') {
    if (rec.student_id !== req.user.id) throw createError('This recommendation is not yours', 403);
    if (status === undefined) throw createError('Students can only update the status', 403);
    await query('UPDATE teacher_recommendations SET status = $1, completed_at = $2, updated_at = NOW() WHERE id = $3',
      [status, status === 'completed' ? new Date() : null, rec.id]);
    return res.json({ success: true });
  }
  if (req.user.role !== 'admin') {
    await sharedClassroomIds(req.user, rec.student_id, rec.classroom_id); // teacher must teach this class
    if (rec.teacher_id !== req.user.id) throw createError('You can only edit your own recommendations', 403);
  }
  const message = req.body.message !== undefined ? String(req.body.message).trim() : rec.message;
  if (!message) throw createError('Recommendation cannot be empty', 400);
  await query(
    `UPDATE teacher_recommendations SET message = $1, topic = $2, status = $3,
       completed_at = CASE WHEN $3 = 'completed' THEN COALESCE(completed_at, NOW()) ELSE NULL END, updated_at = NOW() WHERE id = $4`,
    [message, req.body.topic !== undefined ? req.body.topic : rec.topic, status || rec.status, rec.id]);
  res.json({ success: true });
});

/** DELETE /recommendations/:id (teacher who wrote it, or admin) */
const deleteRecommendation = asyncHandler(async (req, res) => {
  const r = await query('SELECT * FROM teacher_recommendations WHERE id = $1', [req.params.id]);
  if (!r.rows.length) throw createError('Recommendation not found', 404);
  if (req.user.role !== 'admin' && r.rows[0].teacher_id !== req.user.id) throw createError('You can only delete your own recommendations', 403);
  await query('DELETE FROM teacher_recommendations WHERE id = $1', [r.rows[0].id]);
  res.json({ success: true });
});

module.exports = {
  listStudents, studentReportForTeacher, myReport, myRecommendations, completeMaterial,
  createRecommendation, updateRecommendation, deleteRecommendation
};
