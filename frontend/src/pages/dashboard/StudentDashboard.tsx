import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import StatCard from '../../components/shared/StatCard';
import XPBar from '../../components/gamification/XPBar';
import LearningRecommendations from '../../components/recommendations/LearningRecommendations';
import { format, isToday, isTomorrow, differenceInDays } from 'date-fns';

interface DashboardData {
  classrooms: any[];
  upcomingAssignments: any[];
  gamification: any;
  recentQuizResults: any[];
  notifications: any[];
  stats: any;
}

const StudentDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardAPI.student()
      .then(res => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const getDueDateLabel = (due: string) => {
    const d = new Date(due);
    if (isToday(d)) return { text: 'Due today', color: 'text-red-500' };
    if (isTomorrow(d)) return { text: 'Due tomorrow', color: 'text-orange-500' };
    const days = differenceInDays(d, new Date());
    return { text: `Due in ${days}d`, color: days <= 3 ? 'text-orange-500' : 'text-plmun-green/40' };
  };

  const getSubjectColor = (color: string) => color || '#0d2a14';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Greeting */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-plmun-green">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, {user?.firstName}! 👋
          </h1>
          <p className="text-plmun-green/50 text-sm mt-0.5">
            {format(new Date(), 'EEEE, MMMM d, yyyy')}
          </p>
        </div>
        <Link
          to="/quizzes/join"
          className="hidden sm:flex items-center gap-2 bg-plmun-green hover:bg-plmun-green-light text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Join Quiz
        </Link>
      </div>

      {/* XP Bar */}
      {data?.gamification && (
        <XPBar
          totalXp={data.gamification.total_xp || 0}
          currentLevel={data.gamification.current_level || 1}
          levelProgress={65}
          xpToNextLevel={data.gamification.xp_to_next || 500}
          currentStreak={data.gamification.current_streak || 0}
        />
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Classrooms', value: data?.stats?.classrooms_enrolled || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
            accent: 'from-plmun-green to-plmun-green-light',
          },
          {
            label: 'Assignments Done', value: data?.stats?.assignments_graded || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
            accent: 'from-emerald-700 to-emerald-500',
          },
          {
            label: 'Quizzes Taken', value: data?.stats?.quizzes_taken || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>,
            accent: 'from-plmun-gold to-plmun-gold-dark',
          },
          {
            label: 'Videos Watched', value: data?.stats?.videos_watched || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
            accent: 'from-plmun-green-light to-plmun-green',
          },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 flex items-center gap-4">
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${stat.accent} flex items-center justify-center text-white flex-shrink-0`}>
              {stat.icon}
            </div>
            <div>
              {loading
                ? <div className="animate-pulse h-6 w-12 bg-gray-100 rounded mb-1" />
                : <p className="text-2xl font-bold text-plmun-green">{stat.value}</p>
              }
              <p className="text-xs text-plmun-green/50">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upcoming Assignments */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-plmun-green text-lg">Upcoming Assignments</h2>
            <Link to="/classrooms" className="text-xs text-plmun-gold hover:underline font-medium">View all →</Link>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => (
                <div key={i} className="animate-pulse flex gap-3 items-center">
                  <div className="w-10 h-10 bg-gray-100 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gray-100 rounded w-3/4" />
                    <div className="h-2 bg-gray-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : data?.upcomingAssignments?.length ? (
            <div className="space-y-2">
              {data.upcomingAssignments.map((a: any) => {
                const due = getDueDateLabel(a.due_date);
                return (
                  <div key={a.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-plmun-green/5 transition-colors group">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                      style={{ backgroundColor: getSubjectColor(a.color_theme) }}
                    >
                      {a.activity_type === 'quiz' ? '🎯' : a.activity_type === 'video' ? '🎬' : '📝'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-plmun-green truncate">{a.title}</p>
                      <p className="text-xs text-plmun-green/40">{a.classroom_name}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-xs font-semibold ${due.color}`}>{due.text}</p>
                      <p className="text-xs text-plmun-green/40">{a.total_points} pts</p>
                    </div>
                    {a.submission_status === 'submitted' || a.submission_status === 'graded' ? (
                      <span className="w-5 h-5 text-emerald-500 flex-shrink-0">✓</span>
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-plmun-green/20 flex-shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-4xl mb-2">🎉</p>
              <p className="text-plmun-green/50 text-sm">No upcoming assignments! You're all caught up.</p>
            </div>
          )}
        </div>

        {/* Recent Quiz Results */}
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <h2 className="font-bold text-plmun-green text-lg mb-4">Recent Quizzes</h2>
          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="animate-pulse h-14 bg-gray-50 rounded-xl" />)}
            </div>
          ) : data?.recentQuizResults?.length ? (
            <div className="space-y-2">
              {data.recentQuizResults.map((q: any, i: number) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-plmun-green/5">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold ${
                    q.percent >= 80 ? 'bg-emerald-500' : q.percent >= 60 ? 'bg-plmun-gold' : 'bg-red-500'
                  }`}>
                    {q.percent || 0}%
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-plmun-green truncate">{q.title}</p>
                    <p className="text-xs text-plmun-green/40">Rank #{q.rank}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-4xl mb-2">🎯</p>
              <p className="text-plmun-green/50 text-sm">No quizzes yet.</p>
              <Link to="/quizzes/join" className="text-plmun-gold text-xs font-medium hover:underline mt-1 block">Join one now →</Link>
            </div>
          )}
        </div>
      </div>

      {/* My Classrooms */}
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-plmun-green text-lg">My Classrooms</h2>
          <Link to="/classrooms" className="text-xs text-plmun-gold hover:underline font-medium">View all →</Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1,2,3].map(i => <div key={i} className="animate-pulse h-20 bg-gray-50 rounded-xl" />)}
          </div>
        ) : data?.classrooms?.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.classrooms.map((c: any) => (
              <Link
                key={c.id}
                to={`/classrooms/${c.id}`}
                className="p-4 rounded-xl border border-plmun-green/10 hover:border-plmun-gold/40 hover:shadow-md transition-all group"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex-shrink-0"
                    style={{ backgroundColor: c.color_theme || '#0d2a14' }}
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-plmun-green truncate group-hover:text-plmun-gold transition-colors">{c.name}</p>
                    <p className="text-xs text-plmun-green/40">{c.teacher_first_name} {c.teacher_last_name}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-4xl mb-2">📚</p>
            <p className="text-plmun-green/50 text-sm mb-3">You haven't joined any classrooms yet.</p>
            <Link to="/classrooms" className="bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-plmun-green-light transition-colors">
              Browse Classrooms
            </Link>
          </div>
        )}
      </div>

      {/* Personalised learning recommendations (from the student's real results) */}
      <LearningRecommendations />
    </div>
  );
};

export default StudentDashboard;
