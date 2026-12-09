import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { classroomAPI, gradeAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import { errMsg } from '../../utils/http';
import PeriodCard, { ScoreForm } from '../../components/shared/PeriodCard';
import {
  COMPONENTS, ComponentKey, Weights, DEFAULT_WEIGHTS, computePeriod, computeOverall, parseScore,
  weightsTotal, labelColor, performanceLabel,
} from '../../utils/grading';

const emptyForm = (): ScoreForm => ({ attendance: '', quiz: '', participation: '', exam: '' });
const toForm = (saved: any): ScoreForm => {
  const f = emptyForm();
  if (saved) COMPONENTS.forEach((c) => { if (saved[c.key] !== null && saved[c.key] !== undefined) f[c.key] = String(saved[c.key]); });
  return f;
};

// ------------------------------------------------------------
// General Grade Summary (midterm + finals separately, then overall formula)
// ------------------------------------------------------------
const GeneralSummary: React.FC<{ midterm: any; finals: any; formula: { midterm: number; finals: number }; passing: number }> = ({ midterm, finals, formula, passing }) => {
  const o = computeOverall(midterm, finals, formula);
  return (
    <div className="bg-plmun-green text-white rounded-2xl p-5">
      <h3 className="font-bold text-lg mb-3">General Grade Summary</h3>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="bg-white/10 rounded-xl p-3"><p className="text-xs text-white/60">Midterm grade</p><p className="text-2xl font-extrabold">{midterm.complete ? midterm.total.toFixed(2) : '—'}</p><p className="text-[11px] text-white/50">× {formula.midterm}% = {o.midtermWeighted === null ? '—' : o.midtermWeighted.toFixed(2)}</p></div>
        <div className="bg-white/10 rounded-xl p-3"><p className="text-xs text-white/60">Finals grade</p><p className="text-2xl font-extrabold">{finals.complete ? finals.total.toFixed(2) : '—'}</p><p className="text-[11px] text-white/50">× {formula.finals}% = {o.finalsWeighted === null ? '—' : o.finalsWeighted.toFixed(2)}</p></div>
        <div className="bg-plmun-gold text-plmun-green rounded-xl p-3"><p className="text-xs opacity-70">Overall grade</p><p className="text-3xl font-extrabold">{o.overall === null ? '—' : o.overall.toFixed(2)}</p>
          <p className="text-[11px] font-semibold">{o.overall === null ? 'Needs complete Midterm and Finals' : o.overall >= passing ? `Passing (≥ ${passing})` : `Below passing (${passing})`}</p></div>
      </div>
      <p className="text-[11px] text-white/50 mt-3">Overall = Midterm × {formula.midterm}% + Finals × {formula.finals}%. Midterm and Finals are never summed on one 100% scale.</p>
    </div>
  );
};

// ------------------------------------------------------------
// Weights editor
// ------------------------------------------------------------
const WeightsEditor: React.FC<{ classroomId: string; config: any; onSaved: () => void; readOnly?: boolean }> = ({ classroomId, config, onSaved, readOnly = false }) => {
  const [w, setW] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { setW(Object.fromEntries(Object.entries({ attendance: config.attendance, quiz: config.quiz, participation: config.participation, exam: config.exam, midterm: config.midterm, finals: config.finals, passing: config.passing }).map(([k, v]) => [k, String(v)]))); }, [config]);
  const num = (k: string) => Number(w[k]);
  const compTotal = weightsTotal({ attendance: num('attendance') || 0, quiz: num('quiz') || 0, participation: num('participation') || 0, exam: num('exam') || 0 });
  const overallTotal = Math.round(((num('midterm') || 0) + (num('finals') || 0)) * 100) / 100;
  const ok = compTotal === 100 && overallTotal === 100;

  const save = async () => {
    setSaving(true);
    try { await gradeAPI.putConfig(classroomId, { attendance: num('attendance'), quiz: num('quiz'), participation: num('participation'), exam: num('exam'), midterm: num('midterm'), finals: num('finals'), passing: num('passing') }); toast.success('Grading weights saved'); onSaved(); }
    catch (e) { toast.error(errMsg(e, 'Failed to save weights')); }
    finally { setSaving(false); }
  };
  const f = (k: string, label: string) => (
    <label className="block text-sm"><span className="text-plmun-green/70">{label}</span>
      <div className="flex items-center gap-1 mt-1"><input type="number" min={0} max={100} step="0.01" disabled={readOnly} value={w[k] ?? ''} onChange={(e) => setW({ ...w, [k]: e.target.value })} className="w-full rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-3 py-2" /><span className="text-plmun-green/40">{k === 'passing' ? '' : '%'}</span></div></label>
  );
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 space-y-3">
        <h3 className="font-bold text-plmun-green">Component weights (per period)</h3>
        {f('attendance', 'Attendance')}{f('quiz', 'Quiz Grade')}{f('participation', 'Class Participation')}{f('exam', 'Exam Grade')}
        <p className={`text-sm font-bold ${compTotal === 100 ? 'text-emerald-600' : 'text-red-600'}`}>Total: {compTotal}% {compTotal === 100 ? '✓' : '(must equal 100%)'}</p>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 space-y-3">
        <h3 className="font-bold text-plmun-green">Overall formula & passing grade</h3>
        {f('midterm', 'Midterm share of overall')}{f('finals', 'Finals share of overall')}
        <p className={`text-sm font-bold ${overallTotal === 100 ? 'text-emerald-600' : 'text-red-600'}`}>Total: {overallTotal}% {overallTotal === 100 ? '✓' : '(must equal 100%)'}</p>
        {f('passing', 'Passing grade')}
        {readOnly ? <p className="text-xs text-plmun-green/50">View only. The class teacher sets the grading weights.</p> : (
          <button onClick={save} disabled={!ok || saving} className="w-full bg-plmun-green text-white font-semibold py-2 rounded-xl disabled:opacity-40">{saving ? 'Saving…' : 'Save weights'}</button>
        )}
      </div>
    </div>
  );
};

// ------------------------------------------------------------
// Teacher: per-student editor
// ------------------------------------------------------------
const StudentEditor: React.FC<{ classroomId: string; studentId: string; onSaved: () => void; readOnly?: boolean }> = ({ classroomId, studentId, onSaved, readOnly = false }) => {
  const [d, setD] = useState<any>(null);
  const [forms, setForms] = useState<{ midterm: ScoreForm; finals: ScoreForm }>({ midterm: emptyForm(), finals: emptyForm() });
  const [remarks, setRemarks] = useState({ midterm: '', finals: '' });
  const [dirty, setDirty] = useState({ midterm: false, finals: false });
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await gradeAPI.student(classroomId, studentId);
      const x = r.data.data; setD(x);
      setForms({ midterm: toForm(x.saved.midterm), finals: toForm(x.saved.finals) });
      setRemarks({ midterm: x.saved.midterm?.remarks || '', finals: x.saved.finals?.remarks || '' });
      setDirty({ midterm: false, finals: false });
    } catch (e) { toast.error(errMsg(e, 'Failed to load grades')); }
  }, [classroomId, studentId]);
  useEffect(() => { setD(null); load(); }, [load]);

  const save = async (period: 'midterm' | 'finals') => {
    const body: any = { period, remarks: remarks[period] };
    for (const c of COMPONENTS) {
      const p = parseScore(forms[period][c.key]);
      if (p.error) { toast.error(`${c.label}: ${p.error}`); return; }
      body[c.key] = p.value;
    }
    setSaving(period);
    try { await gradeAPI.saveStudent(classroomId, studentId, body); toast.success(`${period === 'midterm' ? 'Midterm' : 'Finals'} grade saved`); await load(); onSaved(); }
    catch (e) { toast.error(errMsg(e, 'Failed to save grade')); }
    finally { setSaving(null); }
  };

  if (!d) return <div className="animate-pulse h-64 bg-white rounded-2xl" />;
  const weights: Weights = { attendance: d.config.attendance, quiz: d.config.quiz, participation: d.config.participation, exam: d.config.exam };
  const eff = (p: 'midterm' | 'finals') => {
    const e: any = {}; COMPONENTS.forEach((c) => { const v = parseScore(forms[p][c.key]); e[c.key] = v.error ? null : (v.value ?? d.auto[p][c.key] ?? null); }); return e;
  };
  const m = computePeriod(eff('midterm'), weights), f = computePeriod(eff('finals'), weights);

  return (
    <div className="space-y-4">
      <p className="text-xs text-plmun-green/50 bg-white rounded-xl border border-plmun-green/10 px-4 py-2">
        {readOnly ? 'View only. Scores marked “auto” are computed from attendance, quiz/exam and participation records; the class teacher can override them.' : 'Leave a field blank to use the score computed automatically from attendance, quiz/exam and participation records (shown as “auto”). Type a value to override it.'}
      </p>
      <div className="grid lg:grid-cols-2 gap-4">
        {(['midterm', 'finals'] as const).map((p) => (
          <div key={p} className="space-y-2">
            <PeriodCard title={p === 'midterm' ? 'Midterm' : 'Finals'} weights={weights} form={forms[p]} auto={d.auto[p]} source={d.source[p]} editable={!readOnly} passing={d.config.passing}
              dirty={dirty[p]} saving={saving === p} onChange={(k, v) => { setForms({ ...forms, [p]: { ...forms[p], [k]: v } }); setDirty({ ...dirty, [p]: true }); }} onSave={() => save(p)} />
            <input value={remarks[p]} readOnly={readOnly} onChange={(e) => { setRemarks({ ...remarks, [p]: e.target.value }); setDirty({ ...dirty, [p]: true }); }} placeholder={readOnly ? 'No remarks' : 'Remarks (optional)'} className="w-full text-sm rounded-xl border border-plmun-green/15 px-3 py-2 bg-white" />
          </div>
        ))}
      </div>
      <GeneralSummary midterm={m} finals={f} formula={{ midterm: d.config.midterm, finals: d.config.finals }} passing={d.config.passing} />
    </div>
  );
};

// ------------------------------------------------------------
// Student: read-only official grades + local what-if
// ------------------------------------------------------------
const StudentView: React.FC<{ classroomId: string }> = ({ classroomId }) => {
  const [d, setD] = useState<any>(null);
  const [sim, setSim] = useState(false);
  const [forms, setForms] = useState<{ midterm: ScoreForm; finals: ScoreForm }>({ midterm: emptyForm(), finals: emptyForm() });

  useEffect(() => {
    setD(null);
    gradeAPI.me(classroomId).then((r) => setD(r.data.data[0] || null)).catch((e) => { toast.error(errMsg(e, 'Failed to load grades')); setD(null); });
  }, [classroomId]);
  useEffect(() => {
    if (!d) return;
    const f = (p: 'midterm' | 'finals') => { const x = emptyForm(); COMPONENTS.forEach((c) => { const v = d.effective[p][c.key]; if (v !== null && v !== undefined) x[c.key] = String(v); }); return x; };
    setForms({ midterm: f('midterm'), finals: f('finals') });
  }, [d, sim]);

  if (!d) return <div className="animate-pulse h-64 bg-white rounded-2xl" />;
  const weights: Weights = { attendance: d.config.attendance, quiz: d.config.quiz, participation: d.config.participation, exam: d.config.exam };
  const simResult = (p: 'midterm' | 'finals') => { const e: any = {}; COMPONENTS.forEach((c) => { e[c.key] = parseScore(forms[p][c.key]).value; }); return computePeriod(e, weights); };
  const m = sim ? simResult('midterm') : d.midterm, f = sim ? simResult('finals') : d.finals;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-plmun-green/60">{sim ? '🧪 Simulation only — nothing here changes your official grade.' : 'Official grades (view only).'}</p>
        <button onClick={() => setSim(!sim)} className="text-sm font-semibold px-4 py-2 rounded-xl border border-plmun-green/20 text-plmun-green hover:bg-plmun-green-pale">{sim ? '← Back to official grades' : '🧪 Try “what if” scores'}</button>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        {(['midterm', 'finals'] as const).map((p) => (
          <PeriodCard key={p + String(sim)} title={p === 'midterm' ? 'Midterm' : 'Finals'} weights={weights} passing={d.config.passing}
            form={sim ? forms[p] : (() => { const x = emptyForm(); COMPONENTS.forEach((c) => { const v = d.effective[p][c.key]; if (v !== null && v !== undefined) x[c.key] = String(v); }); return x; })()}
            auto={{}} source={d.source[p]} editable={sim} onChange={(k, v) => setForms({ ...forms, [p]: { ...forms[p], [k]: v } })} />
        ))}
      </div>
      <GeneralSummary midterm={m} finals={f} formula={{ midterm: d.config.midterm, finals: d.config.finals }} passing={d.config.passing} />
    </div>
  );
};

// ------------------------------------------------------------
// Page
// ------------------------------------------------------------
const GradeCalculatorPage: React.FC = () => {
  const { user } = useAuthStore();
  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';
  const readOnly = user?.role === 'admin'; // Dean: view-only
  const [params, setParams] = useSearchParams();
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [classroomId, setClassroomId] = useState(params.get('classroomId') || '');
  const [tab, setTab] = useState<'students' | 'summary' | 'weights'>('students');
  const [summary, setSummary] = useState<any>(null);
  const [studentId, setStudentId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    classroomAPI.getAll().then((r) => {
      const list = r.data.data; setClassrooms(list);
      if (!classroomId && list.length) setClassroomId(list[0].id);
    }).catch((e) => toast.error(errMsg(e, 'Failed to load classes'))).finally(() => setLoading(false));
    // eslint-disable-next-line
  }, []);

  const loadSummary = useCallback(async () => {
    if (!isTeacher || !classroomId) return;
    try { const r = await gradeAPI.classroom(classroomId); setSummary(r.data.data); }
    catch (e) { toast.error(errMsg(e, 'Failed to load class grades')); }
  }, [classroomId, isTeacher]);
  useEffect(() => { setSummary(null); setStudentId(''); loadSummary(); }, [loadSummary]);

  const pick = (id: string) => { setClassroomId(id); setParams(id ? { classroomId: id } : {}); };
  const tabCls = (t: string) => `px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap ${tab === t ? 'bg-white shadow text-plmun-green' : 'text-gray-500'}`;
  const cfg = summary?.config;
  const dist = useMemo(() => summary?.students || [], [summary]);

  if (loading) return <div className="animate-pulse h-40 bg-white rounded-2xl" />;
  if (!classrooms.length) return <div className="bg-white rounded-2xl p-12 text-center border border-plmun-green/10 text-plmun-green/50">{readOnly ? 'No teacher has created a classroom yet.' : isTeacher ? 'Create a classroom first.' : 'Join a classroom to see your grades.'}</div>;

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-plmun-green">🧮 Grade Calculator</h1><p className="text-sm text-plmun-green/50">Attendance 10% · Quiz 30% · Participation 20% · Exam 40% by default — computed separately for Midterm and Finals.</p></div>
        <select value={classroomId} onChange={(e) => pick(e.target.value)} className="rounded-xl border-2 border-plmun-green/15 px-3 py-2 bg-white text-sm font-medium">
          {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}{readOnly && c.teacher_first_name ? ` — ${c.teacher_first_name} ${c.teacher_last_name}` : ''}</option>)}
        </select>
      </div>

      {!isTeacher ? <StudentView classroomId={classroomId} /> : (
        <>
          <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit max-w-full overflow-x-auto">
            <button className={tabCls('students')} onClick={() => setTab('students')}>Student grades</button>
            <button className={tabCls('summary')} onClick={() => setTab('summary')}>Class summary</button>
            <button className={tabCls('weights')} onClick={() => setTab('weights')}>Grading weights</button>
          </div>

          {tab === 'students' && (
            <div className="space-y-4">
              <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full sm:w-80 rounded-xl border-2 border-plmun-green/15 px-3 py-2 bg-white text-sm">
                <option value="">Select a student…</option>
                {dist.map((s: any) => <option key={s.studentId} value={s.studentId}>{s.name}</option>)}
              </select>
              {studentId ? <StudentEditor classroomId={classroomId} studentId={studentId} onSaved={loadSummary} readOnly={readOnly} /> : <p className="text-sm text-plmun-green/40 bg-white rounded-2xl p-10 text-center border border-plmun-green/10">{readOnly ? 'Choose a student to view their grades.' : 'Choose a student to enter or edit their grades.'}</p>}
            </div>
          )}

          {tab === 'summary' && (summary ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[['Students', summary.stats.students], ['Graded (overall)', summary.stats.gradedStudents], ['Class average', summary.stats.classAverage ?? '—'], ['Passing / Failing', `${summary.stats.passing} / ${summary.stats.failing}`]].map(([l, v]) => (
                  <div key={String(l)} className="bg-white rounded-2xl border border-plmun-green/10 p-4"><p className="text-xs text-plmun-green/50">{l}</p><p className="text-2xl font-extrabold text-plmun-green">{v}</p></div>
                ))}
              </div>
              <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-plmun-green/50 border-b border-plmun-green/10"><th className="p-3">Student</th><th className="text-right">Midterm</th><th className="text-right">Finals</th><th className="text-right">Overall ({cfg.midterm}/{cfg.finals})</th><th className="p-3">Standing</th></tr></thead>
                  <tbody>
                    {summary.students.map((s: any) => (
                      <tr key={s.studentId} className="border-b border-plmun-green/5 hover:bg-plmun-green-pale/50 cursor-pointer" onClick={() => { setStudentId(s.studentId); setTab('students'); }}>
                        <td className="p-3 font-semibold text-plmun-green">{s.name}</td>
                        <td className="text-right">{s.midterm ?? <span className="text-gray-300">—</span>}</td>
                        <td className="text-right">{s.finals ?? <span className="text-gray-300">—</span>}</td>
                        <td className="text-right font-bold">{s.overall ?? <span className="text-gray-300">—</span>}</td>
                        <td className="p-3"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${labelColor(s.overall)}`}>{s.standing}</span></td>
                      </tr>
                    ))}
                    {!summary.students.length && <tr><td colSpan={5} className="p-8 text-center text-plmun-green/40">No enrolled students.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          ) : <div className="animate-pulse h-40 bg-white rounded-2xl" />)}

          {tab === 'weights' && (cfg ? <WeightsEditor classroomId={classroomId} config={cfg} onSaved={loadSummary} readOnly={readOnly} /> : <div className="animate-pulse h-40 bg-white rounded-2xl" />)}
        </>
      )}
    </div>
  );
};
export default GradeCalculatorPage;
