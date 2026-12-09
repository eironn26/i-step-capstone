import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { classroomAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import StreamTab from '../../components/classroom/StreamTab';
import MaterialsTab from '../../components/classroom/MaterialsTab';
import ActivitiesTab from '../../components/classroom/ActivitiesTab';
import RecordsTab from '../../components/classroom/RecordsTab';
import QuizzesTab from '../../components/classroom/QuizzesTab';

type Tab = 'stream' | 'members' | 'materials' | 'activities' | 'quizzes' | 'records';

const ClassroomDetailPage: React.FC = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const { user } = useAuthStore();
  const [classroom, setClassroom] = useState<any>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('stream');

  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';
  // Dean (admin) views any teacher's classroom in read-only mode
  const readOnly = user?.role === 'admin';

  useEffect(() => {
    setLoading(true);
    Promise.all([
      classroomAPI.get(classroomId!),
      classroomAPI.getAnnouncements(classroomId!),
    ]).then(([cRes, aRes]) => {
      setClassroom(cRes.data.data);
      setMembers(cRes.data.data.members || []);
      setAnnouncements(aRes.data.data);
    }).catch(() => toast.error('Failed to load classroom'))
    .finally(() => setLoading(false));
  }, [classroomId]);

  if (loading) return (
    <div className="animate-pulse space-y-4">
      <div className="h-32 bg-white dark:bg-gray-900 rounded-2xl shadow-card" />
      <div className="h-64 bg-white dark:bg-gray-900 rounded-2xl shadow-card" />
    </div>
  );

  if (!classroom) return (
    <div className="text-center py-20">
      <p className="text-gray-500">Classroom not found.</p>
    </div>
  );

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'stream', label: 'Stream', icon: '📢' },
    { key: 'members', label: `Members (${members.length})`, icon: '👥' },
    { key: 'materials', label: 'Materials', icon: '📁' },
    { key: 'activities', label: 'Activities', icon: '📝' },
    { key: 'quizzes', label: 'Quizzes & Exams', icon: '🎯' },
    { key: 'records', label: isTeacher ? 'Attendance & Participation' : 'My Records', icon: '📋' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div
        className="rounded-2xl p-6 text-white relative overflow-hidden"
        style={{ backgroundColor: classroom.color_theme || '#4F46E5' }}
      >
        <div className="absolute inset-0 opacity-10">
          <svg width="100%" height="100%"><pattern id="dots" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="1.5" fill="white"/></pattern><rect width="100%" height="100%" fill="url(#dots)"/></svg>
        </div>
        <div className="relative">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="font-display text-2xl font-bold mb-1">{classroom.name}</h1>
              {classroom.subject && <p className="text-white/80 text-sm">{classroom.subject} {classroom.grade_level && `• ${classroom.grade_level}`}</p>}
              {classroom.description && <p className="text-white/70 text-sm mt-1">{classroom.description}</p>}
              <p className="text-white/70 text-sm mt-2">
                👤 {classroom.teacher_first_name} {classroom.teacher_last_name} · 👥 {classroom.student_count} students
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
            <Link to={`/grades?classroomId=${classroom.id}`} className="bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl px-3 py-1.5 text-xs font-semibold">🧮 Grades</Link>
            {isTeacher && !readOnly && (
              <div className="bg-white/20 backdrop-blur-sm rounded-xl px-3 py-2 text-center">
                <p className="text-xs text-white/70 mb-0.5">Invite Code</p>
                <p className="font-mono font-bold text-lg tracking-widest">{classroom.invite_code}</p>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>

      {readOnly && (
        <div className="rounded-xl border border-plmun-gold/30 bg-plmun-gold/10 px-4 py-2 text-sm text-plmun-green">
          👁️ Read-only view. As Dean you can monitor this class, but only the teacher can post, grade or change records.
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-full overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              tab === t.key
                ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {tab === 'stream' && (
        <StreamTab classroom={classroom} announcements={announcements} setAnnouncements={setAnnouncements} isTeacher={isTeacher} readOnly={readOnly} />
      )}

      {/* Members Tab */}
      {tab === 'members' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
          <h3 className="font-display font-bold text-gray-900 dark:text-white mb-4">Class Members ({members.length})</h3>
          <div className="space-y-2">
            {members.map((m: any) => (
              <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                <div className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-700 dark:text-primary-400 font-bold text-sm">
                  {m.first_name[0]}{m.last_name[0]}
                </div>
                <div className="flex-1">
                  {isTeacher && m.id !== user?.id ? (
                    <Link to={`/students/${m.id}?classroomId=${classroom.id}`} className="text-sm font-semibold text-plmun-green hover:text-plmun-gold-dark hover:underline">{m.first_name} {m.last_name}</Link>
                  ) : (
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{m.first_name} {m.last_name}</p>
                  )}
                  <p className="text-xs text-gray-400">@{m.username} · Joined {format(new Date(m.joined_at), 'MMM d, yyyy')}</p>
                </div>
                {isTeacher && m.id !== user?.id && (
                  <Link to={`/students/${m.id}?classroomId=${classroom.id}`} className="text-xs font-semibold text-plmun-gold-dark hover:underline">View progress →</Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'materials' && <MaterialsTab classroomId={classroom.id} isTeacher={isTeacher} readOnly={readOnly} />}
      {tab === 'activities' && <ActivitiesTab classroomId={classroom.id} isTeacher={isTeacher} readOnly={readOnly} />}
      {tab === 'quizzes' && <QuizzesTab classroomId={classroom.id} isTeacher={isTeacher} readOnly={readOnly} />}
      {tab === 'records' && <RecordsTab classroomId={classroom.id} isTeacher={isTeacher} members={members} readOnly={readOnly} />}
    </div>
  );
};

export default ClassroomDetailPage;
