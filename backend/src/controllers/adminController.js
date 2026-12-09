const { query } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');

const LISTABLE_ROLES = ['student', 'teacher', 'admin'];   // developers are never listed for a Dean
const STATUSES = ['active', 'inactive'];

/**
 * GET /api/admin/users  (Dean: read-only directory)
 * Query: page, limit (max 100), search, role (student|teacher|admin), status (active|inactive)
 */
const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const offset = (page - 1) * limit;
  const { role, search, status } = req.query;

  if (role && !LISTABLE_ROLES.includes(role)) throw createError('Invalid role filter', 400);
  if (status && !STATUSES.includes(status)) throw createError('Invalid status filter', 400);

  // Developer accounts are hidden from Deans
  let where = "WHERE role::text <> 'developer'";
  const params = [];

  if (role) { params.push(role); where += ` AND role::text = $${params.length}`; }
  if (status) { where += ` AND is_active = ${status === 'active' ? 'true' : 'false'}`; }
  if (search && String(search).trim()) {
    params.push(`%${String(search).trim()}%`);
    const i = params.length;
    where += ` AND (email ILIKE $${i} OR username ILIKE $${i} OR first_name ILIKE $${i} OR last_name ILIKE $${i}
                    OR (first_name || ' ' || last_name) ILIKE $${i})`;
  }

  const result = await query(
    `SELECT id, email, first_name, last_name, username, role, is_active, created_at, last_login
     FROM users ${where}
     ORDER BY created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );
  const count = await query(`SELECT COUNT(*)::int AS n FROM users ${where}`, params);

  res.json({ success: true, data: result.rows, total: count.rows[0].n, page, limit });
});

module.exports = { listUsers };
