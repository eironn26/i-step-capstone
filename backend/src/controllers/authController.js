const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');
const { query } = require('../config/database');
const { generateTokenPair, verifyRefreshToken } = require('../config/jwt');
const { asyncHandler, createError } = require('../middleware/errorHandler');

/**
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { email, password, firstName, lastName, username, role } = req.body;

  const existing = await query('SELECT id FROM users WHERE email = $1 OR username = $2', [email, username]);
  if (existing.rows.length) {
    const field = existing.rows[0].email === email ? 'email' : 'username';
    throw createError(`This ${field} is already registered`, 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const verificationToken = uuidv4().replace(/-/g, '');
  const allowedRole = ['student', 'teacher'].includes(role) ? role : 'student';

  const result = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name, username, role, email_verification_token)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, email, first_name, last_name, username, role`,
    [email, passwordHash, firstName, lastName, username, allowedRole, verificationToken]
  );

  const user = result.rows[0];

  await query('INSERT INTO user_gamification (user_id) VALUES ($1)', [user.id]);

  const { accessToken, refreshToken } = generateTokenPair(user);

  res.status(201).json({
    success: true,
    message: 'Account created successfully',
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
        role: user.role
      },
      accessToken,
      refreshToken
    }
  });
});

/**
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const result = await query(
    'SELECT id, email, password_hash, first_name, last_name, username, role, avatar_url, is_active, is_email_verified, must_change_password FROM users WHERE email = $1',
    [email]
  );

  if (!result.rows.length) throw createError('Invalid email or password', 401);

  const user = result.rows[0];
  if (!user.is_active) throw createError('Account has been deactivated', 403);

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) throw createError('Invalid email or password', 401);

  await query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
  await updateStreak(user.id);

  const { accessToken, refreshToken } = generateTokenPair(user);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        username: user.username,
        role: user.role,
        avatarUrl: user.avatar_url,
        isEmailVerified: user.is_email_verified,
        mustChangePassword: user.must_change_password
      },
      accessToken,
      refreshToken
    }
  });
});

/**
 * POST /api/auth/refresh
 */
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken: token } = req.body;
  if (!token) throw createError('Refresh token required', 400);

  const decoded = verifyRefreshToken(token);
  const result = await query(
    'SELECT id, email, role, username, first_name, last_name, avatar_url FROM users WHERE id = $1 AND is_active = true',
    [decoded.id]
  );

  if (!result.rows.length) throw createError('User not found', 401);
  const user = result.rows[0];

  const { accessToken, refreshToken: newRefreshToken } = generateTokenPair(user);

  res.json({
    success: true,
    data: { accessToken, refreshToken: newRefreshToken }
  });
});

/**
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT u.id, u.email, u.first_name, u.last_name, u.username, u.role, u.avatar_url, 
            u.bio, u.is_email_verified, u.must_change_password, u.created_at,
            g.total_xp, g.current_level, g.current_streak, g.longest_streak
     FROM users u
     LEFT JOIN user_gamification g ON g.user_id = u.id
     WHERE u.id = $1`,
    [req.user.id]
  );

  const user = result.rows[0];
  res.json({
    success: true,
    data: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      username: user.username,
      role: user.role,
      avatarUrl: user.avatar_url,
      bio: user.bio,
      isEmailVerified: user.is_email_verified,
      mustChangePassword: user.must_change_password,
      createdAt: user.created_at,
      gamification: {
        totalXp: user.total_xp || 0,
        currentLevel: user.current_level || 1,
        currentStreak: user.current_streak || 0,
        longestStreak: user.longest_streak || 0
      }
    }
  });
});

/**
 * POST /api/auth/forgot-password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const result = await query('SELECT id, first_name FROM users WHERE email = $1', [email]);

  if (!result.rows.length) {
    return res.json({ success: true, message: 'If that email exists, a reset link was sent' });
  }

  const token = uuidv4().replace(/-/g, '');
  const expires = new Date(Date.now() + 3600000); // 1 hour

  await query(
    'UPDATE users SET password_reset_token = $1, password_reset_expires = $2 WHERE id = $3',
    [token, expires, result.rows[0].id]
  );

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

    await transporter.sendMail({
      from: `"I-STEP Support" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'I-STEP Password Reset Request',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 32px; background: #f9f9f9; border-radius: 12px;">
          <h2 style="color: #1a3a1a;">Password Reset Request</h2>
          <p>Hi <strong>${result.rows[0].first_name}</strong>,</p>
          <p>We received a request to reset your I-STEP password. Click the button below to reset it. This link expires in <strong>1 hour</strong>.</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetLink}" style="background-color: #1a3a1a; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold; font-size: 16px;">
              Reset Password
            </a>
          </div>
          <p style="color: #888; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 24px 0;" />
          <p style="color: #aaa; font-size: 12px; text-align: center;">I-STEP &mdash; Pamantasan ng Lungsod ng Muntinlupa</p>
        </div>
      `,
    });
  } catch (emailError) {
    console.error('Email sending failed:', emailError);
  }

  res.json({ success: true, message: 'If that email exists, a reset link was sent' });
});

/**
 * POST /api/auth/reset-password
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;

  const result = await query(
    'SELECT id FROM users WHERE password_reset_token = $1 AND password_reset_expires > NOW()',
    [token]
  );

  if (!result.rows.length) throw createError('Invalid or expired reset token', 400);

  const passwordHash = await bcrypt.hash(password, 12);
  await query(
    'UPDATE users SET password_hash = $1, password_reset_token = NULL, password_reset_expires = NULL WHERE id = $2',
    [passwordHash, result.rows[0].id]
  );

  res.json({ success: true, message: 'Password reset successful' });
});

/**
 * PUT /api/auth/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { firstName, lastName, bio, username } = req.body;

  if (username) {
    const check = await query('SELECT id FROM users WHERE username = $1 AND id != $2', [username, req.user.id]);
    if (check.rows.length) throw createError('Username already taken', 409);
  }

  const result = await query(
    `UPDATE users SET 
      first_name = COALESCE($1, first_name),
      last_name = COALESCE($2, last_name),
      bio = COALESCE($3, bio),
      username = COALESCE($4, username),
      updated_at = NOW()
     WHERE id = $5 
     RETURNING id, email, first_name, last_name, username, bio, avatar_url`,
    [firstName, lastName, bio, username, req.user.id]
  );

  res.json({ success: true, data: result.rows[0] });
});

/**
 * POST /api/auth/change-password   (authenticated)
 * Body: { currentPassword, newPassword }
 * Also clears the must_change_password flag set after an admin/developer reset.
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw createError('Current and new password are required', 400);
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw createError('New password must be at least 8 characters', 400);
  }
  if (newPassword === currentPassword) {
    throw createError('New password must be different from your current password', 400);
  }

  const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!result.rows.length) throw createError('User not found', 404);

  const isMatch = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
  if (!isMatch) throw createError('Current password is incorrect', 400);

  const newHash = await bcrypt.hash(newPassword, 12);
  await query(
    `UPDATE users SET
       password_hash = $1,
       must_change_password = FALSE,
       password_reset_token = NULL,
       password_reset_expires = NULL,
       updated_at = NOW()
     WHERE id = $2`,
    [newHash, req.user.id]
  );

  res.json({ success: true, message: 'Password changed successfully' });
});

// Helper: update daily streak
const updateStreak = async (userId) => {
  try {
    const result = await query('SELECT last_activity_date, current_streak FROM user_gamification WHERE user_id = $1', [userId]);
    if (!result.rows.length) return;

    const { last_activity_date, current_streak } = result.rows[0];
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    let newStreak = current_streak;
    if (!last_activity_date || last_activity_date.toISOString().split('T')[0] === yesterday) {
      newStreak = current_streak + 1;
    } else if (last_activity_date.toISOString().split('T')[0] !== today) {
      newStreak = 1;
    }

    await query(
      `UPDATE user_gamification SET 
        current_streak = $1, 
        longest_streak = GREATEST(longest_streak, $1),
        last_activity_date = $2 
       WHERE user_id = $3`,
      [newStreak, today, userId]
    );
  } catch {}
};

module.exports = { register, login, refreshToken, getMe, forgotPassword, resetPassword, updateProfile, changePassword };