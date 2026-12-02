const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { assertClassroomAccess } = require('../middleware/access');

const MAX_LEN = 2000;

const mapComment = (r, user, isTeacher) => ({
  id: r.id,
  announcementId: r.announcement_id,
  content: r.content,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  isEdited: r.is_edited,
  author: {
    id: r.author_id, firstName: r.first_name, lastName: r.last_name,
    username: r.username, avatarUrl: r.avatar_url, role: r.role
  },
  canEdit: r.author_id === user.id,
  canDelete: r.author_id === user.id || isTeacher
});

const SELECT_COMMENT = `
  SELECT c.id, c.announcement_id, c.author_id, c.content, c.created_at, c.updated_at, c.is_edited,
         u.first_name, u.last_name, u.username, u.avatar_url, u.role
  FROM announcement_comments c JOIN users u ON u.id = c.author_id`;

const requirePost = async (classroomId, announcementId) => {
  const r = await query('SELECT id, author_id, title FROM announcements WHERE id = $1 AND classroom_id = $2', [announcementId, classroomId]);
  if (!r.rows.length) throw createError('Post not found in this classroom', 404);
  return r.rows[0];
};

const cleanContent = (raw) => {
  const content = typeof raw === 'string' ? raw.trim() : '';
  if (!content) throw createError('Comment cannot be empty', 400);
  if (content.length > MAX_LEN) throw createError(`Comment is too long (max ${MAX_LEN} characters)`, 400);
  return content;
};

/** GET /classrooms/:classroomId/announcements/:announcementId/comments */
const listComments = asyncHandler(async (req, res) => {
  const { classroomId, announcementId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  await requirePost(classroomId, announcementId);
  const r = await query(`${SELECT_COMMENT} WHERE c.announcement_id = $1 ORDER BY c.created_at ASC`, [announcementId]);
  res.json({ success: true, data: r.rows.map((x) => mapComment(x, req.user, isTeacher)), count: r.rows.length });
});

/** POST /classrooms/:classroomId/announcements/:announcementId/comments  { content } */
const createComment = asyncHandler(async (req, res) => {
  const { classroomId, announcementId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  const post = await requirePost(classroomId, announcementId);
  const content = cleanContent(req.body.content);

  const ins = await query(
    'INSERT INTO announcement_comments (announcement_id, author_id, content) VALUES ($1, $2, $3) RETURNING id',
    [announcementId, req.user.id, content]
  );
  const row = await query(`${SELECT_COMMENT} WHERE c.id = $1`, [ins.rows[0].id]);
  const count = await query('SELECT COUNT(*)::int AS n FROM announcement_comments WHERE announcement_id = $1', [announcementId]);

  // let the post's author know (best effort)
  if (post.author_id !== req.user.id) {
    query(
      'INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1, $2, $3, $4, $5)',
      [post.author_id, 'announcement', 'New comment on your post',
        `${req.user.first_name} ${req.user.last_name} commented on your post.`,
        JSON.stringify({ classroomId, announcementId })]
    ).catch(() => {});
  }

  res.status(201).json({ success: true, data: mapComment(row.rows[0], req.user, isTeacher), commentCount: count.rows[0].n });
});

/** PUT .../comments/:commentId  { content }  — author only */
const updateComment = asyncHandler(async (req, res) => {
  const { classroomId, announcementId, commentId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  await requirePost(classroomId, announcementId);
  const content = cleanContent(req.body.content);

  const own = await query('SELECT author_id FROM announcement_comments WHERE id = $1 AND announcement_id = $2', [commentId, announcementId]);
  if (!own.rows.length) throw createError('Comment not found', 404);
  if (own.rows[0].author_id !== req.user.id) throw createError('You can only edit your own comments', 403);

  await query('UPDATE announcement_comments SET content = $1, is_edited = true, updated_at = NOW() WHERE id = $2', [content, commentId]);
  const row = await query(`${SELECT_COMMENT} WHERE c.id = $1`, [commentId]);
  res.json({ success: true, data: mapComment(row.rows[0], req.user, isTeacher) });
});

/** DELETE .../comments/:commentId — author, or the classroom's teacher (moderation), or admin */
const deleteComment = asyncHandler(async (req, res) => {
  const { classroomId, announcementId, commentId } = req.params;
  const { isTeacher } = await assertClassroomAccess(req.user, classroomId);
  await requirePost(classroomId, announcementId);
  const own = await query('SELECT author_id FROM announcement_comments WHERE id = $1 AND announcement_id = $2', [commentId, announcementId]);
  if (!own.rows.length) throw createError('Comment not found', 404);
  if (own.rows[0].author_id !== req.user.id && !isTeacher) throw createError('You cannot delete this comment', 403);

  await query('DELETE FROM announcement_comments WHERE id = $1', [commentId]);
  const count = await query('SELECT COUNT(*)::int AS n FROM announcement_comments WHERE announcement_id = $1', [announcementId]);
  res.json({ success: true, commentCount: count.rows[0].n });
});

module.exports = { listComments, createComment, updateComment, deleteComment };
