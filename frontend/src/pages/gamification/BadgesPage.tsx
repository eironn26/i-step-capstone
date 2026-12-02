import React, { useEffect, useState } from 'react';
import { gamificationAPI } from '../../services/api';
import XPBar from '../../components/gamification/XPBar';

const BADGE_EMOJI: Record<string, string> = {
  'First Steps': '🎯', 'Quiz Master': '🏆', 'On Fire': '🔥', 'Scholar': '📚',
  'Speedster': '⚡', 'Social Butterfly': '🦋', 'Video Buff': '🎬', 'Legend': '👑',
  'Perfect Week': '⭐', 'Early Bird': '🐦', 'Brain Power': '🧠', 'Chatterbox': '💬',
  'Rocket Start': '🚀', 'Team Player': '🤝', 'Consistent': '📅', 'Unstoppable': '💪',
  'Graduate': '🎓', 'XP Hunter': '💎', 'Quiz Veteran': '🎖️', 'Night Owl': '🦉',
  'Overachiever': '🌟', 'Hall of Fame': '🏅',
};

const TYPE_LABEL: Record<string, string> = {
  achievement: 'Achievement', streak: 'Streak', milestone: 'Milestone', special: 'Special',
};

const TYPE_ICON: Record<string, string> = {
  achievement: '⚡', streak: '🔥', milestone: '🎯', special: '✨',
};

const BadgesPage: React.FC = () => {
  const [badges, setBadges] = useState<any[]>([]);
  const [gamification, setGamification] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([gamificationAPI.getAllBadges(), gamificationAPI.getMyStats()])
      .then(([bRes, gRes]) => {
        setBadges(bRes.data.data);
        setGamification(gRes.data.data);
      }).finally(() => setLoading(false));
  }, []);

  const earnedCount = badges.filter(b => b.earned).length;
  const grouped = badges.reduce((acc: any, badge: any) => {
    const key = badge.badge_type;
    if (!acc[key]) acc[key] = [];
    acc[key].push(badge);
    return acc;
  }, {});
  const categoryOrder = ['achievement', 'streak', 'milestone', 'special'];

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold text-plmun-green">My Badges</h1>
        <p className="text-plmun-green/50 text-base mt-1">{earnedCount} / {badges.length} badges earned</p>
      </div>

      {/* XP Bar */}
      {gamification && (
        <XPBar
          totalXp={gamification.totalXp}
          currentLevel={gamification.currentLevel}
          levelProgress={gamification.levelProgress}
          xpToNextLevel={gamification.xpToNextLevel}
          currentStreak={gamification.currentStreak}
        />
      )}

      {/* Progress */}
      {!loading && badges.length > 0 && (
        <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <p className="font-semibold text-plmun-green text-lg">Badge Collection Progress</p>
            <p className="text-base font-bold text-plmun-gold">{earnedCount}/{badges.length}</p>
          </div>
          <div className="h-4 bg-plmun-green/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-plmun-gold to-plmun-gold-dark rounded-full transition-all duration-1000"
              style={{ width: badges.length ? `${(earnedCount / badges.length) * 100}%` : '0%' }}
            />
          </div>
        </div>
      )}

      {/* Badges by category */}
      {loading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-4">
          {[1,2,3,4,5,6,7,8,9].map(i => (
            <div key={i} className="animate-pulse aspect-square bg-plmun-green/5 rounded-2xl" />
          ))}
        </div>
      ) : (
        categoryOrder
          .filter(type => grouped[type]?.length > 0)
          .map(type => (
            <div key={type}>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-xl">{TYPE_ICON[type]}</span>
                <h3 className="font-bold text-plmun-green text-sm uppercase tracking-wider">
                  {TYPE_LABEL[type] || type}
                </h3>
                <span className="ml-1 text-xs font-semibold text-plmun-green/30">
                  {grouped[type].filter((b: any) => b.earned).length}/{grouped[type].length}
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-4">
                {grouped[type].map((badge: any) => (
                  <div key={badge.id}
                    className={`group relative flex flex-col items-center gap-3 p-6 rounded-2xl border-2 transition-all cursor-default ${
                      badge.earned
                        ? 'border-plmun-gold/40 bg-plmun-gold/5 shadow-md'
                        : 'border-plmun-green/10 bg-white opacity-50 grayscale'
                    }`}>
                    <span className="text-5xl">{BADGE_EMOJI[badge.name] || badge.icon_emoji || '🏅'}</span>
                    <p className="text-sm font-semibold text-center text-plmun-green leading-tight">{badge.name}</p>

                    {badge.earned && (
                      <div className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}

                    {badge.xp_reward > 0 && (
                      <span className="text-xs bg-plmun-gold/15 text-plmun-gold px-2 py-0.5 rounded-full font-semibold">
                        +{badge.xp_reward} XP
                      </span>
                    )}

                    <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-plmun-green text-white text-xs rounded-lg px-3 py-2 hidden group-hover:block z-10 shadow-lg text-center max-w-[180px] whitespace-normal">
                      {badge.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
      )}

      {/* Recent XP activity */}
      {gamification?.recentActivity?.length > 0 && (
        <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 p-6">
          <h3 className="font-bold text-plmun-green text-xl mb-4">Recent XP Activity</h3>
          <div className="space-y-2">
            {gamification.recentActivity.map((activity: any) => (
              <div key={activity.id} className="flex items-center justify-between py-3 border-b border-plmun-green/5 last:border-0">
                <p className="text-sm text-plmun-green/70">{activity.reason}</p>
                <span className="text-sm font-bold text-emerald-600">+{activity.amount} XP</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default BadgesPage;
