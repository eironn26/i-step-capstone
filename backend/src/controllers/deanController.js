const { query, getClient } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { loadAcademicData } = require('../services/academicData');
const D = require('../services/deanAnalytics');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SEMESTERS = ['1st', '2nd', 'summer'];
// DATE columns returned as plain 'YYYY-MM-DD' strings (no timezone shifting)
const TERM_COLS = `id, name, school_year, semester, to_char(start_date, 'YYYY-MM-DD') AS start_date,
  to_char(end_date, 'YYYY-MM-DD') AS end_date, is_current, created_by, created_at, updated_at`;
const CACHE_MS = 60 * 1000;
const cache = new Map(); // key: termId|'all' -> { at, value }

// ------------------------------------------------------------------
// helpers
// ------------------------------------------------------------------
const loadTerm = async (termId) => {
  if (!termId) return null;
  if (termId === 'current') {
    const r = await query(`SELECT ${TERM_COLS} FROM academic_terms WHERE is_current = true LIMIT 1`);
    return r.rows[0] || null;
  }
  if (!UUID_RE.test(termId)) throw createError('Invalid term', 400);
  const r = await query(`SELECT ${TERM_COLS} FROM academic_terms WHERE id = $1`, [termId]);
  if (!r.rows.length) throw createError('Term not found', 404);
  return r.rows[0];
};

/** Whole-school analysis (read-only). Cached for a minute per term. */
const getSnapshot = async (termId) => {
  const term = await loadTerm(termId);
  const key = term ? term.id : 'all';
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const cls = await query('SELECT id FROM classrooms WHERE is_active = true');
  const mem = await query(
    `SELECT DISTINCT cm.user_id FROM classroom_members cm
       JOIN users u ON u.id = cm.user_id AND u.is_active = true AND u.role::text = 'student'
       JOIN classrooms c ON c.id = cm.classroom_id AND c.is_active = true
      WHERE cm.is_active = true`);
  const classroomIds = cls.rows.map((r) => r.id);
  const studentIds = mem.rows.map((r) => r.user_id);
  const raw = await loadAcademicData(studentIds, classroomIds);
  const snapshot = D.buildSchool(D.filterByTerm(raw, term), studentIds, classroomIds);
  const value = { term, snapshot };
  cache.set(key, { at: Date.now(), value });
  return value;
};

const scopeSnapshot = (snap, { teacherId, classroomId }) => {
  let { classrooms, attention, students } = snap;
  if (classroomId) {
    classrooms = classrooms.filter((c) => c.id === classroomId);
    attention = attention.filter((a) => a.classrooms.some((c) => c.id === classroomId));
    students = students.filter((s) => s.classrooms.some((c) => c.id === classroomId));
  }
  if (teacherId) {
    classrooms = classrooms.filter((c) => c.teacherId === teacherId);
    attention = attention.filter((a) => a.classrooms.some((c) => c.teacherId === teacherId));
    students = students.filter((s) => s.classrooms.some((c) => c.teacherId === teacherId));
  }
  return { ...snap, classrooms, attention, students };
};

const cleanId = (v, label) => {
  if (!v) return null;
  if (!UUID_RE.test(String(v))) throw createError(`Invalid ${label}`, 400);
  return String(v);
};

const audit = (req, action, details) =>
  query(
    `INSERT INTO developer_audit_logs (actor_id, actor_email, actor_role, action, details) VALUES ($1,$2,'admin',$3,$4)`,
    [req.user.id, req.user.email || null, action, JSON.stringify(details || {})]
  ).catch((e) => console.error('Dean audit log failed:', e.message));

// ------------------------------------------------------------------
// GET /dean/overview?termId=
// ------------------------------------------------------------------
const overview = asyncHandler(async (req, res) => {
  const { term, snapshot } = await getSnapshot(req.query.termId);
  const totals = await query(
    `SELECT
       (SELECT COUNT(*)::int FROM users WHERE role::text = 'teacher' AND is_active = true) AS teachers,
       (SELECT COUNT(*)::int FROM users WHERE role::text = 'student' AND is_active = true) AS students,
       (SELECT COUNT(*)::int FROM classrooms WHERE is_active = true) AS classrooms,
       (SELECT COUNT(*)::int FROM quizzes q JOIN classrooms c ON c.id = q.classroom_id WHERE c.is_active = true) AS quizzes,
       (SELECT COUNT(*)::int FROM assignments a JOIN classrooms c ON c.id = a.classroom_id WHERE c.is_active = true) AS activities,
       (SELECT COUNT(DISTINCT cm.user_id)::int FROM classroom_members cm JOIN classrooms c ON c.id = cm.classroom_id
          WHERE cm.is_active = true AND c.is_active = true) AS enrolled_students`);
  const activity = await recentActivity(10);
  res.json({
    success: true,
    data: {
      term, totals: totals.rows[0], cards: snapshot.cards, teachers: snapshot.teachers,
      attention: snapshot.attention.slice(0, 8), attentionTotal: snapshot.attention.length,
      attendanceTrend: snapshot.attendanceTrend, alerts: snapshot.alerts, recentActivity: activity
    }
  });
});

// ------------------------------------------------------------------
// GET /dean/monitoring?termId=&teacherId=&classroomId=
// ------------------------------------------------------------------
const monitoring = asyncHandler(async (req, res) => {
  const teacherId = cleanId(req.query.teacherId, 'teacher');
  const classroomId = cleanId(req.query.classroomId, 'class');
  const { term, snapshot } = await getSnapshot(req.query.termId);
  const s = scopeSnapshot(snapshot, { teacherId, classroomId });

  const inScope = new Set(s.classrooms.map((c) => c.id));
  const lowAttendance = s.students
    .filter((x) => x.attendancePercent !== null && x.attendancePercent < 75)
    .map((x) => ({ id: x.id, name: x.name, attendancePercent: x.attendancePercent, classrooms: x.classrooms.filter((c) => inScope.has(c.id)).map((c) => ({ name: c.name, teacherName: c.teacherName })) }))
    .sort((a, b) => a.attendancePercent - b.attendancePercent).slice(0, 50);
  const lowParticipation = s.students
    .filter((x) => x.participationAverage !== null && x.participationAverage < 75)
    .map((x) => ({ id: x.id, name: x.name, participationAverage: x.participationAverage, classrooms: x.classrooms.filter((c) => inScope.has(c.id)).map((c) => ({ name: c.name, teacherName: c.teacherName })) }))
    .sort((a, b) => a.participationAverage - b.participationAverage).slice(0, 50);

  const teachers = await query(
    `SELECT DISTINCT u.id, u.first_name, u.last_name FROM classrooms c JOIN users u ON u.id = c.teacher_id
      WHERE c.is_active = true ORDER BY u.last_name, u.first_name`);
  const allClasses = snapshot.classrooms.map((c) => ({ id: c.id, name: c.name, teacherId: c.teacherId, teacherName: c.teacherName }));

  res.json({
    success: true,
    data: {
      term, classrooms: s.classrooms, lowAttendance, lowParticipation,
      attendanceTrend: snapshot.attendanceTrend, // school-wide trend
      filters: { teachers: teachers.rows, classrooms: allClasses }
    }
  });
});

// ------------------------------------------------------------------
// GET /dean/attention?termId=&teacherId=
// ------------------------------------------------------------------
const attention = asyncHandler(async (req, res) => {
  const teacherId = cleanId(req.query.teacherId, 'teacher');
  const { term, snapshot } = await getSnapshot(req.query.termId);
  const s = scopeSnapshot(snapshot, { teacherId });
  res.json({ success: true, data: { term, students: s.attention, total: s.attention.length } });
});

// ------------------------------------------------------------------
// GET /dean/reports/:type?termId=&format=json|csv
// ------------------------------------------------------------------
const report = asyncHandler(async (req, res) => {
  const def = D.REPORTS[req.params.type];
  if (!def) throw createError('Unknown report type', 404);
  const { term, snapshot } = await getSnapshot(req.query.termId);
  const rows = def.rows(snapshot);
  if (req.query.format === 'csv') {
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="istep-${req.params.type}-${stamp}.csv"`);
    return res.send(D.toCsv(def.columns, rows));
  }
  res.json({ success: true, data: { type: req.params.type, title: def.title, term, generatedAt: new Date().toISOString(), columns: def.columns, rows } });
});

// ------------------------------------------------------------------
// Academic activity feed (teacher actions recorded by the audit middleware)
// ------------------------------------------------------------------
const recentActivity = async (limit) => {
  const r = await query(
    `SELECT l.id, l.created_at, l.action, l.details, u.first_name, u.last_name, l.actor_email, c.name AS classroom_name
       FROM developer_audit_logs l
       LEFT JOIN users u ON u.id = l.actor_id
       LEFT JOIN classrooms c ON c.id = l.target_id
      WHERE l.actor_role = 'teacher'
      ORDER BY l.created_at DESC LIMIT $1`, [limit]);
  return r.rows.map((x) => ({
    id: x.id, at: x.created_at, teacher: x.first_name ? `${x.first_name} ${x.last_name}` : (x.actor_email || 'Unknown'),
    label: (x.details && x.details.label) || x.action, classroomName: x.classroom_name || null
  }));
};

const activity = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  res.json({ success: true, data: await recentActivity(limit) });
});

// ------------------------------------------------------------------
// Academic terms (Dean manages the school calendar; no academic records are touched)
// ------------------------------------------------------------------
const parseDate = (v, label) => {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(String(v)) || Number.isNaN(new Date(`${v}T00:00:00Z`).getTime())) throw createError(`${label} must be a valid date`, 400);
  return String(v);
};
const validateTerm = (b) => {
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name || name.length > 120) throw createError('Term name is required (max 120 characters)', 400);
  if (!/^\d{4}-\d{4}$/.test(String(b.schoolYear || ''))) throw createError('School year must look like 2025-2026', 400);
  const [a, z] = String(b.schoolYear).split('-').map(Number);
  if (z !== a + 1) throw createError('School year must be consecutive years, e.g. 2025-2026', 400);
  if (!SEMESTERS.includes(b.semester)) throw createError('Semester must be 1st, 2nd or summer', 400);
  const startDate = parseDate(b.startDate, 'Start date');
  const endDate = parseDate(b.endDate, 'End date');
  if (endDate < startDate) throw createError('End date cannot be before the start date', 400);
  return { name, schoolYear: b.schoolYear, semester: b.semester, startDate, endDate };
};

const listTerms = asyncHandler(async (req, res) => {
  const r = await query(`SELECT ${TERM_COLS} FROM academic_terms ORDER BY start_date DESC, created_at DESC`);
  res.json({ success: true, data: r.rows });
});

const setCurrent = async (id) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    await client.query('UPDATE academic_terms SET is_current = false WHERE is_current = true AND id <> $1', [id]);
    await client.query('UPDATE academic_terms SET is_current = true, updated_at = NOW() WHERE id = $1', [id]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
};

const createTerm = asyncHandler(async (req, res) => {
  const t = validateTerm(req.body);
  const r = await query(
    `INSERT INTO academic_terms (name, school_year, semester, start_date, end_date, created_by)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [t.name, t.schoolYear, t.semester, t.startDate, t.endDate, req.user.id]);
  if (req.body.isCurrent) await setCurrent(r.rows[0].id);
  cache.clear();
  audit(req, 'term_create', { label: `Created academic term "${t.name}"`, name: t.name });
  const fresh = await query(`SELECT ${TERM_COLS} FROM academic_terms WHERE id = $1`, [r.rows[0].id]);
  res.status(201).json({ success: true, data: fresh.rows[0] });
});

const updateTerm = asyncHandler(async (req, res) => {
  const id = cleanId(req.params.id, 'term');
  const cur = await query(`SELECT ${TERM_COLS} FROM academic_terms WHERE id = $1`, [id]);
  if (!cur.rows.length) throw createError('Term not found', 404);
  const old = cur.rows[0];
  const t = validateTerm({
    name: req.body.name ?? old.name, schoolYear: req.body.schoolYear ?? old.school_year, semester: req.body.semester ?? old.semester,
    startDate: req.body.startDate ?? old.start_date, endDate: req.body.endDate ?? old.end_date
  });
  await query(
    `UPDATE academic_terms SET name=$1, school_year=$2, semester=$3, start_date=$4, end_date=$5, updated_at=NOW() WHERE id=$6`,
    [t.name, t.schoolYear, t.semester, t.startDate, t.endDate, id]);
  if (req.body.isCurrent === true) await setCurrent(id);
  if (req.body.isCurrent === false) await query('UPDATE academic_terms SET is_current = false WHERE id = $1', [id]);
  cache.clear();
  audit(req, 'term_update', { label: `Updated academic term "${t.name}"`, name: t.name, isCurrent: req.body.isCurrent });
  const fresh = await query(`SELECT ${TERM_COLS} FROM academic_terms WHERE id = $1`, [id]);
  res.json({ success: true, data: fresh.rows[0] });
});

const deleteTerm = asyncHandler(async (req, res) => {
  const id = cleanId(req.params.id, 'term');
  const r = await query('DELETE FROM academic_terms WHERE id = $1 RETURNING name', [id]);
  if (!r.rows.length) throw createError('Term not found', 404);
  cache.clear();
  audit(req, 'term_delete', { label: `Deleted academic term "${r.rows[0].name}"`, name: r.rows[0].name });
  res.json({ success: true });
});

module.exports = { overview, monitoring, attention, report, activity, listTerms, createTerm, updateTerm, deleteTerm, _clearCache: () => cache.clear() };
