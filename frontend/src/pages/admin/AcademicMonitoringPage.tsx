import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { deanAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ProgressBar from '../../components/shared/ProgressBar';

type Tab = 'monitoring' | 'attention' | 'reports' | 'terms' | 'activity';
const TABS: { key: Tab; label: string }[] = [
  { key: 'monitoring', label: 'Attendance & Participation' },
  { key: 'attention', label: 'Students Requiring Attention' },
  { key: 'reports', label: 'Reports' },
  { key: 'terms', label: 'Academic Terms' },
  { key: 'activity', label: 'Activity Log' },
];
const REPORT_TYPES = [
  { key: 'students', label: 'Student academic summary' },
  { key: 'teachers', label: 'Teacher overview' },
  { key: 'attendance', label: 'Attendance & participation by class' },
  { key: 'attention', label: 'Students requiring attention' },
];
const sel = 'rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-3 py-2 text-sm bg-white';
const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);
const Empty: React.FC<{ text: string }> = ({ text }) => <p className="text-sm text-plmun-green/40 text-center py-10 bg-white rounded-2xl border border-plmun-green/10">{text}</p>;
const Skeleton = () => <div className="space-y-3 animate-pulse">{[1, 2, 3].map((i) => <div key={i} className="h-16 bg-white rounded-2xl" />)}</div>;
const ErrorBox: React.FC<{ text: string; onRetry: () => void }> = ({ text, onRetry }) => (
  <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-center justify-between gap-3">
    <p className="text-sm text-red-700">{text}</p><button onClick={onRetry} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-green text-white">Retry</button>
  </div>
);

// ------------------------------------------------------------
// Monitoring tab
// ------------------------------------------------------------
const MonitoringTab: React.FC<{ termId: string }> = ({ termId }) => {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [classroomId, setClassroomId] = useState('');

  const load = useCallback(() => {
    setError('');
    deanAPI.monitoring({ termId: termId || undefined, teacherId: teacherId || undefined, classroomId: classroomId || undefined })
      .then((r) => setD(r.data.data)).catch((e) => setError(errMsg(e, 'Failed to load monitoring data')));
  }, [termId, teacherId, classroomId]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox text={error} onRetry={load} />;
  if (!d) return <Skeleton />;
  const classOptions = d.filters.classrooms.filter((c: any) => !teacherId || c.teacherId === teacherId);

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-plmun-green/10 p-4 flex flex-wrap gap-2 no-print">
        <select className={sel} value={teacherId} onChange={(e) => { setTeacherId(e.target.value); setClassroomId(''); }}>
          <option value="">All teachers</option>{d.filters.teachers.map((t: any) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}
        </select>
        <select className={sel} value={classroomId} onChange={(e) => setClassroomId(e.target.value)}>
          <option value="">All classes</option>{classOptions.map((c: any) => <option key={c.id} value={c.id}>{c.name} — {c.teacherName}</option>)}
        </select>
        {(teacherId || classroomId) && <button className="text-sm text-plmun-gold-dark font-semibold" onClick={() => { setTeacherId(''); setClassroomId(''); }}>Reset</button>}
      </div>

      {d.attendanceTrend.length > 0 && (
        <div className="bg-white rounded-2xl border border-plmun-green/10 p-5">
          <h3 className="font-bold text-plmun-green mb-2">School-wide attendance trend</h3>
          <div className="h-40"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={d.attendanceTrend}><CartesianGrid strokeDasharray="3 3" stroke="#e5f0e8" />
              <XAxis dataKey="week" tick={{ fontSize: 11 }} tickFormatter={(v) => format(new Date(v), 'MMM d')} /><YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
              <Tooltip formatter={(v: any) => `${v}%`} labelFormatter={(v) => `Week of ${format(new Date(v), 'MMM d')}`} />
              <Line type="monotone" dataKey="percent" stroke="#c9a84c" strokeWidth={2} dot /></LineChart></ResponsiveContainer></div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-plmun-green/10 overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-plmun-green/50 border-b border-plmun-green/10">
            <th className="p-3">Class</th><th>Teacher</th><th className="text-right">Students</th><th className="text-right">Sessions</th><th className="w-40 pl-4">Attendance</th>
            <th className="text-right">Present</th><th className="text-right">Late</th><th className="text-right">Absent</th><th className="text-right">Participation</th><th className="p-3">Last attendance</th>
          </tr></thead>
          <tbody>
            {d.classrooms.map((c: any) => (
              <tr key={c.id} className="border-b border-plmun-green/5 hover:bg-plmun-green-pale/40">
                <td className="p-3"><Link to={`/classrooms/${c.id}`} className="font-semibold text-plmun-green hover:underline">{c.name}</Link>{c.subject && <p className="text-xs text-plmun-green/40">{c.subject}</p>}</td>
                <td>{c.teacherName}</td><td className="text-right">{c.studentCount}</td><td className="text-right">{c.attendanceSessions}</td>
                <td className="pl-4"><ProgressBar value={c.attendancePercent} showLabel /></td>
                <td className="text-right">{c.present}</td><td className="text-right">{c.late}</td><td className="text-right text-red-600 font-semibold">{c.absent}</td>
                <td className="text-right">{pct(c.participationAverage)}</td>
                <td className="p-3 text-xs text-plmun-green/60">{c.lastAttendance ? format(new Date(`${c.lastAttendance}T00:00:00`), 'MMM d, yyyy') : <span className="text-amber-600">None yet</span>}</td>
              </tr>
            ))}
            {!d.classrooms.length && <tr><td colSpan={10} className="p-8 text-center text-plmun-green/40">No classes match these filters.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {[['Low attendance (below 75%)', d.lowAttendance, 'attendancePercent'], ['Low participation (below 75%)', d.lowParticipation, 'participationAverage']].map(([title, rows, key]: any) => (
          <div key={title} className="bg-white rounded-2xl border border-plmun-green/10 p-5">
            <h3 className="font-bold text-plmun-green mb-2">{title} <span className="text-plmun-green/40 font-normal">({rows.length})</span></h3>
            {rows.length === 0 ? <p className="text-sm text-plmun-green/40">No students flagged. 🎉</p> : (
              <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {rows.map((s: any) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 text-sm border-b border-plmun-green/5 pb-1.5">
                    <span><Link to={`/students/${s.id}`} className="font-semibold text-plmun-green hover:underline">{s.name}</Link><span className="block text-[11px] text-plmun-green/40">{s.classrooms.map((c: any) => `${c.name} · ${c.teacherName}`).join(' | ')}</span></span>
                    <span className="font-bold text-red-600">{s[key]}%</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ------------------------------------------------------------
// Attention tab
// ------------------------------------------------------------
const AttentionTab: React.FC<{ termId: string }> = ({ termId }) => {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [teachers, setTeachers] = useState<any[]>([]);
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    setError('');
    deanAPI.attention({ termId: termId || undefined, teacherId: teacherId || undefined })
      .then((r) => setD(r.data.data)).catch((e) => setError(errMsg(e, 'Failed to load students')));
  }, [termId, teacherId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { deanAPI.monitoring({}).then((r) => setTeachers(r.data.data.filters.teachers)).catch(() => {}); }, []);

  if (error) return <ErrorBox text={error} onRetry={load} />;
  if (!d) return <Skeleton />;
  const rows = d.students.filter((s: any) => !q || s.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-plmun-green/10 p-4 flex flex-wrap gap-2">
        <input className={`${sel} flex-1 min-w-[180px]`} placeholder="🔍 Search student…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={sel} value={teacherId} onChange={(e) => setTeacherId(e.target.value)}><option value="">All teachers</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.first_name} {t.last_name}</option>)}</select>
      </div>
      <p className="text-sm text-plmun-green/60">{rows.length} of {d.total} flagged student{d.total === 1 ? '' : 's'}. Flags use the same rules teachers see: performance below 75%, weak topics, missing work, low attendance or late submissions.</p>
      {rows.length === 0 ? <Empty text="No students match." /> : rows.map((s: any) => (
        <Link key={s.id} to={`/students/${s.id}`} className="block bg-white rounded-2xl border border-plmun-green/10 hover:border-plmun-gold p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-plmun-green">{s.name} <span className={`ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-full ${s.severity === 'high' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{s.severity === 'high' ? 'High' : 'Medium'}</span></p>
              <p className="text-xs text-plmun-green/50">{s.classrooms.map((x: any) => `${x.name}${x.subject ? ` (${x.subject})` : ''} — ${x.teacherName}`).join(' | ')}</p>
            </div>
            <p className="text-xs text-plmun-green/60">Performance <b>{pct(s.performance)}</b> · Attendance <b>{pct(s.attendancePercent)}</b> · Participation <b>{pct(s.participationAverage)}</b></p>
          </div>
          <ul className="mt-2 text-xs text-red-700 list-disc pl-5">{s.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>
        </Link>
      ))}
    </div>
  );
};

// ------------------------------------------------------------
// Reports tab
// ------------------------------------------------------------
const ReportsTab: React.FC<{ termId: string }> = ({ termId }) => {
  const [type, setType] = useState('students');
  const [r, setR] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setR(null); setError('');
    deanAPI.report(type, { termId: termId || undefined }).then((x) => setR(x.data.data)).catch((e) => setError(errMsg(e, 'Failed to build the report')));
  }, [type, termId]);
  useEffect(() => { load(); }, [load]);

  const download = async () => {
    setBusy(true);
    try {
      const res = await deanAPI.downloadReport(type, { termId: termId || undefined });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url; a.download = `istep-${type}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) { toast.error(errMsg(e, 'Download failed')); } finally { setBusy(false); }
  };
  const print = () => { toast('Choose “Save as PDF” as the destination in the print dialog.', { icon: '🖨️' }); setTimeout(() => window.print(), 300); };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-plmun-green/10 p-4 flex flex-wrap gap-2 items-center no-print">
        <select className={sel} value={type} onChange={(e) => setType(e.target.value)}>{REPORT_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}</select>
        <div className="flex-1" />
        <button disabled={!r || busy} onClick={download} className="text-sm font-semibold px-4 py-2 rounded-xl border border-plmun-green/20 text-plmun-green hover:bg-plmun-green-pale disabled:opacity-50">{busy ? 'Preparing…' : '⬇️ Download CSV (Excel)'}</button>
        <button disabled={!r} onClick={print} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-gold text-plmun-green hover:bg-plmun-gold-dark disabled:opacity-50">🖨️ Print / Export PDF</button>
      </div>
      {error ? <ErrorBox text={error} onRetry={load} /> : !r ? <Skeleton /> : (
        <div className="print-area bg-white rounded-2xl border border-plmun-green/10 p-5">
          <h2 className="text-lg font-bold text-plmun-green">{r.title}</h2>
          <p className="text-xs text-plmun-green/50 mb-3">I-STEP · {r.term ? r.term.name : 'All records'} · Generated {format(new Date(r.generatedAt), 'MMM d, yyyy h:mm a')} · {r.rows.length} row{r.rows.length === 1 ? '' : 's'}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead><tr className="text-left text-plmun-green/50 border-b border-plmun-green/10">{r.columns.map((c: string) => <th key={c} className="p-2 whitespace-nowrap">{c}</th>)}</tr></thead>
              <tbody>
                {r.rows.map((row: any[], i: number) => <tr key={i} className="border-b border-plmun-green/5">{row.map((v, j) => <td key={j} className="p-2 align-top">{v === '' || v === null ? '—' : String(v)}</td>)}</tr>)}
                {!r.rows.length && <tr><td colSpan={r.columns.length} className="p-8 text-center text-plmun-green/40">Nothing to report yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------------
// Terms tab
// ------------------------------------------------------------
const blank = { name: '', schoolYear: '', semester: '1st', startDate: '', endDate: '', isCurrent: false };
const TermsTab: React.FC<{ onChanged: () => void }> = ({ onChanged }) => {
  const [terms, setTerms] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState<any>(blank);
  const [editId, setEditId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => { setError(''); deanAPI.terms().then((r) => setTerms(r.data.data)).catch((e) => setError(errMsg(e, 'Failed to load terms'))); }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      if (editId) await deanAPI.updateTerm(editId, form); else await deanAPI.createTerm(form);
      toast.success(editId ? 'Term updated' : 'Term created');
      setForm(blank); setEditId(null); load(); onChanged();
    } catch (err) { toast.error(errMsg(err, 'Failed to save the term')); } finally { setSaving(false); }
  };
  const edit = (t: any) => { setEditId(t.id); setForm({ name: t.name, schoolYear: t.school_year, semester: t.semester, startDate: String(t.start_date).slice(0, 10), endDate: String(t.end_date).slice(0, 10), isCurrent: t.is_current }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const makeCurrent = async (t: any) => { try { await deanAPI.updateTerm(t.id, { isCurrent: !t.is_current }); load(); onChanged(); } catch (err) { toast.error(errMsg(err, 'Failed to update')); } };
  const remove = async (t: any) => {
    if (!window.confirm(`Delete the term "${t.name}"? Grades, attendance and other records are not affected.`)) return;
    try { await deanAPI.deleteTerm(t.id); toast.success('Term deleted'); load(); onChanged(); } catch (err) { toast.error(errMsg(err, 'Failed to delete')); }
  };
  const input = 'w-full rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-3 py-2 text-sm bg-white';

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="bg-white rounded-2xl border border-plmun-green/10 p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <h3 className="font-bold text-plmun-green sm:col-span-2 lg:col-span-3">{editId ? 'Edit term' : 'New academic term'}</h3>
        <input required className={input} placeholder="Name (e.g. 1st Semester 2025-2026)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input required className={input} placeholder="School year (2025-2026)" value={form.schoolYear} onChange={(e) => setForm({ ...form, schoolYear: e.target.value })} />
        <select className={input} value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })}><option value="1st">1st semester</option><option value="2nd">2nd semester</option><option value="summer">Summer</option></select>
        <label className="text-xs text-plmun-green/60">Start date<input required type="date" className={input} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label>
        <label className="text-xs text-plmun-green/60">End date<input required type="date" className={input} value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm text-plmun-green self-end pb-2"><input type="checkbox" checked={form.isCurrent} onChange={(e) => setForm({ ...form, isCurrent: e.target.checked })} /> Set as current term</label>
        <div className="sm:col-span-2 lg:col-span-3 flex gap-2 justify-end">
          {editId && <button type="button" onClick={() => { setEditId(null); setForm(blank); }} className="px-4 py-2 text-sm text-plmun-green/60">Cancel</button>}
          <button disabled={saving} className="bg-plmun-green text-white px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">{saving ? 'Saving…' : editId ? 'Save changes' : 'Create term'}</button>
        </div>
      </form>
      <p className="text-xs text-plmun-green/50">Selecting a term on the dashboard, monitoring and reports limits attendance and participation to that term’s dates.</p>
      {error ? <ErrorBox text={error} onRetry={load} /> : !terms ? <Skeleton /> : terms.length === 0 ? <Empty text="No academic terms yet. Create the first one above." /> : (
        <div className="grid gap-3">
          {terms.map((t) => (
            <div key={t.id} className="bg-white rounded-2xl border border-plmun-green/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-plmun-green">{t.name} {t.is_current && <span className="ml-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">CURRENT</span>}</p>
                <p className="text-xs text-plmun-green/50">{t.school_year} · {t.semester === 'summer' ? 'Summer' : `${t.semester} semester`} · {format(new Date(String(t.start_date).slice(0, 10) + 'T00:00:00'), 'MMM d, yyyy')} – {format(new Date(String(t.end_date).slice(0, 10) + 'T00:00:00'), 'MMM d, yyyy')}</p>
              </div>
              <div className="flex gap-3 text-xs font-semibold">
                <button onClick={() => makeCurrent(t)} className="text-plmun-gold-dark hover:underline">{t.is_current ? 'Unset current' : 'Set current'}</button>
                <button onClick={() => edit(t)} className="text-plmun-green hover:underline">Edit</button>
                <button onClick={() => remove(t)} className="text-red-600 hover:underline">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ------------------------------------------------------------
// Activity tab
// ------------------------------------------------------------
const ActivityTab: React.FC = () => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); deanAPI.activity(100).then((r) => setRows(r.data.data)).catch((e) => setError(errMsg(e, 'Failed to load activity'))); }, []);
  useEffect(() => { load(); }, [load]);
  if (error) return <ErrorBox text={error} onRetry={load} />;
  if (!rows) return <Skeleton />;
  if (!rows.length) return <Empty text="No teacher activity has been recorded yet. New grading, attendance, activity and quiz actions will appear here." />;
  return (
    <div className="bg-white rounded-2xl border border-plmun-green/10 overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs text-plmun-green/50 border-b border-plmun-green/10"><th className="p-3">When</th><th>Teacher</th><th>Action</th><th>Class</th></tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id} className="border-b border-plmun-green/5">
            <td className="p-3 text-xs text-plmun-green/50 whitespace-nowrap">{format(new Date(a.at), 'MMM d, yyyy h:mm a')}</td>
            <td className="font-semibold text-plmun-green">{a.teacher}</td><td>{a.label}</td><td className="text-plmun-green/60">{a.classroomName || '—'}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
};

// ------------------------------------------------------------
// Page
// ------------------------------------------------------------
const AcademicMonitoringPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'monitoring') as Tab;
  const [terms, setTerms] = useState<any[]>([]);
  const [termId, setTermId] = useState('');

  const loadTerms = useCallback(() => { deanAPI.terms().then((r) => setTerms(r.data.data)).catch(() => {}); }, []);
  useEffect(() => { loadTerms(); }, [loadTerms]);
  const tabCls = (t: string) => `px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${tab === t ? 'bg-white shadow text-plmun-green' : 'text-gray-500'}`;

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 no-print">
        <div><h1 className="text-2xl font-bold text-plmun-green">📊 Academic Monitoring</h1><p className="text-sm text-plmun-green/50">View-only monitoring of attendance, participation and student progress across all classes.</p></div>
        {tab !== 'terms' && tab !== 'activity' && (
          <select value={termId} onChange={(e) => setTermId(e.target.value)} className={sel} aria-label="Academic term">
            <option value="">All records</option>{terms.map((x) => <option key={x.id} value={x.id}>{x.name}{x.is_current ? ' (current)' : ''}</option>)}
          </select>
        )}
      </div>
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit max-w-full overflow-x-auto no-print">
        {TABS.map((t) => <button key={t.key} className={tabCls(t.key)} onClick={() => setParams({ tab: t.key })}>{t.label}</button>)}
      </div>
      {tab === 'monitoring' && <MonitoringTab termId={termId} />}
      {tab === 'attention' && <AttentionTab termId={termId} />}
      {tab === 'reports' && <ReportsTab termId={termId} />}
      {tab === 'terms' && <TermsTab onChanged={loadTerms} />}
      {tab === 'activity' && <ActivityTab />}
    </div>
  );
};

export default AcademicMonitoringPage;
