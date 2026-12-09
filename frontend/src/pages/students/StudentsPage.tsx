import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { studentAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import { errMsg } from '../../utils/http';
import { barColor, labelColor } from '../../utils/grading';
import Avatar from '../../components/shared/Avatar';
import ProgressBar from '../../components/shared/ProgressBar';

const BANDS: Record<string, { label: string; color: string; cls: string }> = {
  excelling: { label: 'Performing well', color: '#059669', cls: 'bg-emerald-100 text-emerald-700' },
  on_track: { label: 'On track', color: '#d97706', cls: 'bg-amber-100 text-amber-700' },
  needs_support: { label: 'Needs support', color: '#dc2626', cls: 'bg-red-100 text-red-700' },
  no_data: { label: 'No data yet', color: '#9ca3af', cls: 'bg-gray-100 text-gray-500' },
};
const sel = 'rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-3 py-2 text-sm bg-white';

const StudentsPage: React.FC = () => {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'admin';
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [f, setF] = useState({ search: '', classroomId: '', teacherId: '', subject: '', performance: '', submission: '', sort: 'name' });
  const [q, setQ] = useState('');

  useEffect(() => { const t = setTimeout(() => setF((x) => ({ ...x, search: q })), 300); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    setLoading(true);
    const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
    studentAPI.list(params).then((r) => setData(r.data.data)).catch((e) => toast.error(errMsg(e, 'Failed to load students'))).finally(() => setLoading(false));
  }, [f]);

  const chart = data ? Object.entries(BANDS).map(([k, b]) => ({ name: b.label, value: data.stats[k] || 0, color: b.color })) : [];
  const reset = () => { setQ(''); setF({ search: '', classroomId: '', teacherId: '', subject: '', performance: '', submission: '', sort: 'name' }); };
  const subjects: string[] = data ? Array.from(new Set<string>((data.classrooms as any[]).map((c) => c.subject).filter(Boolean))).sort() : [];
  const filtered = !!(f.search || f.classroomId || f.teacherId || f.subject || f.performance || f.submission);

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div><h1 className="text-2xl font-bold text-plmun-green">👩‍🎓 {isAdmin ? 'Students' : 'My Students'}</h1><p className="text-sm text-plmun-green/50">{isAdmin ? 'All students enrolled in classes across the school, with their teachers and subjects (view only).' : 'Students officially enrolled in the classes you teach.'}</p></div>

      {data && (
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="grid grid-cols-2 gap-3 lg:col-span-2">
            {[['total', 'Total students', 'text-plmun-green'], ['excelling', 'Performing well', 'text-emerald-600'], ['needs_support', 'Need support', 'text-red-600'], ['on_track', 'On track', 'text-amber-600']].map(([k, l, c]) => (
              <button key={k} onClick={() => k !== 'total' ? setF({ ...f, performance: f.performance === k ? '' : k }) : reset()} className={`text-left bg-white rounded-2xl border p-4 transition-all ${f.performance === k ? 'border-plmun-gold ring-2 ring-plmun-gold/30' : 'border-plmun-green/10 hover:border-plmun-gold/50'}`}>
                <p className="text-xs text-plmun-green/50">{l}</p><p className={`text-3xl font-extrabold ${c}`}>{data.stats[k]}</p></button>
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-plmun-green/10 p-3 h-40">
            <ResponsiveContainer width="100%" height="100%"><BarChart data={chart} layout="vertical" margin={{ left: 20 }}><XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={90} /><Tooltip /><Bar dataKey="value" radius={4}>{chart.map((c, i) => <Cell key={i} fill={c.color} />)}</Bar></BarChart></ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-plmun-green/10 p-4 flex flex-wrap gap-2 items-center">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔍 Search student name…" className={`${sel} flex-1 min-w-[180px]`} aria-label="Search students" />
        {isAdmin && <select className={sel} value={f.teacherId} onChange={(e) => setF({ ...f, teacherId: e.target.value, classroomId: '' })}><option value="">All teachers</option>{data?.teachers?.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}
        {isAdmin && <select className={sel} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value, classroomId: '' })}><option value="">All subject areas</option>{subjects.map((x) => <option key={x} value={x}>{x}</option>)}</select>}
        <select className={sel} value={f.classroomId} onChange={(e) => setF({ ...f, classroomId: e.target.value })}><option value="">All subjects</option>{data?.classrooms.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className={sel} value={f.performance} onChange={(e) => setF({ ...f, performance: e.target.value })}><option value="">All performance</option>{Object.entries(BANDS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}</select>
        <select className={sel} value={f.submission} onChange={(e) => setF({ ...f, submission: e.target.value })}><option value="">Any submission status</option><option value="late">Has late submissions</option><option value="missing">Has missing work</option><option value="pending">Has pending work</option><option value="clean">All up to date</option></select>
        <select className={sel} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}><option value="name">Sort: Name</option><option value="performance">Sort: Top performers</option><option value="support">Sort: Needs support first</option><option value="attendance">Sort: Attendance</option></select>
        {(filtered || f.sort !== 'name') && <button onClick={reset} className="text-sm text-plmun-gold-dark font-semibold">Reset</button>}
      </div>

      {loading && !data ? <div className="space-y-3 animate-pulse">{[1, 2, 3].map((i) => <div key={i} className="h-24 bg-white rounded-2xl" />)}</div> : !data?.students.length ? (
        <div className="bg-white rounded-2xl border border-plmun-green/10 text-center py-16"><p className="text-4xl mb-2">🎓</p><p className="text-plmun-green/50 text-sm">{filtered ? 'No students match these filters.' : (isAdmin ? 'No students are enrolled in any class yet.' : 'No students are enrolled in your classes yet. Share your class code to get started.')}</p></div>
      ) : (
        <div className={`grid gap-3 ${loading ? 'opacity-60' : ''}`}>
          {data.students.map((s: any) => {
            const b = BANDS[s.band]; const c = s.counts;
            return (
              <Link key={s.id} to={`/students/${s.id}${f.classroomId ? `?classroomId=${f.classroomId}` : ''}`} className="bg-white rounded-2xl border border-plmun-green/10 hover:border-plmun-gold hover:shadow-md transition-all p-4 block">
                <div className="flex flex-wrap items-center gap-4">
                  <Avatar first={s.firstName} last={s.lastName} url={s.avatarUrl} size={44} />
                  <div className="flex-1 min-w-[180px]">
                    <p className="font-bold text-plmun-green">{s.name}</p>
                    <p className="text-xs text-plmun-green/40">{s.classrooms.map((x: any) => `${x.name}${isAdmin && x.subject ? ` (${x.subject})` : ''}`).join(' · ')}</p>
                    {isAdmin && <p className="text-xs text-plmun-green/50">👩‍🏫 {Array.from(new Set<string>(s.classrooms.map((x: any) => x.teacherName).filter(Boolean))).join(', ') || '—'}</p>}
                    <div className="mt-1.5 max-w-xs"><ProgressBar value={s.performance} showLabel /></div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="px-2 py-1 rounded-lg bg-blue-50 text-blue-700" title="Submitted assignments">📝 {c.assignmentsSubmitted} submitted</span>
                    <span className="px-2 py-1 rounded-lg bg-gray-100 text-gray-700">⏳ {c.assignmentsPending} pending</span>
                    {c.assignmentsLate > 0 && <span className="px-2 py-1 rounded-lg bg-amber-50 text-amber-700">⏰ {c.assignmentsLate} late</span>}
                    {c.assignmentsMissing > 0 && <span className="px-2 py-1 rounded-lg bg-red-50 text-red-700">❌ {c.assignmentsMissing} missing</span>}
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">🎯 {c.quizzesCompleted} quizzes done · {c.quizzesPending} pending</span>
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">🧩 {c.activitiesCompleted} activities · {c.activitiesMissed} missed</span>
                  </div>
                  <div className="text-right min-w-[110px]">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${b.cls}`}>{b.label}</span>
                    <p className="text-[11px] text-plmun-green/40 mt-1">Attendance {s.attendancePercent === null ? '—' : `${s.attendancePercent}%`}</p>
                    {s.weakTopicCount > 0 && <p className={`text-[11px] mt-0.5 px-1.5 rounded ${labelColor(50)}`}>{s.weakTopicCount} weak topic{s.weakTopicCount > 1 && 's'}</p>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
      <p className="text-[11px] text-plmun-green/40">Performance = overall grade when both periods are complete, otherwise the average of available grade components. Bands: ≥85 performing well, 75–84 on track, below 75 needs support.</p>
      <span className="hidden" style={{ color: barColor(80) }} />
    </div>
  );
};
export default StudentsPage;
