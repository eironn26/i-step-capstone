import React from 'react';

interface XPBarProps {
  totalXp: number;
  currentLevel: number;
  levelProgress: number;
  xpToNextLevel: number;
  currentStreak: number;
  compact?: boolean;
}

const XPBar: React.FC<XPBarProps> = ({ totalXp, currentLevel, levelProgress, xpToNextLevel, currentStreak, compact }) => {
  if (compact) return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5 bg-plmun-gold/15 border border-plmun-gold/30 px-2.5 py-1 rounded-full">
        <span className="text-xs font-bold text-plmun-gold">Lv.{currentLevel}</span>
      </div>
      <div className="flex-1 max-w-24">
        <div className="h-1.5 bg-plmun-green/20 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-plmun-gold to-plmun-gold-dark rounded-full transition-all duration-700"
            style={{ width: `${levelProgress}%` }}
          />
        </div>
      </div>
      {currentStreak > 0 && (
        <span className="text-xs font-semibold text-orange-500">🔥 {currentStreak}</span>
      )}
    </div>
  );

  return (
    <div className="bg-plmun-green rounded-2xl p-5 text-white relative overflow-hidden">
      {/* subtle pattern */}
      <div className="absolute inset-0 opacity-5">
        <svg width="100%" height="100%"><defs><pattern id="xp-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 H24 M12 0 V24" stroke="#c9a84c" strokeWidth="0.5" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#xp-grid)"/></svg>
      </div>

      <div className="relative flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="text-3xl font-bold text-white">Level {currentLevel}</span>
            <span className="bg-plmun-gold/20 border border-plmun-gold/40 px-2.5 py-0.5 rounded-full text-xs font-semibold text-plmun-gold">
              {totalXp.toLocaleString()} XP
            </span>
          </div>
          <p className="text-white/50 text-sm">{xpToNextLevel.toLocaleString()} XP to Level {currentLevel + 1}</p>
        </div>
        {currentStreak > 0 && (
          <div className="text-center bg-white/10 border border-white/10 rounded-xl px-4 py-2">
            <div className="text-2xl animate-bounce-gentle">🔥</div>
            <p className="text-xs font-bold text-orange-300 mt-0.5">{currentStreak} day streak</p>
          </div>
        )}
      </div>

      <div className="relative h-3 bg-white/10 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-plmun-gold to-plmun-gold-dark rounded-full transition-all duration-1000 relative"
          style={{ width: `${levelProgress}%` }}
        >
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-sm" />
        </div>
      </div>
      <div className="flex justify-between text-xs text-white/40 mt-1.5">
        <span>Level {currentLevel}</span>
        <span>{levelProgress}% complete</span>
        <span>Level {currentLevel + 1}</span>
      </div>
    </div>
  );
};

export default XPBar;
