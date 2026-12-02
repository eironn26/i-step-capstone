import React, { useEffect, useState } from 'react';
import { gamificationAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';

const LeaderboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'all' | 'weekly' | 'monthly'>('all');
  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  useEffect(() => {
    setLoading(true);
    gamificationAPI.getLeaderboard(period)
      .then(res => {
        let entries: any[] = res.data.data;
        entries = entries.filter((e: any) => e.role === 'student');
        entries = entries.map((e: any, i: number) => ({ ...e, rank: i + 1 }));
        setData(entries);
      })
      .finally(() => setLoading(false));
  }, [period]);

  const getRankBg = (rank: number) => {
    if (rank === 1) return 'bg-plmun-gold text-white';
    if (rank === 2) return 'bg-gray-300 text-gray-700';
    if (rank === 3) return 'bg-orange-400 text-white';
    return 'bg-plmun-green/10 text-plmun-green/60';
  };

  const getRankEmoji = (rank: number) => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return rank;
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-3xl mx-auto">
      {/* Header */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-plmun-green">🏆 Leaderboard</h1>
        <p className="text-plmun-green/50 text-base mt-2">
          {isTeacher ? 'Your students\' rankings' : 'Top learners on I-STEP'}
        </p>
      </div>

      {/* Period selector */}
      <div className="flex gap-1 bg-plmun-green/10 p-1 rounded-xl w-fit mx-auto">
        {(['all', 'weekly', 'monthly'] as const).map(p => (
          <button key={p} onClick={() => setPeriod(p)}
            className={`px-6 py-2.5 rounded-lg text-sm font-medium capitalize transition-all ${
              period === p
                ? 'bg-plmun-green text-white shadow-sm'
                : 'text-plmun-green/60 hover:text-plmun-green'
            }`}>
            {p === 'all' ? 'All Time' : p === 'weekly' ? 'This Week' : 'This Month'}
          </button>
        ))}
      </div>

      {/* Podium */}
      {!loading && !isTeacher && data.length >= 3 && (
        <div className="flex items-end justify-center gap-6 py-6">
          {/* 2nd */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-plmun-green/10 border-2 border-plmun-green/20 flex items-center justify-center text-xl font-bold text-plmun-green">
              {data[1]?.first_name?.[0]}{data[1]?.last_name?.[0]}
            </div>
            <p className="text-sm font-semibold text-plmun-green/70 text-center max-w-20 truncate">{data[1]?.first_name}</p>
            <div className="bg-gray-300 w-20 h-20 rounded-t-xl flex items-end justify-center pb-2">
              <span className="text-3xl">🥈</span>
            </div>
          </div>
          {/* 1st */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-20 h-20 rounded-full bg-plmun-gold/20 border-4 border-plmun-gold flex items-center justify-center text-2xl font-bold text-plmun-green">
              {data[0]?.first_name?.[0]}{data[0]?.last_name?.[0]}
            </div>
            <p className="text-sm font-semibold text-plmun-green text-center max-w-20 truncate">{data[0]?.first_name}</p>
            <div className="bg-plmun-gold w-20 h-32 rounded-t-xl flex items-end justify-center pb-2">
              <span className="text-3xl">🥇</span>
            </div>
          </div>
          {/* 3rd */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-16 h-16 rounded-full bg-orange-100 border-2 border-orange-300 flex items-center justify-center text-xl font-bold text-orange-700">
              {data[2]?.first_name?.[0]}{data[2]?.last_name?.[0]}
            </div>
            <p className="text-sm font-semibold text-plmun-green/70 text-center max-w-20 truncate">{data[2]?.first_name}</p>
            <div className="bg-orange-300 w-20 h-16 rounded-t-xl flex items-end justify-center pb-2">
              <span className="text-3xl">🥉</span>
            </div>
          </div>
        </div>
      )}

      {/* Full list */}
      <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-4">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="animate-pulse flex gap-4 items-center">
                <div className="w-10 h-10 bg-plmun-green/10 rounded-full" />
                <div className="flex-1 h-5 bg-plmun-green/10 rounded" />
                <div className="w-20 h-5 bg-plmun-green/10 rounded" />
              </div>
            ))}
          </div>
        ) : data.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-4xl mb-3">🎓</p>
            <p className="text-base font-semibold text-plmun-green">No students yet</p>
            <p className="text-sm text-plmun-green/40 mt-1">
              {isTeacher ? 'Add students to your classroom to see their rankings.' : 'Be the first to earn XP!'}
            </p>
          </div>
        ) : data.map((entry: any) => {
          const isMe = entry.id === user?.id;
          return (
            <div key={entry.id}
              className={`flex items-center gap-4 px-6 py-4 border-b border-plmun-green/5 last:border-0 transition-colors ${
                isMe ? 'bg-plmun-gold/10 border-plmun-gold/20' : 'hover:bg-plmun-green-pale'
              }`}>
              <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold flex-shrink-0 text-sm ${getRankBg(entry.rank)}`}>
                {getRankEmoji(entry.rank)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className={`text-sm font-semibold truncate ${isMe ? 'text-plmun-gold' : 'text-plmun-green'}`}>
                    {entry.first_name} {entry.last_name}
                  </p>
                  {isMe && <span className="text-xs text-plmun-gold/70">(you)</span>}
                </div>
                <div className="flex items-center gap-2 text-xs text-plmun-green/40 mt-0.5">
                  <span>Lv.{entry.current_level}</span>
                  {entry.current_streak > 0 && <><span>•</span><span>🔥 {entry.current_streak}</span></>}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <p className="font-bold text-lg text-plmun-green">{entry.xp?.toLocaleString()}</p>
                <p className="text-xs text-plmun-green/40">XP</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LeaderboardPage;
