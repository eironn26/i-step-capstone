const { query } = require('../config/database');
const { asyncHandler } = require('../middleware/errorHandler');

const XP_LEVELS = [
  0, 100, 250, 500, 900, 1400, 2000, 2700, 3500, 4500,
  5700, 7000, 8500, 10200, 12100, 14200, 16500, 19000, 21800, 25000
];

const calculateLevel = (totalXp) => {
  for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
    if (totalXp >= XP_LEVELS[i]) return i + 1;
  }
  return 1;
};

const getXpToNextLevel = (currentLevel, totalXp) => {
  if (currentLevel >= XP_LEVELS.length) return 0;
  return XP_LEVELS[currentLevel] - totalXp;
};

/**
 * Award XP to a user
 * - logs the transaction
 * - creates the user_gamification row if it doesn't exist yet
 * - updates total / weekly / monthly XP and the level
 */
const awardXp = async (userId, amount, reason, sourceType = null, sourceId = null) => {
  try {
    if (!amount || amount <= 0) return;

    // Log transaction
    await query(
      'INSERT INTO xp_transactions (user_id, amount, reason, source_type, source_id) VALUES ($1, $2, $3, $4, $5)',
      [userId, amount, reason, sourceType, sourceId]
    );

    // Upsert user gamification (works even if the row doesn't exist yet)
    const result = await query(
      `INSERT INTO user_gamification
         (user_id, total_xp, weekly_xp, monthly_xp, current_level, last_activity_date)
       VALUES ($2, $1, $1, $1, 1, CURRENT_DATE)
       ON CONFLICT (user_id) DO UPDATE SET
         total_xp = COALESCE(user_gamification.total_xp, 0) + $1,
         weekly_xp = COALESCE(user_gamification.weekly_xp, 0) + $1,
         monthly_xp = COALESCE(user_gamification.monthly_xp, 0) + $1,
         last_activity_date = CURRENT_DATE,
         updated_at = NOW()
       RETURNING total_xp`,
      [amount, userId]
    );

    if (result.rows.length) {
      const newLevel = calculateLevel(result.rows[0].total_xp);
      await query('UPDATE user_gamification SET current_level = $1 WHERE user_id = $2', [newLevel, userId]);
    }

    // Check for new badges
    await checkAndAwardBadges(userId);
  } catch (err) {
    console.error('XP award error:', err);
  }
};

/**
 * Check and auto-award badges
 */
const checkAndAwardBadges = async (userId) => {
  try {
    const badges = await query('SELECT * FROM badges WHERE is_active = true', []);
    const userBadges = await query('SELECT badge_id FROM user_badges WHERE user_id = $1', [userId]);
    const earnedIds = new Set(userBadges.rows.map(b => b.badge_id));

    for (const badge of badges.rows) {
      if (earnedIds.has(badge.id)) continue;

      let earned = false;

      switch (badge.requirement_type) {
        case 'level_reached': {
          const g = await query('SELECT current_level FROM user_gamification WHERE user_id = $1', [userId]);
          earned = g.rows[0]?.current_level >= badge.requirement_value;
          break;
        }
        case 'streak_days': {
          const g = await query('SELECT current_streak FROM user_gamification WHERE user_id = $1', [userId]);
          earned = g.rows[0]?.current_streak >= badge.requirement_value;
          break;
        }
        case 'quizzes_completed': {
          const count = await query(
            'SELECT COUNT(DISTINCT session_id) as cnt FROM quiz_participants WHERE user_id = $1',
            [userId]
          );
          earned = parseInt(count.rows[0].cnt) >= badge.requirement_value;
          break;
        }
        case 'assignments_completed': {
          const count = await query(
            "SELECT COUNT(*) as cnt FROM submissions WHERE student_id = $1 AND status = 'graded'",
            [userId]
          );
          earned = parseInt(count.rows[0].cnt) >= badge.requirement_value;
          break;
        }
        case 'videos_watched': {
          const count = await query(
            'SELECT COUNT(*) as cnt FROM video_progress WHERE user_id = $1 AND completed = true',
            [userId]
          );
          earned = parseInt(count.rows[0].cnt) >= badge.requirement_value;
          break;
        }
      }

      if (earned) {
        await query('INSERT INTO user_badges (user_id, badge_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, badge.id]);
        if (badge.xp_reward > 0) {
          await query(
            'INSERT INTO xp_transactions (user_id, amount, reason, source_type) VALUES ($1, $2, $3, $4)',
            [userId, badge.xp_reward, `Badge earned: ${badge.name}`, 'badge']
          );
          const upd = await query(
            `UPDATE user_gamification
             SET total_xp = total_xp + $1, weekly_xp = weekly_xp + $1, monthly_xp = monthly_xp + $1
             WHERE user_id = $2 RETURNING total_xp`,
            [badge.xp_reward, userId]
          );
          if (upd.rows.length) {
            await query(
              'UPDATE user_gamification SET current_level = $1 WHERE user_id = $2',
              [calculateLevel(upd.rows[0].total_xp), userId]
            );
          }
        }
        // Create notification
        await query(
          'INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1, $2, $3, $4, $5)',
          [userId, 'badge', '🏆 New Badge Earned!', `You earned the "${badge.name}" badge!`, JSON.stringify({ badgeId: badge.id })]
        );
      }
    }
  } catch (err) {
    console.error('Badge check error:', err);
  }
};

/**
 * GET /api/gamification/me
 */
const getMyGamification = asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT g.*, 
      (SELECT COALESCE(SUM(amount), 0) FROM xp_transactions WHERE user_id = $1 AND created_at > NOW() - INTERVAL '7 days') as weekly_earned
     FROM user_gamification g WHERE g.user_id = $1`,
    [req.user.id]
  );

  const badges = await query(
    `SELECT b.*, ub.earned_at FROM badges b JOIN user_badges ub ON ub.badge_id = b.id WHERE ub.user_id = $1 ORDER BY ub.earned_at DESC`,
    [req.user.id]
  );

  const recentXp = await query(
    'SELECT * FROM xp_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10',
    [req.user.id]
  );

  const g = result.rows[0] || {};
  const totalXp = g.total_xp || 0;
  const level = calculateLevel(totalXp);
  const xpToNext = getXpToNextLevel(level, totalXp);
  const currentLevelXp = XP_LEVELS[level - 1] || 0;
  const nextLevelXp = XP_LEVELS[level] || totalXp;
  const progress = nextLevelXp > currentLevelXp
    ? Math.round(((totalXp - currentLevelXp) / (nextLevelXp - currentLevelXp)) * 100)
    : 100;

  res.json({
    success: true,
    data: {
      totalXp,
      currentLevel: level,
      currentStreak: g.current_streak || 0,
      longestStreak: g.longest_streak || 0,
      xpToNextLevel: xpToNext,
      levelProgress: progress,
      weeklyXp: g.weekly_earned || 0,
      badges: badges.rows,
      recentActivity: recentXp.rows
    }
  });
});

/**
 * GET /api/gamification/leaderboard
 */
const getGlobalLeaderboard = asyncHandler(async (req, res) => {
  const { period = 'all', limit = 20 } = req.query;

  let xpField = 'g.total_xp';
  if (period === 'weekly') xpField = 'g.weekly_xp';
  if (period === 'monthly') xpField = 'g.monthly_xp';

  const result = await query(
    `SELECT u.id, u.first_name, u.last_name, u.username, u.avatar_url, u.role,
      ${xpField} as xp, g.current_level, g.current_streak,
      RANK() OVER (ORDER BY ${xpField} DESC) as rank
     FROM users u
     JOIN user_gamification g ON g.user_id = u.id
     WHERE u.is_active = true AND u.role != 'admin'
     ORDER BY ${xpField} DESC LIMIT $1`,
    [limit]
  );

  res.json({ success: true, data: result.rows });
});

/**
 * GET /api/gamification/badges
 */
const getAllBadges = asyncHandler(async (req, res) => {
  const result = await query('SELECT * FROM badges WHERE is_active = true ORDER BY badge_type, xp_reward');
  const userBadges = await query('SELECT badge_id FROM user_badges WHERE user_id = $1', [req.user.id]);
  const earnedIds = new Set(userBadges.rows.map(b => b.badge_id));

  const badges = result.rows.map(b => ({ ...b, earned: earnedIds.has(b.id) }));
  res.json({ success: true, data: badges });
});

module.exports = { awardXp, getMyGamification, getGlobalLeaderboard, getAllBadges };