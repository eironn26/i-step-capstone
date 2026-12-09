const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { assertClassroomAccess } = require('../middleware/access');

const generateInviteCode = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 8; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
};

/**
 * GET /api/classrooms - Get user's classrooms
 */
const getClassrooms = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const role = req.user.role;

  let result;
  if (role === 'admin') {
    // Dean: every active classroom with its teacher (read-only monitoring). Optional ?teacherId=
    const teacherId = req.query.teacherId || null;
    result = await query(
      `SELECT c.*,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name, u.avatar_url as teacher_avatar,
        COUNT(DISTINCT cm.id) as student_count,
        COUNT(DISTINCT a.id) as assignment_count
       FROM classrooms c
       JOIN users u ON u.id = c.teacher_id
       LEFT JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.is_active = true
       LEFT JOIN assignments a ON a.classroom_id = c.id
       WHERE c.is_active = true AND ($1::uuid IS NULL OR c.teacher_id = $1::uuid)
       GROUP BY c.id, u.first_name, u.last_name, u.avatar_url
       ORDER BY u.last_name, c.name`,
      [teacherId]
    );
  } else if (role === 'teacher') {
    result = await query(
      `SELECT c.*, 
        COUNT(DISTINCT cm.id) as student_count,
        COUNT(DISTINCT a.id) as assignment_count
       FROM classrooms c
       LEFT JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.is_active = true
       LEFT JOIN assignments a ON a.classroom_id = c.id
       WHERE c.teacher_id = $1 AND c.is_active = true
       GROUP BY c.id ORDER BY c.created_at DESC`,
      [userId]
    );
  } else {
    result = await query(
      `SELECT c.*,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name, u.avatar_url as teacher_avatar,
        COUNT(DISTINCT cm2.id) as student_count
       FROM classrooms c
       JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.user_id = $1 AND cm.is_active = true
       JOIN users u ON u.id = c.teacher_id
       LEFT JOIN classroom_members cm2 ON cm2.classroom_id = c.id AND cm2.is_active = true
       WHERE c.is_active = true
       GROUP BY c.id, u.first_name, u.last_name, u.avatar_url, cm.joined_at
       ORDER BY cm.joined_at DESC`,
      [userId]
    );
  }

  res.json({ success: true, data: result.rows });
});

/**
 * POST /api/classrooms - Create a classroom
 */
const createClassroom = asyncHandler(async (req, res) => {
  if (req.user.role === 'student') throw createError('Students cannot create classrooms', 403);

  const { name, description, subject, gradeLevel, colorTheme } = req.body;
  let inviteCode = generateInviteCode();

  // Ensure unique invite code
  let attempts = 0;
  while (attempts < 5) {
    const existing = await query('SELECT id FROM classrooms WHERE invite_code = $1', [inviteCode]);
    if (!existing.rows.length) break;
    inviteCode = generateInviteCode();
    attempts++;
  }

  const result = await query(
    `INSERT INTO classrooms (teacher_id, name, description, subject, grade_level, invite_code, color_theme)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [req.user.id, name, description, subject, gradeLevel, inviteCode, colorTheme || '#4F46E5']
  );

  res.status(201).json({ success: true, data: result.rows[0] });
});

/**
 * GET /api/classrooms/:classroomId - Get classroom detail
 */
const getClassroom = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;

  const result = await query(
    `SELECT c.*, u.first_name as teacher_first_name, u.last_name as teacher_last_name, u.avatar_url as teacher_avatar,
      COUNT(DISTINCT cm.id) as student_count
     FROM classrooms c
     JOIN users u ON u.id = c.teacher_id
     LEFT JOIN classroom_members cm ON cm.classroom_id = c.id AND cm.is_active = true
     WHERE c.id = $1 GROUP BY c.id, u.first_name, u.last_name, u.avatar_url`,
    [classroomId]
  );

  if (!result.rows.length) throw createError('Classroom not found', 404);

  // Get members
  const members = await query(
    `SELECT u.id, u.first_name, u.last_name, u.username, u.avatar_url, cm.joined_at
     FROM classroom_members cm JOIN users u ON u.id = cm.user_id
     WHERE cm.classroom_id = $1 AND cm.is_active = true ORDER BY cm.joined_at`,
    [classroomId]
  );

  res.json({ success: true, data: { ...result.rows[0], members: members.rows } });
});

/**
 * POST /api/classrooms/join - Join via invite code
 */
const joinClassroom = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;

  const classroom = await query(
    'SELECT id, name, teacher_id, max_students FROM classrooms WHERE invite_code = $1 AND is_active = true',
    [inviteCode.toUpperCase()]
  );

  if (!classroom.rows.length) throw createError('Invalid invite code', 404);

  const cls = classroom.rows[0];
  if (cls.teacher_id === req.user.id) throw createError('You are the teacher of this classroom', 400);

  // Check if already member
  const existing = await query(
    'SELECT id, is_active FROM classroom_members WHERE classroom_id = $1 AND user_id = $2',
    [cls.id, req.user.id]
  );

  if (existing.rows.length && existing.rows[0].is_active) {
    throw createError('Already a member of this classroom', 409);
  }

  // Check max students
  const count = await query(
    'SELECT COUNT(*) as cnt FROM classroom_members WHERE classroom_id = $1 AND is_active = true',
    [cls.id]
  );
  if (parseInt(count.rows[0].cnt) >= cls.max_students) {
    throw createError('Classroom is full', 400);
  }

  if (existing.rows.length) {
    await query('UPDATE classroom_members SET is_active = true WHERE classroom_id = $1 AND user_id = $2', [cls.id, req.user.id]);
  } else {
    await query('INSERT INTO classroom_members (classroom_id, user_id) VALUES ($1, $2)', [cls.id, req.user.id]);
  }

  res.json({ success: true, message: `Joined "${cls.name}" successfully`, data: { classroomId: cls.id } });
});

/**
 * GET /api/classrooms/:classroomId/announcements
 */
const getAnnouncements = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const offset = (page - 1) * limit;

  const result = await query(
    `SELECT a.*, u.first_name, u.last_name, u.username, u.avatar_url, u.role as author_role,
      (SELECT COUNT(*)::int FROM announcement_comments ac WHERE ac.announcement_id = a.id) as comment_count
     FROM announcements a
     JOIN users u ON u.id = a.author_id
     WHERE a.classroom_id = $1
     ORDER BY a.is_pinned DESC, a.created_at DESC
     LIMIT $2 OFFSET $3`,
    [classroomId, limit, offset]
  );

  res.json({ success: true, data: result.rows });
});

/**
 * POST /api/classrooms/:classroomId/announcements
 * Teachers post announcements or discussions; students may only post (as discussions)
 * when the teacher enabled student posts for the classroom.
 */
const createAnnouncement = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;
  const { title, attachments } = req.body;
  const content = typeof req.body.content === 'string' ? req.body.content.trim() : '';
  if (!content) throw createError('Post content is required', 400);
  if (content.length > 5000) throw createError('Post is too long (max 5000 characters)', 400);

  const { classroom, isTeacher } = await assertClassroomAccess(req.user, classroomId);
  if (!isTeacher && !classroom.allow_student_posts) {
    throw createError('Only the teacher can post in this classroom', 403);
  }
  const postType = isTeacher && req.body.postType === 'discussion' ? 'discussion' : (isTeacher ? 'announcement' : 'discussion');

  const ins = await query(
    'INSERT INTO announcements (classroom_id, author_id, title, content, attachments, post_type) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id',
    [classroomId, req.user.id, title || null, content, JSON.stringify(attachments || []), postType]
  );
  const result = await query(
    `SELECT a.*, u.first_name, u.last_name, u.username, u.avatar_url, u.role as author_role, 0 as comment_count
     FROM announcements a JOIN users u ON u.id = a.author_id WHERE a.id = $1`,
    [ins.rows[0].id]
  );

  res.status(201).json({ success: true, data: result.rows[0] });
});

/**
 * GET /api/classrooms/:classroomId/materials
 */
const getMaterials = asyncHandler(async (req, res) => {
  const { classroomId } = req.params;

  const result = await query(
    `SELECT m.*, u.first_name, u.last_name FROM materials m
     JOIN users u ON u.id = m.uploader_id
     WHERE m.classroom_id = $1 AND m.is_visible = true
     ORDER BY m.created_at DESC`,
    [classroomId]
  );

  res.json({ success: true, data: result.rows });
});

module.exports = { getClassrooms, createClassroom, getClassroom, joinClassroom, getAnnouncements, createAnnouncement, getMaterials };
