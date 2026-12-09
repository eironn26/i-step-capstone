const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');

const ROLES = ['student', 'teacher', 'admin', 'developer'];

const audit = (req, action, target, details = {}) =>
  query(
    `INSERT INTO developer_audit_logs (actor_id, actor_email, action, target_id, target_email, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [req.user.id, req.user.email || null, action, target.id, target.email, JSON.stringify(details)]
  );

// Load target and block dangerous actions (self / other developers)
const loadTarget = async (req) => {
  const { userId } = req.params;
  const r = await query('SELECT id, email, role, is_active FROM users WHERE id = $1', [userId]);
  if (!r.rows.length) throw createError('User not found', 404);
  const target = r.rows[0];
  if (target.id === req.user.id) throw createError('You cannot perform this action on your own account', 400);
  if (target.role === 'developer') throw createError('Developer accounts cannot be modified from this panel', 403);
  return target;
};

/** GET /api/dev/users?page&limit&role&search */
const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(parseInt(req.query.limit) || 20, 100);
  const offset = (page - 1) * limit;
  const { role, search } = req.query;

  let where = 'WHERE 1=1';
  const params = [];
  let i = 1;
  if (role) { where += ` AND role = $${i++}`; params.push(role); }
  if (search) {
    where += ` AND (email ILIKE $${i} OR username ILIKE $${i} OR first_name ILIKE $${i} OR last_name ILIKE $${i})`;
    params.push(`%${search}%`);
    i++;
  }

  const rows = await query(
    `SELECT id, email, first_name, last_name, username, role, is_active, created_at, last_login
     FROM users ${where} ORDER BY created_at DESC LIMIT $${i} OFFSET $${i + 1}`,
    [...params, limit, offset]
  );
  const count = await query(`SELECT COUNT(*) FROM users ${where}`, params);
  res.json({ success: true, data: rows.rows, total: parseInt(count.rows[0].count) });
});

/** POST /api/dev/users/:userId/reset-password  -> returns a temporary password ONCE */
const resetPassword = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const tempPassword = crypto.randomBytes(9).toString('base64url'); // 12 chars
  const hash = await bcrypt.hash(tempPassword, 12);
  await query(
    `UPDATE users SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL WHERE id = $2`,
    [hash, target.id]
  );
  await audit(req, 'reset_password', target);
  res.json({ success: true, data: { tempPassword }, message: 'Password reset. Share the temporary password securely.' });
});

/** PATCH /api/dev/users/:userId/status  { isActive } */
const setStatus = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const isActive = !!req.body.isActive;
  await query('UPDATE users SET is_active = $1 WHERE id = $2', [isActive, target.id]);
  await audit(req, 'set_status', target, { isActive });
  res.json({ success: true, message: `User ${isActive ? 'activated' : 'deactivated'}` });
});

/** PATCH /api/dev/users/:userId/role  { role }  (cannot grant developer here) */
const setRole = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const { role } = req.body;
  if (!ROLES.includes(role) || role === 'developer') throw createError('Invalid role', 400);
  await query('UPDATE users SET role = $1 WHERE id = $2', [role, target.id]);
  await audit(req, 'set_role', target, { from: target.role, to: role });
  res.json({ success: true, message: 'Role updated' });
});

/**
 * DELETE /api/dev/users/:userId?permanent=true
 * Default = soft delete (deactivate). permanent=true removes the row and,
 * because of ON DELETE CASCADE, ALL their data (a teacher's classrooms,
 * quizzes, etc. too).
 */
const deleteUser = asyncHandler(async (req, res) => {
  const target = await loadTarget(req);
  const permanent = req.query.permanent === 'true';
  if (permanent) {
    await audit(req, 'delete_user', target, { permanent: true });
    await query('DELETE FROM users WHERE id = $1', [target.id]);
  } else {
    await query('UPDATE users SET is_active = false WHERE id = $1', [target.id]);
    await audit(req, 'delete_user', target, { permanent: false });
  }
  res.json({ success: true, message: permanent ? 'User permanently deleted' : 'User deactivated' });
});

/** GET /api/dev/audit-logs */
const getAuditLogs = asyncHandler(async (req, res) => {
  // Default view: developer + dean actions. Teacher academic actions are high volume, so they are
  // shown only when requested with ?role=teacher.
  const role = ['developer', 'admin', 'teacher'].includes(req.query.role) ? req.query.role : null;
  const r = role
    ? await query('SELECT * FROM developer_audit_logs WHERE actor_role = $1 ORDER BY created_at DESC LIMIT 100', [role])
    : await query("SELECT * FROM developer_audit_logs WHERE actor_role <> 'teacher' ORDER BY created_at DESC LIMIT 100");
  res.json({ success: true, data: r.rows });
});

module.exports = { listUsers, resetPassword, setStatus, setRole, deleteUser, getAuditLogs };
