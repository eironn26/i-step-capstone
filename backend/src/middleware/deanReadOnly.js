/**
 * Dean (database role "admin") is a READ-ONLY monitoring role for academic data.
 * This guard runs right after authenticate() on every protected route and rejects any
 * state-changing request (POST / PUT / PATCH / DELETE) from a Dean, except for the
 * Dean's own account housekeeping listed below.
 * Even if a future route forgets authorize(), the Dean still cannot write.
 */
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

// Paths (relative to /api) a Dean may still write to
const DEAN_WRITE_ALLOWLIST = [
  /^\/auth\/profile\/?$/,          // edit own profile
  /^\/auth\/change-password\/?$/,  // change own password
  /^\/notifications(\/|$)/,        // mark own notifications as read
  /^\/dean\/terms(\/|$)/            // Dean manages the academic year / semester calendar
];

const deanReadOnly = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') return next();
  if (SAFE_METHODS.includes(req.method)) return next();

  const path = (req.path || '').split('?')[0];
  if (DEAN_WRITE_ALLOWLIST.some((re) => re.test(path))) return next();

  return res.status(403).json({
    success: false,
    message: 'Dean accounts have read-only access. This action is performed by a teacher or a developer.',
    code: 'DEAN_READ_ONLY'
  });
};

module.exports = { deanReadOnly, DEAN_WRITE_ALLOWLIST };
