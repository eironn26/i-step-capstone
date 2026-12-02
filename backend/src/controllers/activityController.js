const { query, getClient } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { assertClassroomTeacher, assertClassroomAccess } = require('../middleware/access');
const { attendanceSummary } = require('../services/analytics');

const PERIODS = ['midterm', 'finals'];
const ACTIVITY_TYPES = ['assignment', 'reading', 'video', 'quiz'];
const ATT_STATUS = ['present', 'absent', 'late', 'excused'];
const RESOURCE_TYPES = ['lesson', 'video', 'reading', 'material', 'activity'];

const period = (v) => {
  const p = v || 'midterm';
  if (!PERIODS.includes(p)) throw createError('gradingPeriod must be "midterm" or "finals"', 400);
  return p;
};
const notify = (userId, type, title, message, data = {}) =>
  query('INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1,$2,$3,$4,$5)',
    [userId, type, title, message, JSON.stringify(data)]).catch(() => {});

const activeMemberIds = async (classroomId) => {
  const r = await query('SELECT user_id FROM classroom_members WHERE classroom_id = $1 AND is_active = true', [classroomId]);
  return new Set(r.rows.map((x) => x.user_id));
};

// ============================================================
// ASSIGNMENTS / ACTIVITIES
// ============================================================
/** GET /classrooms/:classroomId/assignments */
const listAssignments = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  if (isTeacher) {
    const r = await query(
      `SELECT a.*,
        (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id AND s.submitted_at IS NOT NULL) AS submitted_count,
        (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id AND s.is_late = true) AS late_count,
        (SELECT COUNT(*)::int FROM submissions s WHERE s.assignment_id = a.id AND s.status = 'graded') AS graded_count,
        (SELECT COUNT(*)::int FROM classroom_members cm WHERE cm.classroom_id = a.classroom_id AND cm.is_active = true) AS student_count
       FROM assignments a WHERE a.classroom_id = $1 ORDER BY a.due_date NULLS LAST, a.created_at DESC`, [classroomId]);
    return res.json({ success: true, data: r.rows });
  }
  const r = await query(
    `SELECT a.id, a.title, a.description, a.instructions, a.due_date, a.total_points, a.activity_type, a.grading_period,
            a.allow_late_submissions, s.id AS submission_id, s.content AS submission_content, s.status AS submission_status,
            s.score, s.feedback, s.submitted_at, s.is_late
     FROM assignments a
     LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = $2
     WHERE a.classroom_id = $1 AND a.is_published = true
     ORDER BY a.due_date NULLS LAST, a.created_at DESC`, [classroomId, req.user.id]);
  res.json({ success: true, data: r.rows });
});

/** POST /classrooms/:classroomId/assignments */
const createAssignment = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const { title, description, instructions, dueDate, totalPoints, activityType, allowLate } = req.body;
  if (!title || !String(title).trim()) throw createError('Title is required', 400);
  const type = activityType || 'assignment';
  if (!ACTIVITY_TYPES.includes(type)) throw createError('Invalid activity type', 400);
  const pts = totalPoints === undefined || totalPoints === '' ? 100 : Number(totalPoints);
  if (!Number.isFinite(pts) || pts <= 0 || pts > 1000) throw createError('Total points must be between 1 and 1000', 400);
  let due = null;
  if (dueDate) { due = new Date(dueDate); if (Number.isNaN(due.getTime())) throw createError('Invalid due date', 400); }

  const r = await query(
    `INSERT INTO assignments (classroom_id, creator_id, title, description, instructions, due_date, total_points,
       activity_type, allow_late_submissions, is_published, grading_period)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,true,$10) RETURNING *`,
    [classroomId, req.user.id, String(title).trim(), description || null, instructions || null, due, pts, type,
      allowLate !== false, period(req.body.gradingPeriod)]);

  const members = await activeMemberIds(classroomId);
  members.forEach((uid) => notify(uid, 'reminder', 'New activity posted', `“${r.rows[0].title}” was posted in your class.`, { classroomId, assignmentId: r.rows[0].id }));
  res.status(201).json({ success: true, data: r.rows[0] });
});

const loadAssignmentForTeacher = async (user, assignmentId) => {
  const r = await query('SELECT * FROM assignments WHERE id = $1', [assignmentId]);
  if (!r.rows.length) throw createError('Assignment not found', 404);
  await assertClassroomTeacher(user, r.rows[0].classroom_id);
  return r.rows[0];
};

/** DELETE /assignments/:assignmentId */
const deleteAssignment = asyncHandler(async (req, res) => {
  await loadAssignmentForTeacher(req.user, req.params.assignmentId);
  await query('DELETE FROM assignments WHERE id = $1', [req.params.assignmentId]);
  res.json({ success: true });
});

/** POST /assignments/:assignmentId/submit  { content } — enrolled students only */
const submitAssignment = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') throw createError('Only students can submit work', 403);
  const a = await query('SELECT * FROM assignments WHERE id = $1 AND is_published = true', [req.params.assignmentId]);
  if (!a.rows.length) throw createError('Assignment not found', 404);
  const asg = a.rows[0];
  const m = await query('SELECT 1 FROM classroom_members WHERE classroom_id = $1 AND user_id = $2 AND is_active = true', [asg.classroom_id, req.user.id]);
  if (!m.rows.length) throw createError('You are not enrolled in this class', 403);

  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw createError('Please write your answer or paste a link to your work', 400);
  if (content.length > 20000) throw createError('Submission is too long', 400);

  const now = new Date();
  const late = !!(asg.due_date && now > new Date(asg.due_date));
  if (late && !asg.allow_late_submissions) throw createError('The deadline has passed and late submissions are not allowed', 403);

  const existing = await query('SELECT id, status FROM submissions WHERE assignment_id = $1 AND student_id = $2', [asg.id, req.user.id]);
  if (existing.rows.length && existing.rows[0].status === 'graded') throw createError('This work was already graded and can no longer be changed', 409);

  const r = await query(
    `INSERT INTO submissions (assignment_id, student_id, content, status, submitted_at, is_late)
     VALUES ($1,$2,$3,'submitted',NOW(),$4)
     ON CONFLICT (assignment_id, student_id)
     DO UPDATE SET content = EXCLUDED.content, status = 'submitted', submitted_at = NOW(), is_late = EXCLUDED.is_late, updated_at = NOW()
     RETURNING *`,
    [asg.id, req.user.id, content, late]);
  res.status(201).json({ success: true, data: r.rows[0], message: late ? 'Submitted (marked late)' : 'Submitted!' });
});

/** GET /assignments/:assignmentId/submissions — teacher: every enrolled student with their state */
const listSubmissions = asyncHandler(async (req, res) => {
  const asg = await loadAssignmentForTeacher(req.user, req.params.assignmentId);
  const r = await query(
    `SELECT u.id AS student_id, u.first_name, u.last_name, u.username,
            s.id AS submission_id, s.content, s.status, s.score, s.feedback, s.submitted_at, s.is_late
     FROM classroom_members cm JOIN users u ON u.id = cm.user_id
     LEFT JOIN submissions s ON s.assignment_id = $2 AND s.student_id = u.id
     WHERE cm.classroom_id = $1 AND cm.is_active = true ORDER BY u.last_name, u.first_name`,
    [asg.classroom_id, asg.id]);
  res.json({ success: true, data: { assignment: asg, submissions: r.rows } });
});

/** PUT /submissions/:submissionId/grade  { score, feedback } */
const gradeSubmission = asyncHandler(async (req, res) => {
  const s = await query(
    `SELECT s.id, s.student_id, a.id AS assignment_id, a.title, a.total_points, a.classroom_id
     FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE s.id = $1`, [req.params.submissionId]);
  if (!s.rows.length) throw createError('Submission not found', 404);
  const sub = s.rows[0];
  await assertClassroomTeacher(req.user, sub.classroom_id);
  const score = Number(req.body.score);
  if (!Number.isFinite(score) || score < 0 || score > Number(sub.total_points)) {
    throw createError(`Score must be between 0 and ${sub.total_points}`, 400);
  }
  await query(
    `UPDATE submissions SET score = $1, feedback = $2, status = 'graded', graded_by = $3, graded_at = NOW(), updated_at = NOW() WHERE id = $4`,
    [Math.round(score), req.body.feedback || null, req.user.id, sub.id]);
  notify(sub.student_id, 'grade', 'Your work was graded', `“${sub.title}”: ${Math.round(score)}/${sub.total_points}`, { classroomId: sub.classroom_id });
  res.json({ success: true });
});

// ============================================================
// ATTENDANCE
// ============================================================
const saveAttendanceRecords = async (client, sessionId, records, allowed) => {
  for (const rec of records) {
    if (!allowed.has(rec.studentId)) throw createError('One of the students is not enrolled in this class', 400);
    if (!ATT_STATUS.includes(rec.status)) throw createError(`Invalid attendance status "${rec.status}"`, 400);
    await client.query(
      `INSERT INTO attendance_records (attendance_session_id, student_id, status, notes)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (attendance_session_id, student_id) DO UPDATE SET status = EXCLUDED.status, notes = EXCLUDED.notes, marked_at = NOW()`,
      [sessionId, rec.studentId, rec.status, rec.notes || null]);
  }
};

/** GET /classrooms/:classroomId/attendance */
const getAttendance = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  if (isTeacher) {
    const sessions = await query(
      `SELECT id, session_date, session_title, grading_period FROM attendance_sessions
       WHERE classroom_id = $1 ORDER BY session_date DESC, created_at DESC`, [classroomId]);
    const recs = await query(
      `SELECT ar.attendance_session_id, ar.student_id, ar.status, ar.notes
       FROM attendance_records ar JOIN attendance_sessions s ON s.id = ar.attendance_session_id WHERE s.classroom_id = $1`, [classroomId]);
    const bySession = {};
    recs.rows.forEach((r) => { (bySession[r.attendance_session_id] = bySession[r.attendance_session_id] || []).push(r); });
    return res.json({ success: true, data: sessions.rows.map((s) => ({ ...s, records: bySession[s.id] || [] })) });
  }
  const r = await query(
    `SELECT s.id, s.session_date, s.session_title, s.grading_period, ar.status, ar.notes
     FROM attendance_sessions s JOIN attendance_records ar ON ar.attendance_session_id = s.id AND ar.student_id = $2
     WHERE s.classroom_id = $1 ORDER BY s.session_date DESC`, [classroomId, req.user.id]);
  res.json({ success: true, data: r.rows, summary: attendanceSummary(r.rows) });
});

/** POST /classrooms/:classroomId/attendance { sessionDate, title, gradingPeriod, records:[{studentId,status,notes}] } */
const createAttendance = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const { sessionDate, title, records } = req.body;
  if (!sessionDate || Number.isNaN(new Date(sessionDate).getTime())) throw createError('A valid session date is required', 400);
  if (!Array.isArray(records) || !records.length) throw createError('Attendance records are required', 400);
  const allowed = await activeMemberIds(classroomId);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const s = await client.query(
      `INSERT INTO attendance_sessions (classroom_id, teacher_id, session_date, session_title, grading_period)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [classroomId, req.user.id, sessionDate, title || null, period(req.body.gradingPeriod)]);
    await saveAttendanceRecords(client, s.rows[0].id, records, allowed);
    await client.query('COMMIT');
    res.status(201).json({ success: true, data: s.rows[0] });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
});

/** PUT /classrooms/:classroomId/attendance/:sessionId — edit statuses of an existing session */
const updateAttendance = asyncHandler(async (req, res) => {
  const { classroomId, sessionId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const own = await query('SELECT id FROM attendance_sessions WHERE id = $1 AND classroom_id = $2', [sessionId, classroomId]);
  if (!own.rows.length) throw createError('Attendance session not found', 404);
  if (!Array.isArray(req.body.records) || !req.body.records.length) throw createError('Attendance records are required', 400);
  const allowed = await activeMemberIds(classroomId);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    await saveAttendanceRecords(client, sessionId, req.body.records, allowed);
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
});

/** DELETE /classrooms/:classroomId/attendance/:sessionId */
const deleteAttendance = asyncHandler(async (req, res) => {
  await assertClassroomTeacher(req.user, req.params.classroomId);
  await query('DELETE FROM attendance_sessions WHERE id = $1 AND classroom_id = $2', [req.params.sessionId, req.params.classroomId]);
  res.json({ success: true });
});

// ============================================================
// PARTICIPATION
// ============================================================
/** GET /classrooms/:classroomId/participation */
const getParticipation = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  const r = isTeacher
    ? await query(
      `SELECT p.id, p.student_id, u.first_name, u.last_name, p.score, p.note, p.grading_period, p.recorded_on
       FROM participation_records p JOIN users u ON u.id = p.student_id
       WHERE p.classroom_id = $1 ORDER BY p.recorded_on DESC, p.created_at DESC`, [classroomId])
    : await query(
      `SELECT id, student_id, score, note, grading_period, recorded_on FROM participation_records
       WHERE classroom_id = $1 AND student_id = $2 ORDER BY recorded_on DESC`, [classroomId, req.user.id]);
  res.json({ success: true, data: r.rows });
});

/** POST /classrooms/:classroomId/participation { studentId, score, note, gradingPeriod, recordedOn } */
const addParticipation = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const { studentId, note, recordedOn } = req.body;
  const score = Number(req.body.score);
  if (!Number.isFinite(score) || score < 0 || score > 100) throw createError('Participation score must be between 0 and 100', 400);
  const allowed = await activeMemberIds(classroomId);
  if (!allowed.has(studentId)) throw createError('That student is not enrolled in this class', 400);
  const r = await query(
    `INSERT INTO participation_records (classroom_id, student_id, score, note, grading_period, recorded_on, recorded_by)
     VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7) RETURNING *`,
    [classroomId, studentId, score, note || null, period(req.body.gradingPeriod), recordedOn || null, req.user.id]);
  res.status(201).json({ success: true, data: r.rows[0] });
});

/** DELETE /classrooms/:classroomId/participation/:recordId */
const deleteParticipation = asyncHandler(async (req, res) => {
  await assertClassroomTeacher(req.user, req.params.classroomId);
  await query('DELETE FROM participation_records WHERE id = $1 AND classroom_id = $2', [req.params.recordId, req.params.classroomId]);
  res.json({ success: true });
});

// ============================================================
// MATERIALS / LEARNING RESOURCES
// ============================================================
const validUrl = (u) => { try { const x = new URL(u); return ['http:', 'https:'].includes(x.protocol); } catch { return false; } };

/** POST /classrooms/:classroomId/materials { title, description, url, topic, resourceType } */
const createMaterial = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  await assertClassroomTeacher(req.user, classroomId);
  const { title, description, url, topic } = req.body;
  const type = req.body.resourceType || 'material';
  if (!title || !String(title).trim()) throw createError('Title is required', 400);
  if (!RESOURCE_TYPES.includes(type)) throw createError('Invalid resource type', 400);
  if (url && !validUrl(url)) throw createError('The link must start with http:// or https://', 400);
  const r = await query(
    `INSERT INTO materials (classroom_id, uploader_id, title, description, file_url, topic, resource_type, file_type)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'link') RETURNING *`,
    [classroomId, req.user.id, String(title).trim(), description || null, url || null, topic ? String(topic).trim() : null, type]);
  res.status(201).json({ success: true, data: r.rows[0] });
});

/** DELETE /classrooms/:classroomId/materials/:materialId */
const deleteMaterial = asyncHandler(async (req, res) => {
  await assertClassroomTeacher(req.user, req.params.classroomId);
  await query('DELETE FROM materials WHERE id = $1 AND classroom_id = $2', [req.params.materialId, req.params.classroomId]);
  res.json({ success: true });
});

/** GET /classrooms/:classroomId/materials/progress — student's completed material ids */
const myMaterialProgress = asyncHandler(async (req, res) => {
  await assertClassroomAccess(req.user, req.params.classroomId);
  const r = await query(
    `SELECT mp.material_id FROM material_progress mp JOIN materials m ON m.id = mp.material_id
     WHERE m.classroom_id = $1 AND mp.student_id = $2`, [req.params.classroomId, req.user.id]);
  res.json({ success: true, data: r.rows.map((x) => x.material_id) });
});

module.exports = {
  listAssignments, createAssignment, deleteAssignment, submitAssignment, listSubmissions, gradeSubmission,
  getAttendance, createAttendance, updateAttendance, deleteAttendance,
  getParticipation, addParticipation, deleteParticipation,
  createMaterial, deleteMaterial, myMaterialProgress
};
