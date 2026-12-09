import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import { adminAPI, deanAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { barColor } from '../../utils/grading';

const BANDS = [
  { key: 'excelling', label: 'Performing well', color: '#059669' },
  { key: 'on_track', label: 'On track', color: '#d97706' },
  { key: 'needs_support', label: 'Needs support', color: '#dc2626' },
  { key: 'no_data', label: 'No data yet', color: '#9ca3af' },
];
const ROLE_LABEL: Record<string, string> = { admin: 'Dean', teacher: 'Teacher', student: 'Student' };
const ROLE_BADGE: Record<string, string> = {
  admin: 'bg-red-100 text-red-700', teacher: 'bg-plmun-gold/15 text-plmun-gold-dark', student: 'bg-emerald-100 text-emerald-700',
};
const ALERT_CLS: Record<string, string> = {
  danger: 'bg-red-50 border-red-200 text-red-800', warning: 'bg-amber-50 border-amber-200 text-amber-800', info: 'bg-blue-50 border-blue-200 text-blue-800',
};
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);

const Card: React.FC<{ label: string; value: React.ReactNode; sub?: string; color?: string; loading?: boolean }> = ({ label, value, sub, color, loading }) => (
  <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-4">
    <p className="text-xs text-plmun-green/50">{label}</p>
    {loading ? <div className="animate-pulse h-8 w-16 bg-gray-100 rounded mt-1" /> : <p className="text-3xl font-extrabold mt-0.5" style={{ color: color || '#0d2a14' }}>{value}</p>}
    {sub && <p className="text-[11px] text-plmun-green/40 mt-0.5">{sub}</p>}
  </div>
);

const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [recent, setRecent] = useState<any[]>([]);
  const [terms, setTerms] = useState<any[]>([]);
  const [termId, setTermId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    deanAPI.terms().then((r) => setTerms(r.data.data)).catch(() => {});
    adminAPI.getDashboard().then((r) => setRecent(r.data.data.recentUsers || [])).catch(() => {});
  }, []);

  const load = () => {
    setLoading(true); setError('');
    deanAPI.overview(termId || undefined)
      .then((r) => setData(r.data.data))
      .catch((e) => setError(errMsg(e, 'Failed to load the dashboard')))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line
  useEffect(load, [termId]);

  const t = data?.totals;
  const c = data?.cards;
  const bandChart = c ? BANDS.map((b) => ({ name: b.label, value: c.bands[b.key] || 0, color: b.color })) : [];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-plmun-green">Dean Dashboard</h1>
          <p className="text-plmun-green/50 text-sm mt-0.5">School-wide academic overview — view only. {data?.term ? `Term: ${data.term.name}` : 'All records'}</p>
        </div>
        <select value={termId} onChange={(e) => setTermId(e.target.value)} className="rounded-xl border-2 border-plmun-green/15 px-3 py-2 bg-white text-sm" aria-label="Academic term">
          <option value="">All records</option>
          {terms.map((x) => <option key={x.id} value={x.id}>{x.name}{x.is_current ? ' (current)' : ''}</option>)}
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <p className="text-sm text-red-700">{error}</p>
          <button onClick={load} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-green text-white">Retry</button>
        </div>
      )}

      {/* Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card label="Students" value={t?.students} sub={t ? `${t.enrolled_students} enrolled in classes` : undefined} loading={loading && !data} />
        <Card label="Teachers" value={t?.teachers} loading={loading && !data} />
        <Card label="Classrooms" value={t?.classrooms} loading={loading && !data} />
        <Card label="Quizzes & exams" value={t?.quizzes} loading={loading && !data} />
        <Card label="Activities" value={t?.activities} loading={loading && !data} />
      </div>

      {/* Performance cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card label="Average performance" value={pct(c?.avgPerformance)} color={barColor(c?.avgPerformance ?? null)} sub="Across all students with grades" loading={loading && !data} />
        <Card label="Passing rate" value={pct(c?.passRate)} sub="Students at or above 75%" loading={loading && !data} />
        <Card label="Attendance" value={pct(c?.attendancePercent)} color={barColor(c?.attendancePercent ?? null)} loading={loading && !data} />
        <Card label="Participation" value={pct(c?.participationAverage)} color={barColor(c?.participationAverage ?? null)} loading={loading && !data} />
        <Card label="Need attention" value={c?.needsSupport} color="#dc2626" sub="Students flagged" loading={loading && !data} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <h2 className="font-bold text-plmun-green mb-3">Student performance</h2>
          {!c ? <div className="animate-pulse h-44 bg-gray-50 rounded-xl" /> : c.students === 0 ? <p className="text-sm text-plmun-green/40 py-10 text-center">No enrolled students yet.</p> : (
            <div className="h-44"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={bandChart} layout="vertical" margin={{ left: 20 }}>
                <XAxis type="number" hide allowDecimals={false} /><YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={95} /><Tooltip />
                <Bar dataKey="value" radius={4}>{bandChart.map((b, i) => <Cell key={i} fill={b.color} />)}</Bar>
              </BarChart></ResponsiveContainer></div>
          )}
        </div>
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <h2 className="font-bold text-plmun-green mb-3">Attendance trend (weekly)</h2>
          {!data ? <div className="animate-pulse h-44 bg-gray-50 rounded-xl" /> : data.attendanceTrend.length === 0 ? <p className="text-sm text-plmun-green/40 py-10 text-center">No attendance has been recorded yet.</p> : (
            <div className="h-44"><ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5f0e8" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} tickFormatter={(v) => format(new Date(v), 'MMM d')} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" /><Tooltip formatter={(v: any) => `${v}%`} labelFormatter={(v) => `Week of ${format(new Date(v), 'MMM d')}`} />
                <Line type="monotone" dataKey="percent" stroke="#c9a84c" strokeWidth={2} dot name="Attendance" />
              </LineChart></ResponsiveContainer></div>
          )}
        </div>
      </div>

      {/* Attention + alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-plmun-green">Students requiring attention {data ? `(${data.attentionTotal})` : ''}</h2>
            <Link to="/admin/monitoring?tab=attention" className="text-xs text-plmun-gold-dark font-semibold hover:underline">View all →</Link>
          </div>
          {!data ? <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="animate-pulse h-14 bg-gray-50 rounded-xl" />)}</div> : data.attention.length === 0 ? (
            <p className="text-sm text-plmun-green/40 py-8 text-center">No students are currently flagged. 🎉</p>
          ) : (
            <div className="space-y-2">
              {data.attention.map((s: any) => (
                <Link key={s.id} to={`/students/${s.id}`} className="block rounded-xl border border-plmun-green/10 hover:border-plmun-gold p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-plmun-green text-sm">{s.name} <span className={`ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${s.severity === 'high' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{s.severity === 'high' ? 'High' : 'Medium'}</span></p>
                      <p className="text-xs text-plmun-green/40">{s.classrooms.map((x: any) => `${x.name}${x.teacherName ? ` · ${x.teacherName}` : ''}`).join(' | ')}</p>
                    </div>
                    <div className="text-right text-xs text-plmun-green/60">Performance {pct(s.performance)} · Attendance {pct(s.attendancePercent)}</div>
                  </div>
                  <p className="text-xs text-red-700 mt-1">{s.reasons.join(' • ')}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <h2 className="font-bold text-plmun-green mb-3">Alerts</h2>
          {!data ? <div className="animate-pulse h-24 bg-gray-50 rounded-xl" /> : data.alerts.length === 0 ? <p className="text-sm text-plmun-green/40 py-6 text-center">Nothing needs your attention.</p> : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.alerts.slice(0, 12).map((a: any, i: number) => <p key={i} className={`text-xs rounded-xl border px-3 py-2 ${ALERT_CLS[a.severity] || ALERT_CLS.info}`}>{a.message}</p>)}
            </div>
          )}
        </div>
      </div>

      {/* Teacher overview */}
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-bold text-plmun-green">Teacher overview</h2>
          <Link to="/admin/teachers" className="text-xs text-plmun-gold-dark font-semibold hover:underline">All teachers →</Link>
        </div>
        {!data ? <div className="animate-pulse h-24 bg-gray-50 rounded-xl" /> : data.teachers.length === 0 ? <p className="text-sm text-plmun-green/40 py-6 text-center">No teacher has created a classroom yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-plmun-green/40 uppercase tracking-wider border-b border-plmun-green/10">
                <th className="pb-2 font-medium">Teacher</th><th className="pb-2 font-medium">Subjects</th><th className="pb-2 font-medium text-right">Classes</th><th className="pb-2 font-medium text-right">Students</th>
                <th className="pb-2 font-medium text-right">Performance</th><th className="pb-2 font-medium text-right">Attendance</th><th className="pb-2 font-medium text-right">Need support</th>
              </tr></thead>
              <tbody>
                {data.teachers.map((x: any) => (
                  <tr key={x.id} className="border-b border-plmun-green/5">
                    <td className="py-2.5 font-semibold text-plmun-green">{x.name}</td>
                    <td className="py-2.5 text-plmun-green/60">{x.subjects.join(', ') || '—'}</td>
                    <td className="py-2.5 text-right">{x.classroomCount}</td><td className="py-2.5 text-right">{x.studentCount}</td>
                    <td className="py-2.5 text-right font-semibold">{pct(x.avgPerformance)}</td><td className="py-2.5 text-right">{pct(x.attendancePercent)}</td>
                    <td className={`py-2.5 text-right font-semibold ${x.needsSupportCount ? 'text-red-600' : 'text-plmun-green/40'}`}>{x.needsSupportCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-plmun-green">Recent academic activity</h2>
            <Link to="/admin/monitoring?tab=activity" className="text-xs text-plmun-gold-dark font-semibold hover:underline">View all →</Link>
          </div>
          {!data ? <div className="animate-pulse h-24 bg-gray-50 rounded-xl" /> : data.recentActivity.length === 0 ? <p className="text-sm text-plmun-green/40 py-6 text-center">No teacher activity recorded yet.</p> : (
            <ul className="space-y-2">
              {data.recentActivity.map((a: any) => (
                <li key={a.id} className="text-sm border-b border-plmun-green/5 pb-2">
                  <span className="font-semibold text-plmun-green">{a.teacher}</span> <span className="text-plmun-green/60">{a.label.toLowerCase()}</span>{a.classroomName && <span className="text-plmun-green/40"> · {a.classroomName}</span>}
                  <p className="text-[11px] text-plmun-green/40">{format(new Date(a.at), 'MMM d, yyyy h:mm a')}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-bold text-plmun-green">Recent registrations</h2>
            <Link to="/admin/users" className="text-xs text-plmun-gold-dark font-semibold hover:underline">View all →</Link>
          </div>
          {recent.length === 0 ? <p className="text-sm text-plmun-green/40 py-6 text-center">No registrations yet.</p> : (
            <ul className="space-y-2">
              {recent.slice(0, 6).map((u: any) => (
                <li key={u.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-plmun-green truncate">{u.first_name} {u.last_name}</span>
                  <span className="flex items-center gap-2 flex-shrink-0">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[u.role] || ''}`}>{ROLE_LABEL[u.role] || u.role}</span>
                    <span className="text-xs text-plmun-green/40">{format(new Date(u.created_at), 'MMM d')}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
