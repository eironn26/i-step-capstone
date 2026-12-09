const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { assertClassroomTeacher, assertClassroomAccess } = require('../middleware/access');
const { loadAcademicData } = require('../services/academicData');
const { analyzeClassroom, configFor } = require('../services/analytics');
const G = require('../services/gradeCalculator');

const configPayload = (cfg) => ({
  attendance: cfg.attendance, quiz: cfg.quiz, participation: cfg.participation, exam: cfg.exam,
  midterm: cfg.midterm, finals: cfg.finals, passing: cfg.passing
});

const activeStudentIds = async (classroomId) => {
  const r = await query('SELECT user_id FROM classroom_members WHERE classroom_id = $1 AND is_active = true', [classroomId]);
  return r.rows.map((x) => x.user_id);
};

const periodView = (p) => ({ components: p.components, total: p.total, complete: p.complete, missing: p.missing });
const classView = (c) => ({
  classroomId: c.classroomId, name: c.name, config: configPayload(c.config),
  midterm: periodView(c.grades.midterm), finals: periodView(c.grades.finals), overall: c.overall,
  standing: c.standing, auto: c.auto, saved: c.saved, effective: c.effective, source: c.source
});

/** GET /grades/config/:classroomId */
const getConfig = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  const r = await query('SELECT * FROM grading_configs WHERE classroom_id = $1', [classroomId]);
  const data = { configs: r.rows };
  res.json({ success: true, data: { ...configPayload(configFor(data, classroomId)), canEdit: isTeacher && req.user.role !== 'admin', isDefault: !r.rows.length } });
});

/** PUT /grades/config/:classroomId — teacher of the class / admin */
const putConfig = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const b = req.body;
  const w = { attendance: Number(b.attendance), quiz: Number(b.quiz), participation: Number(b.participation), exam: Number(b.exam) };
  try {
    G.validateWeights(w);
    G.validateOverallWeights(b.midterm === undefined ? 50 : b.midterm, b.finals === undefined ? 50 : b.finals);
  } catch (e) { throw createError(e.message, 400); }
  const passing = b.passing === undefined ? 75 : Number(b.passing);
  if (!Number.isFinite(passing) || passing < 0 || passing > 100) throw createError('Passing grade must be between 0 and 100', 400);
  await query(
    `INSERT INTO grading_configs (classroom_id, attendance_weight, quiz_weight, participation_weight, exam_weight,
        midterm_weight, finals_weight, passing_grade, updated_by, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
     ON CONFLICT (classroom_id) DO UPDATE SET attendance_weight = EXCLUDED.attendance_weight, quiz_weight = EXCLUDED.quiz_weight,
        participation_weight = EXCLUDED.participation_weight, exam_weight = EXCLUDED.exam_weight,
        midterm_weight = EXCLUDED.midterm_weight, finals_weight = EXCLUDED.finals_weight,
        passing_grade = EXCLUDED.passing_grade, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [classroomId, w.attendance, w.quiz, w.participation, w.exam, b.midterm === undefined ? 50 : b.midterm, b.finals === undefined ? 50 : b.finals, passing, req.user.id]);
  res.json({ success: true, message: 'Grading weights saved' });
});

/** GET /grades/classroom/:classroomId — General Grade Summary for the whole class (teacher) */
const classroomGrades = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const ids = await activeStudentIds(classroomId);
  const data = await loadAcademicData(ids, [classroomId]);
  const rows = ids.map((sid) => {
    const c = analyzeClassroom(data, sid, classroomId);
    const u = data.users.find((x) => x.id === sid);
    return {
      studentId: sid, name: `${u.first_name} ${u.last_name}`, username: u.username,
      midterm: c.grades.midterm.complete ? c.grades.midterm.total : null,
      finals: c.grades.finals.complete ? c.grades.finals.total : null,
      overall: c.overall.overall, partial: c.overall.partial, standing: c.standing,
      midtermComplete: c.grades.midterm.complete, finalsComplete: c.grades.finals.complete
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
  const config = configPayload(configFor(data, classroomId));
  const graded = rows.filter((r) => r.overall !== null);
  res.json({
    success: true,
    data: {
      config, students: rows,
      stats: {
        students: rows.length,
        gradedStudents: graded.length,
        classAverage: graded.length ? G.round2(graded.reduce((n, r) => n + r.overall, 0) / graded.length) : null,
        passing: graded.filter((r) => r.overall >= config.passing).length,
        failing: graded.filter((r) => r.overall < config.passing).length
      }
    }
  });
});

const requireActiveMember = async (classroomId, studentId) => {
  const r = await query('SELECT 1 FROM classroom_members WHERE classroom_id = $1 AND user_id = $2 AND is_active = true', [classroomId, studentId]);
  if (!r.rows.length) throw createError('This student is not enrolled in the class', 404);
};

/** GET /grades/classroom/:classroomId/students/:studentId (teacher) */
const studentGrade = asyncHandler(async (req, res) => {
  const { classroomId, studentId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  await requireActiveMember(classroomId, studentId);
  const data = await loadAcademicData([studentId], [classroomId]);
  res.json({ success: true, data: { ...classView(analyzeClassroom(data, studentId, classroomId)), student: data.users[0] } });
});

/** PUT /grades/classroom/:classroomId/students/:studentId  { period, attendance, quiz, participation, exam, remarks } */
const saveStudentGrade = asyncHandler(async (req, res) => {
  const { classroomId, studentId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  await requireActiveMember(classroomId, studentId);
  const { period } = req.body;
  if (!['midterm', 'finals'].includes(period)) throw createError('period must be "midterm" or "finals"', 400);

  const v = {};
  try {
    G.COMPONENTS.forEach((c) => { v[c.key] = G.parseScore(req.body[c.key], c.label); });
  } catch (e) { throw createError(e.message, 400); }

  await query(
    `INSERT INTO grade_records (classroom_id, student_id, period, attendance_score, quiz_score, participation_score, exam_score, remarks, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     ON CONFLICT (classroom_id, student_id, period) DO UPDATE SET
       attendance_score = EXCLUDED.attendance_score, quiz_score = EXCLUDED.quiz_score,
       participation_score = EXCLUDED.participation_score, exam_score = EXCLUDED.exam_score,
       remarks = EXCLUDED.remarks, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [classroomId, studentId, period, v.attendance, v.quiz, v.participation, v.exam, req.body.remarks || null, req.user.id]);

  const data = await loadAcademicData([studentId], [classroomId]);
  const c = analyzeClassroom(data, studentId, classroomId);
  await query(
    'INSERT INTO grade_history (classroom_id, student_id, period, total_grade, components, changed_by) VALUES ($1,$2,$3,$4,$5,$6)',
    [classroomId, studentId, period, c.grades[period].complete ? c.grades[period].total : null, JSON.stringify(c.effective[period]), req.user.id]);

  query('INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1,$2,$3,$4,$5)',
    [studentId, 'grade', 'Your grade was updated', `Your ${period} grade in ${c.name} was updated.`, JSON.stringify({ classroomId, period })]).catch(() => {});

  res.json({ success: true, data: classView(c) });
});

/** GET /grades/me?classroomId= — a student's own grades (read-only) */
const myGrades = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') throw createError('Use the classroom grade endpoints as a teacher', 403);
  const m = await query(
    `SELECT classroom_id FROM classroom_members WHERE user_id = $1 AND is_active = true
       AND ($2::uuid IS NULL OR classroom_id = $2::uuid)`, [req.user.id, req.query.classroomId || null]);
  const cids = m.rows.map((r) => r.classroom_id);
  const data = await loadAcademicData([req.user.id], cids);
  const rows = cids.map((cid) => classView(analyzeClassroom(data, req.user.id, cid)));
  res.json({ success: true, data: rows });
});

module.exports = { getConfig, putConfig, classroomGrades, studentGrade, saveStudentGrade, myGrades };
