const { verifyAccessToken } = require('../config/jwt');
const { query } = require('../config/database');

// Endpoints still reachable while must_change_password = true
const PASSWORD_CHANGE_ALLOWED = ['/auth/change-password', '/auth/me'];

/**
 * Authenticate - verifies JWT and attaches user to request
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const token = authHeader.substring(7);
    const decoded = verifyAccessToken(token);

    // Fetch fresh user data
    const result = await query(
      'SELECT id, email, role, username, first_name, last_name, avatar_url, is_active, must_change_password FROM users WHERE id = $1',
      [decoded.id]
    );

    if (!result.rows.length || !result.rows[0].is_active) {
      return res.status(401).json({ success: false, message: 'User not found or deactivated' });
    }

    // Temporary-password accounts may only load their own profile and change the password
    if (result.rows[0].must_change_password) {
      const path = req.originalUrl.split('?')[0].replace(/\/+$/, '');
      if (!PASSWORD_CHANGE_ALLOWED.some((p) => path.endsWith(p))) {
        return res.status(403).json({
          success: false,
          message: 'You must change your temporary password before continuing',
          code: 'PASSWORD_CHANGE_REQUIRED'
        });
      }
    }

    req.user = result.rows[0];
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

/**
 * Authorize - role-based access control
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authenticated' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${roles.join(', ')}`
      });
    }
    next();
  };
};

/**
 * Optional auth - attaches user if token present but doesn't fail
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = verifyAccessToken(token);
      const result = await query(
        'SELECT id, email, role, username, first_name, last_name, avatar_url FROM users WHERE id = $1 AND is_active = true',
        [decoded.id]
      );
      if (result.rows.length) req.user = result.rows[0];
    }
  } catch {}
  next();
};

/**
 * Verify classroom membership
 */
const requireClassroomAccess = async (req, res, next) => {
  try {
    const classroomId = req.params.classroomId || req.body.classroomId;
    const userId = req.user.id;
    const userRole = req.user.role;

    if (userRole === 'admin') return next();

    const result = await query(
      `SELECT cm.id FROM classroom_members cm 
       JOIN classrooms c ON c.id = cm.classroom_id
       WHERE cm.classroom_id = $1 AND (cm.user_id = $2 OR c.teacher_id = $2) AND cm.is_active = true`,
      [classroomId, userId]
    );

    // Also check if user is the teacher
    const teacherCheck = await query(
      'SELECT id FROM classrooms WHERE id = $1 AND teacher_id = $2',
      [classroomId, userId]
    );

    if (!result.rows.length && !teacherCheck.rows.length) {
      return res.status(403).json({ success: false, message: 'Access denied to this classroom' });
    }
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { authenticate, authorize, optionalAuth, requireClassroomAccess };
