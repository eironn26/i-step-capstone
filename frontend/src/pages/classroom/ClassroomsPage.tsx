import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { classroomAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';

const ClassroomsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', subject: '', gradeLevel: '', colorTheme: '#4F46E5' });

  const colors = ['#4F46E5','#7C3AED','#2563EB','#0891B2','#059669','#D97706','#DC2626','#DB2777'];

  useEffect(() => {
    loadClassrooms();
  }, []);

  const loadClassrooms = () => {
    setLoading(true);
    classroomAPI.getAll()
      .then(res => setClassrooms(res.data.data))
      .catch(() => toast.error('Failed to load classrooms'))
      .finally(() => setLoading(false));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await classroomAPI.create(form);
      toast.success('Classroom created!');
      setShowCreateModal(false);
      setForm({ name: '', description: '', subject: '', gradeLevel: '', colorTheme: '#4F46E5' });
      loadClassrooms();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to create classroom');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await classroomAPI.join(inviteCode.trim().toUpperCase());
      toast.success(res.data.message);
      setShowJoinModal(false);
      setInviteCode('');
      loadClassrooms();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Invalid invite code');
    } finally {
      setCreating(false);
    }
  };

  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold text-gray-900 dark:text-white">Classrooms</h1>
          <p className="text-gray-500 text-base mt-1">{classrooms.length} classroom{classrooms.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-3">
          {!isTeacher && (
            <button onClick={() => setShowJoinModal(true)}
              className="flex items-center gap-2 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 px-5 py-3 rounded-xl font-semibold text-base border border-gray-200 dark:border-gray-700 transition-all">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
              Join
            </button>
          )}
          {isTeacher && (
            <button onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 bg-primary-600 hover:bg-primary-700 text-white px-5 py-3 rounded-xl font-semibold text-base transition-all shadow-sm">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Classroom
            </button>
          )}
        </div>
      </div>

      {/* Classrooms Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1,2,3,4,5,6].map(i => (
            <div key={i} className="animate-pulse bg-white dark:bg-gray-900 rounded-2xl h-56 shadow-card" />
          ))}
        </div>
      ) : classrooms.length ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {classrooms.map((c: any) => (
            <Link key={c.id} to={`/classrooms/${c.id}`}
              className="bg-white dark:bg-gray-900 rounded-2xl shadow-card hover:shadow-card-hover transition-all group overflow-hidden">
              <div className="p-6 flex flex-col h-full border-l-4 rounded-2xl" style={{ borderLeftColor: c.color_theme || '#4F46E5' }}>
                <div className="flex items-start justify-between mb-4">
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center text-white font-bold text-2xl"
                    style={{ backgroundColor: c.color_theme || '#4F46E5' }}
                  >
                    {c.name[0].toUpperCase()}
                  </div>
                  {isTeacher && (
                    <span className="text-sm font-mono bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-3 py-1.5 rounded-lg">
                      {c.invite_code}
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-lg text-gray-900 dark:text-white group-hover:text-primary-600 transition-colors mb-1">{c.name}</h3>
                {c.subject && <p className="text-sm text-gray-500 mb-3">{c.subject} {c.grade_level && `• ${c.grade_level}`}</p>}
                {!isTeacher && c.teacher_first_name && (
                  <p className="text-sm text-gray-500 mb-2">👤 {c.teacher_first_name} {c.teacher_last_name}</p>
                )}
                <div className="flex items-center gap-4 text-sm text-gray-400 mt-auto pt-4">
                  <span>👥 {c.student_count || 0} students</span>
                  {isTeacher && <span>📝 {c.assignment_count || 0} tasks</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-28">
          <div className="text-7xl mb-5">📚</div>
          <h3 className="text-2xl font-semibold text-gray-700 dark:text-gray-300 mb-3">
            {isTeacher ? 'No classrooms yet' : "You haven't joined any classrooms"}
          </h3>
          <p className="text-gray-400 text-base mb-8">
            {isTeacher ? 'Create your first classroom to get started.' : 'Ask your teacher for an invite code.'}
          </p>
          {isTeacher ? (
            <button onClick={() => setShowCreateModal(true)} className="bg-primary-600 text-white px-8 py-3 rounded-xl font-semibold text-base hover:bg-primary-700 transition-colors">
              Create Classroom
            </button>
          ) : (
            <button onClick={() => setShowJoinModal(true)} className="bg-primary-600 text-white px-8 py-3 rounded-xl font-semibold text-base hover:bg-primary-700 transition-colors">
              Join with Code
            </button>
          )}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 w-full max-w-md animate-slide-up" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display font-bold text-xl text-gray-900 dark:text-white">Create Classroom</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Classroom Name *</label>
                <input type="text" required value={form.name} onChange={e => setForm({...form, name: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none text-sm"
                  placeholder="e.g. Mathematics 101" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Subject</label>
                  <input type="text" value={form.subject} onChange={e => setForm({...form, subject: e.target.value})}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm"
                    placeholder="Math" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Grade Level</label>
                  <input type="text" value={form.gradeLevel} onChange={e => setForm({...form, gradeLevel: e.target.value})}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm"
                    placeholder="Grade 10" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Color Theme</label>
                <div className="flex gap-2 flex-wrap">
                  {colors.map(color => (
                    <button key={color} type="button" onClick={() => setForm({...form, colorTheme: color})}
                      className={`w-8 h-8 rounded-lg transition-all ${form.colorTheme === color ? 'ring-2 ring-offset-2 ring-primary-500 scale-110' : ''}`}
                      style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Description</label>
                <textarea rows={2} value={form.description} onChange={e => setForm({...form, description: e.target.value})}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm resize-none"
                  placeholder="Optional description..." />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 font-medium text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={creating}
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm disabled:opacity-60 transition-colors">
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowJoinModal(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm animate-slide-up" onClick={e => e.stopPropagation()}>
            <h2 className="font-display font-bold text-xl text-gray-900 dark:text-white mb-2">Join Classroom</h2>
            <p className="text-gray-500 text-sm mb-5">Enter the invite code from your teacher.</p>
            <form onSubmit={handleJoin} className="space-y-4">
              <input type="text" required value={inviteCode}
                onChange={e => setInviteCode(e.target.value.toUpperCase())}
                maxLength={10}
                className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none text-center text-xl font-mono font-bold tracking-widest"
                placeholder="ABCD1234" />
              <div className="flex gap-3">
                <button type="button" onClick={() => setShowJoinModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 font-medium text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={creating}
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white font-semibold text-sm disabled:opacity-60 hover:bg-primary-700 transition-colors">
                  {creating ? 'Joining...' : 'Join'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClassroomsPage;
