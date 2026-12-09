import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { adminAPI } from '../../services/api';
import { errMsg } from '../../utils/http';

const AdminTeachersPage: React.FC = () => {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setLoading(true);
    adminAPI.getTeachers({ search: search || undefined })
      .then((r) => setTeachers(r.data.data))
      .catch((e) => toast.error(errMsg(e, 'Failed to load teachers'), { id: 'load-teachers' }))
      .finally(() => setLoading(false));
  }, [search]);

  const totalClassrooms = teachers.reduce((n, t) => n + (t.classroom_count || 0), 0);
  const activeTeachers = teachers.filter((t) => t.is_active).length;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-plmun-green">👨‍🏫 Teachers</h1>
        <p className="text-sm text-plmun-green/50">Overview of every teacher, their classes and activity. Account actions such as deactivating or deleting are handled by the developers.</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[['Teachers', teachers.length], ['Active', activeTeachers], ['Classrooms', totalClassrooms]].map(([l, v]) => (
          <div key={String(l)} className="bg-white rounded-2xl border border-plmun-green/10 p-4">
            <p className="text-xs text-plmun-green/50">{l}</p>
            <p className="text-3xl font-extrabold text-plmun-green">{v}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-plmun-green/10 p-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="🔍 Search teacher name, email or username…"
          aria-label="Search teachers"
          className="w-full rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-3 py-2 text-sm bg-white"
        />
      </div>

      {loading && !teachers.length ? (
        <div className="space-y-3 animate-pulse">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-white rounded-2xl" />)}</div>
      ) : !teachers.length ? (
        <div className="bg-white rounded-2xl border border-plmun-green/10 text-center py-16">
          <p className="text-4xl mb-2">👨‍🏫</p>
          <p className="text-plmun-green/50 text-sm">{search ? 'No teachers match your search.' : 'No teachers have registered yet.'}</p>
        </div>
      ) : (
        <div className={`grid gap-3 ${loading ? 'opacity-60' : ''}`}>
          {teachers.map((t: any) => {
            const isOpen = open === t.id;
            return (
              <div key={t.id} className="bg-white rounded-2xl border border-plmun-green/10 hover:border-plmun-gold/60 transition-all p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-plmun-green/10 flex items-center justify-center text-sm font-bold text-plmun-green flex-shrink-0">
                    {t.first_name?.[0]}{t.last_name?.[0]}
                  </div>
                  <div className="flex-1 min-w-[180px]">
                    <p className="font-bold text-plmun-green">{t.first_name} {t.last_name}</p>
                    <p className="text-xs text-plmun-green/40">{t.email} · @{t.username}</p>
                    <p className="text-[11px] text-plmun-green/40 mt-0.5">
                      Last login: {t.last_login ? format(new Date(t.last_login), 'MMM d, yyyy') : 'Never'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700">🏫 {t.classroom_count} classroom{t.classroom_count === 1 ? '' : 's'}</span>
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">🎓 {t.student_count} student{t.student_count === 1 ? '' : 's'}</span>
                    <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700">🎯 {t.quiz_count} quiz{t.quiz_count === 1 ? '' : 'zes'}</span>
                    <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700">📝 {t.assignment_count} assignment{t.assignment_count === 1 ? '' : 's'}</span>
                  </div>
                  <div className="text-right min-w-[100px]">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${t.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.is_active ? 'Active' : 'Inactive'}
                    </span>
                    <button
                      onClick={() => setOpen(isOpen ? null : t.id)}
                      className="block ml-auto mt-1.5 text-xs font-semibold text-plmun-gold-dark hover:underline"
                    >
                      {isOpen ? 'Hide classes' : 'View classes'}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-plmun-green/10">
                    {!t.classrooms?.length ? (
                      <p className="text-sm text-plmun-green/40">No active classrooms yet.</p>
                    ) : (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {t.classrooms.map((c: any) => (
                          <Link
                            key={c.id}
                            to={`/classrooms/${c.id}`}
                            className="rounded-xl border border-plmun-green/10 hover:border-plmun-gold px-3 py-2 block transition-colors"
                          >
                            <p className="text-sm font-semibold text-plmun-green truncate">{c.name}</p>
                            <p className="text-[11px] text-plmun-green/40">{c.subject || 'No subject'} · {c.students} student{c.students === 1 ? '' : 's'}</p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdminTeachersPage;
