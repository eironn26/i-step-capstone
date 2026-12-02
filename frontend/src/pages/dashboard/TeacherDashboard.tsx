import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import StatCard from '../../components/shared/StatCard';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';
import TeacherStudentsWidget from '../../components/shared/TeacherStudentsWidget';

const TeacherDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    dashboardAPI.teacher()
      .then(res => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-plmun-green">
            Teacher Dashboard 👩‍🏫
          </h1>
          <p className="text-plmun-green/50 text-sm mt-0.5">{format(new Date(), 'EEEE, MMMM d, yyyy')}</p>
        </div>
        <Link
          to="/classrooms"
          className="hidden sm:flex items-center gap-2 bg-plmun-green hover:bg-plmun-green-light text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Classroom
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'My Classrooms', value: data?.stats?.total_classrooms || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
            accent: 'from-plmun-green to-plmun-green-light',
          },
          {
            label: 'Total Students', value: data?.stats?.total_students || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
            accent: 'from-emerald-700 to-emerald-500',
          },
          {
            label: 'Assignments', value: data?.stats?.total_assignments || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
            accent: 'from-plmun-gold to-plmun-gold-dark',
          },
          {
            label: 'Quizzes Created', value: data?.stats?.total_quizzes || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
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
        {/* Activity Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <h2 className="font-bold text-plmun-green text-lg mb-4">Submission Activity (7 days)</h2>
          {loading ? (
            <div className="animate-pulse h-48 bg-gray-50 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data?.activityChart || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5f0e8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#0d2a14', opacity: 0.5 }} tickFormatter={(v) => format(new Date(v), 'MMM d')} />
                <YAxis tick={{ fontSize: 11, fill: '#0d2a14', opacity: 0.5 }} />
                <Tooltip
                  contentStyle={{ background: '#0d2a14', border: 'none', borderRadius: 10, color: '#fff' }}
                  formatter={(v) => [v, 'Submissions']}
                />
                <Bar dataKey="submissions" fill="#c9a84c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Pending Grades */}
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-plmun-green text-lg">Needs Grading</h2>
            {data?.pendingGrades?.length > 0 && (
              <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full">
                {data.pendingGrades.length}
              </span>
            )}
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="animate-pulse h-14 bg-gray-50 rounded-xl" />)}
            </div>
          ) : data?.pendingGrades?.length ? (
            <div className="space-y-2">
              {data.pendingGrades.slice(0, 5).map((s: any) => (
                <div key={s.id} className="p-3 rounded-xl bg-plmun-gold/10 border border-plmun-gold/20">
                  <p className="text-sm font-semibold text-plmun-green">{s.first_name} {s.last_name}</p>
                  <p className="text-xs text-plmun-green/50 truncate">{s.assignment_title}</p>
                  <p className="text-xs text-plmun-gold mt-0.5">{s.classroom_name}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-3xl mb-2">✅</p>
              <p className="text-plmun-green/50 text-sm">All caught up! No pending grades.</p>
            </div>
          )}
        </div>
      </div>

      {/* Classrooms Grid */}
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-plmun-green text-lg">My Classrooms</h2>
          <Link to="/classrooms" className="text-xs text-plmun-gold hover:underline font-medium">View all →</Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1,2,3].map(i => <div key={i} className="animate-pulse h-28 bg-gray-50 rounded-xl" />)}
          </div>
        ) : data?.classrooms?.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.classrooms.map((c: any) => (
              <Link key={c.id} to={`/classrooms/${c.id}`}
                className="p-4 rounded-xl border border-plmun-green/10 hover:border-plmun-gold/40 hover:shadow-md transition-all group">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-xl flex-shrink-0" style={{ backgroundColor: c.color_theme }} />
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-plmun-green truncate group-hover:text-plmun-gold transition-colors">{c.name}</p>
                    <p className="text-xs text-plmun-green/40">{c.subject}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-plmun-green/50">
                  <span>👥 {c.student_count} students</span>
                  <span>📝 {c.assignment_count} tasks</span>
                </div>
                <div className="mt-2">
                  <span className="text-xs font-mono bg-plmun-green/5 text-plmun-green/60 px-2 py-0.5 rounded">
                    {c.invite_code}
                  </span>
                </div>
              </Link>
            ))}
            <Link to="/classrooms"
              className="p-4 rounded-xl border-2 border-dashed border-plmun-green/15 hover:border-plmun-gold/40 flex flex-col items-center justify-center gap-2 text-plmun-green/30 hover:text-plmun-gold transition-all">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span className="text-sm font-medium">New Classroom</span>
            </Link>
          </div>
        ) : null}
      </div>

      <TeacherStudentsWidget />
    </div>
  );
};

export default TeacherDashboard;
