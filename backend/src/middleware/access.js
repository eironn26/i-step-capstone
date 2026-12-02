const { query } = require('../config/database');
const { createError } = require('./errorHandler');

const isTeacherRole = (user) => user && (user.role === 'teacher' || user.role === 'admin');

/** Classroom the user teaches (admin: any). Throws 404/403. */
const assertClassroomTeacher = async (user, classroomId) => {
  const r = await query('SELECT id, teacher_id, name, subject FROM classrooms WHERE id = $1 AND is_active = true', [classroomId]);
  if (!r.rows.length) throw createError('Classroom not found', 404);
  const c = r.rows[0];
  if (user.role !== 'admin' && c.teacher_id !== user.id) {
    throw createError('You can only manage classrooms that you teach', 403);
  }
  return c;
};

/** Teacher (own class), admin, or enrolled student of the classroom. Returns { classroom, isTeacher }. */
const assertClassroomAccess = async (user, classroomId) => {
  const r = await query('SELECT id, teacher_id, name, subject, allow_student_posts FROM classrooms WHERE id = $1 AND is_active = true', [classroomId]);
  if (!r.rows.length) throw createError('Classroom not found', 404);
  const c = r.rows[0];
  if (user.role === 'admin' || c.teacher_id === user.id) return { classroom: c, isTeacher: true };
  const m = await query(
    'SELECT 1 FROM classroom_members WHERE classroom_id = $1 AND user_id = $2 AND is_active = true',
    [classroomId, user.id]
  );
  if (!m.rows.length) throw createError('Access denied to this classroom', 403);
  return { classroom: c, isTeacher: false };
};

/** Classroom ids this teacher teaches (admin: all active classrooms). */
const teacherClassroomIds = async (user) => {
  const r = user.role === 'admin'
    ? await query('SELECT id FROM classrooms WHERE is_active = true')
    : await query('SELECT id FROM classrooms WHERE teacher_id = $1 AND is_active = true', [user.id]);
  return r.rows.map((x) => x.id);
};

/**
 * Classrooms in which `studentId` is an active member AND the teacher teaches.
 * Throws 403 if there is none — this is THE guard for any teacher-side student data.
 */
const sharedClassroomIds = async (teacher, studentId, onlyClassroomId = null) => {
  const mine = await teacherClassroomIds(teacher);
  if (!mine.length) throw createError('You do not have any classes yet', 403);
  const r = await query(
    `SELECT classroom_id FROM classroom_members
     WHERE user_id = $1 AND is_active = true AND classroom_id = ANY($2::uuid[])`,
    [studentId, mine]
  );
  let ids = r.rows.map((x) => x.classroom_id);
  if (onlyClassroomId) ids = ids.filter((id) => id === onlyClassroomId);
  if (!ids.length) throw createError('This student is not enrolled in any of your classes', 403);
  return ids;
};

const assertStudentRole = (user) => {
  if (user.role !== 'student') throw createError('Students only', 403);
};

module.exports = {
  isTeacherRole, assertClassroomTeacher, assertClassroomAccess,
  teacherClassroomIds, sharedClassroomIds, assertStudentRole
};
