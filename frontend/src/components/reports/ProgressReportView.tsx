import React, { useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { studentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { barColor, labelColor, performanceLabel } from '../../utils/grading';
import ProgressBar from '../shared/ProgressBar';
import Avatar from '../shared/Avatar';
import { Linkified } from '../../utils/linkify';

const Section: React.FC<{ n: number; title: string; children: React.ReactNode }> = ({ n, title, children }) => (
  <section className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 break-inside-avoid">
    <h2 className="font-bold text-plmun-green mb-3 flex items-center gap-2"><span className="w-6 h-6 rounded-full bg-plmun-green text-white text-xs flex items-center justify-center">{n}</span>{title}</h2>
    {children}
  </section>
);
const Chip: React.FC<{ cls: string; children: React.ReactNode }> = ({ cls, children }) => <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{children}</span>;
const stateChip: Record<string, string> = { graded: 'bg-emerald-100 text-emerald-700', submitted: 'bg-blue-100 text-blue-700', late: 'bg-amber-100 text-amber-700', missing: 'bg-red-100 text-red-700', pending: 'bg-gray-100 text-gray-600' };
const empty = (t: string) => <p className="text-sm text-plmun-green/40">{t}</p>;
const d = (x: any) => (x ? format(new Date(x), 'MMM d, yyyy') : '—');

interface Props { report: any; mode: 'teacher' | 'student'; onChanged?: () => void; }

const ProgressReportView: React.FC<Props> = ({ report: r, mode, onChanged }) => {
  const isTeacher = mode === 'teacher';
  const s = r.summary, c = s.counts;
  const [form, setForm] = useState({ classroomId: r.subjects[0]?.classroomId || '', topic: '', message: '', materialId: '', practiceQuizId: '' });
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const doneRes = new Set<string>(r.completedResourceIds || []);

  const addRec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.message.trim()) { toast.error('Write a recommendation first'); return; }
    setSaving(true);
    try {
      await studentAPI.addRecommendation(r.student.id, { ...form, materialId: form.materialId || undefined, practiceQuizId: form.practiceQuizId || undefined });
      toast.success('Recommendation sent to the student');
      setForm({ ...form, topic: '', message: '', materialId: '', practiceQuizId: '' });
      onChanged?.();
    } catch (err) { toast.error(errMsg(err, 'Failed to save recommendation')); } finally { setSaving(false); }
  };
  const delRec = async (id: string) => { if (!window.confirm('Delete this recommendation?')) return; try { await studentAPI.deleteRecommendation(id); toast.success('Deleted'); onChanged?.(); } catch (e) { toast.error(errMsg(e)); } };
  const saveEdit = async (id: string) => { try { await studentAPI.updateRecommendation(id, { message: editText }); setEditing(null); toast.success('Updated'); onChanged?.(); } catch (e) { toast.error(errMsg(e)); } };
  const setStatus = async (id: string, status: string) => { try { await studentAPI.updateRecommendation(id, { status }); toast.success('Status updated'); onChanged?.(); } catch (e) { toast.error(errMsg(e)); } };

  const assessBars = r.assessments.filter((a: any) => a.percent !== null).slice(0, 12).reverse().map((a: any) => ({ name: a.title.length > 14 ? `${a.title.slice(0, 13)}…` : a.title, percent: Number(a.percent), type: a.type }));
  const tl = r.history.timeline.map((t: any) => ({ date: format(new Date(t.at || Date.now()), 'MMM d'), percent: t.percent, title: t.title }));
  const inputCls = 'w-full text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none focus:border-plmun-gold bg-white';
  const inputs = (r.resources && form.classroomId) ? r : null;

  return (
    <div className="space-y-4">
      {/* Intervention banner */}
      {r.intervention.needsSupport && (
        <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-5 break-inside-avoid">
          <h2 className="font-bold text-red-700 mb-1">⚠️ {isTeacher ? 'Needs academic support' : 'Areas that need your attention'}</h2>
          <ul className="text-sm text-red-800 list-disc pl-5 space-y-0.5">{r.intervention.reasons.map((x: string) => <li key={x}>{x}</li>)}</ul>
          {r.intervention.poorAssessments.length > 0 && (
            <p className="text-sm text-red-800 mt-2"><b>Low scores:</b> {r.intervention.poorAssessments.map((p: any) => `${p.title} (${p.percent}%)`).join(', ')}</p>
          )}
        </div>
      )}

      {/* 1 student info + headline */}
      <Section n={1} title="Student Information">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar first={r.student.firstName} last={r.student.lastName} url={r.student.avatarUrl} size={56} />
          <div className="flex-1 min-w-[200px]">
            <p className="text-lg font-bold text-plmun-green">{r.student.name}</p>
            <p className="text-sm text-plmun-green/50">@{r.student.username} · {r.student.email}</p>
            <p className="text-xs text-plmun-green/40">Report generated {format(new Date(r.generatedAt), 'MMM d, yyyy h:mm a')}</p>
          </div>
          <div className="text-center"><p className="text-xs text-plmun-green/50">Current performance</p>
            <p className="text-3xl font-extrabold" style={{ color: barColor(s.performance) }}>{s.performance === null ? '—' : `${s.performance}%`}</p>
            <Chip cls={labelColor(s.performance)}>{s.label}</Chip></div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4 text-center">
          {[['Submitted', c.assignmentsSubmitted, 'bg-blue-50 text-blue-700'], ['Pending', c.assignmentsPending, 'bg-gray-50 text-gray-700'], ['Late', c.assignmentsLate, 'bg-amber-50 text-amber-700'], ['Missing', c.assignmentsMissing, 'bg-red-50 text-red-700'],
            ['Quizzes done', c.quizzesCompleted, 'bg-emerald-50 text-emerald-700'], ['Quizzes pending', c.quizzesPending, 'bg-gray-50 text-gray-700'], ['Activities done', c.activitiesCompleted, 'bg-emerald-50 text-emerald-700'], ['Activities missed', c.activitiesMissed, 'bg-red-50 text-red-700']].map(([l, v, cls]) => (
            <div key={String(l)} className={`rounded-xl py-2 ${cls}`}><p className="text-xl font-bold">{v}</p><p className="text-[11px]">{l}</p></div>
          ))}
        </div>
      </Section>

      {/* 2 subjects */}
      <Section n={2} title="Enrolled Subjects">
        {r.subjects.length ? <div className="grid sm:grid-cols-2 gap-2">{r.subjects.map((x: any) => {
          const st = s.standing.find((y: any) => y.classroomName === x.name);
          return <div key={x.classroomId} className="rounded-xl border border-plmun-green/10 p-3 flex items-center justify-between gap-2">
            <div><p className="font-semibold text-sm text-plmun-green">{x.name}</p><p className="text-xs text-plmun-green/40">{x.subject || '—'} · {x.teacherName}</p></div>
            {st && <div className="text-right"><p className="text-sm font-bold" style={{ color: barColor(st.performance) }}>{st.performance ?? '—'}</p><p className="text-[10px] text-plmun-green/50">{st.standing}</p></div>}
          </div>;
        })}</div> : empty('Not enrolled in any subjects.')}
      </Section>

      {/* 3 attendance */}
      <Section n={3} title="Attendance Summary">
        {r.attendance.length ? <div className="space-y-3">{r.attendance.map((a: any) => (
          <div key={a.classroomId}>
            <div className="flex justify-between text-sm"><span className="font-medium text-plmun-green">{a.classroomName}</span><span className="text-xs text-plmun-green/50">Present {a.present} · Late {a.late} · Absent {a.absent} · Excused {a.excused}</span></div>
            <ProgressBar value={a.percent} showLabel />
          </div>))}
          <p className="text-[11px] text-plmun-green/40">Present = 1, Late = 0.5, Absent = 0, Excused not counted.</p></div> : empty('No attendance recorded.')}
      </Section>

      {/* 4 quizzes & exams */}
      <Section n={4} title="Quiz and Examination Performance">
        <div className="flex gap-6 text-sm mb-3"><span>Quiz average: <b>{r.quizAverage ?? '—'}{r.quizAverage !== null && '%'}</b></span><span>Exam average: <b>{r.examAverage ?? '—'}{r.examAverage !== null && '%'}</b></span></div>
        {assessBars.length > 0 && (
          <div className="h-56 mb-3"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={assessBars}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis domain={[0, 100]} tick={{ fontSize: 10 }} /><Tooltip /><ReferenceLine y={75} stroke="#dc2626" strokeDasharray="4 4" />
              <Bar dataKey="percent" isAnimationActive={false}>{assessBars.map((b: any, i: number) => <Cell key={i} fill={barColor(b.percent)} />)}</Bar></BarChart></ResponsiveContainer></div>
        )}
        {r.assessments.length ? (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-[11px] uppercase text-plmun-green/40"><th className="pb-1">Assessment</th><th>Subject</th><th>Type</th><th>Period</th><th className="text-right">Score</th><th className="text-right">Date</th></tr></thead>
            <tbody>{r.assessments.map((a: any) => (
              <tr key={`${a.quizId}`} className="border-t border-plmun-green/5"><td className="py-1.5 font-medium text-plmun-green">{a.title}{a.isPractice && <span className="ml-1 text-[10px] text-plmun-green/40">(practice)</span>}</td><td className="text-plmun-green/60">{a.classroomName}</td><td className="capitalize">{a.type}</td><td className="capitalize">{a.period}</td>
                <td className="text-right"><Chip cls={labelColor(a.percent)}>{a.percent === null ? '—' : `${a.percent}%`}</Chip></td><td className="text-right text-xs text-plmun-green/50">{d(a.at)}</td></tr>))}</tbody></table></div>
        ) : empty('No quizzes or exams completed yet.')}
        {r.pendingAssessments.length > 0 && <p className="text-xs text-plmun-green/60 mt-3"><b>Not yet taken:</b> {r.pendingAssessments.map((p: any) => `${p.title}${p.state === 'missed' ? ' (missed)' : ''}`).join(', ')}</p>}
      </Section>

      {/* 5 assignments */}
      <Section n={5} title="Assignment Submission Records">
        {r.assignments.length || r.activities.length ? (
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-[11px] uppercase text-plmun-green/40"><th className="pb-1">Title</th><th>Subject</th><th>Due</th><th>Submitted</th><th>Status</th><th className="text-right">Score</th></tr></thead>
            <tbody>{[...r.assignments, ...r.activities].map((a: any) => (
              <tr key={a.id} className="border-t border-plmun-green/5"><td className="py-1.5 font-medium text-plmun-green">{a.title}{a.activityType !== 'assignment' && <span className="ml-1 text-[10px] text-plmun-green/40">({a.activityType})</span>}</td><td className="text-plmun-green/60">{a.classroomName}</td><td className="text-xs">{d(a.dueDate)}</td><td className="text-xs">{d(a.submittedAt)}</td>
                <td><Chip cls={stateChip[a.state]}>{a.state === 'late' || (a.isLate && a.state === 'graded') ? `${a.state === 'graded' ? 'graded · ' : ''}late` : a.state}</Chip></td><td className="text-right">{a.score === null ? '—' : `${a.score}/${a.totalPoints}`}</td></tr>))}</tbody></table></div>
        ) : empty('No assignments posted yet.')}
      </Section>

      {/* 6 participation */}
      <Section n={6} title="Class Participation">
        {r.participation.some((p: any) => p.records.length) ? r.participation.map((p: any) => (
          <div key={p.classroomId} className="mb-2"><div className="flex justify-between text-sm"><span className="font-medium text-plmun-green">{p.classroomName}</span><span className="text-xs text-plmun-green/50">{p.records.length} record{p.records.length !== 1 && 's'}</span></div><ProgressBar value={p.average} showLabel /></div>
        )) : empty('No participation recorded yet.')}
      </Section>

      {/* 7 grades */}
      <Section n={7} title="Midterm and Finals Grades">
        {r.grades.length ? <div className="space-y-4">{r.grades.map((g: any) => (
          <div key={g.classroomId} className="rounded-xl border border-plmun-green/10 p-3">
            <div className="flex justify-between items-center mb-2"><p className="font-semibold text-plmun-green">{g.classroomName}</p><Chip cls={labelColor(g.overall.overall)}>{g.standing}</Chip></div>
            <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-plmun-green/40"><th>Component</th><th className="text-right">Weight</th><th className="text-right">Midterm</th><th className="text-right">Finals</th></tr></thead><tbody>
              {g.midterm.components.map((c: any, i: number) => (<tr key={c.key} className="border-t border-plmun-green/5"><td className="py-1">{c.label}</td><td className="text-right">{c.weight}%</td><td className="text-right">{c.score ?? '—'}</td><td className="text-right">{g.finals.components[i].score ?? '—'}</td></tr>))}
              <tr className="border-t-2 border-plmun-green/20 font-bold"><td className="py-1">Period grade</td><td /><td className="text-right">{g.midterm.complete ? g.midterm.total : '—'}</td><td className="text-right">{g.finals.complete ? g.finals.total : '—'}</td></tr>
            </tbody></table></div>
            <p className="text-sm mt-2"><b>Overall ({g.config.midterm}% Midterm + {g.config.finals}% Finals):</b> {g.overall.overall ?? <span className="text-plmun-green/40">Incomplete</span>}</p>
          </div>))}</div> : empty('No grades yet.')}
      </Section>

      {/* 8 + 9 */}
      <div className="grid md:grid-cols-2 gap-4">
        <Section n={8} title="Academic Strengths">
          <ul className="text-sm space-y-1.5">
            {r.strengths.subject && <li>🏆 Strongest subject: <b>{r.strengths.subject.name}</b> ({r.strengths.subject.performance}%)</li>}
            {r.strengths.components.map((x: any) => <li key={x.key}>✅ {x.label}: <b>{x.percent}%</b> ({x.status})</li>)}
            {r.strengths.topics.map((t: any) => <li key={t.topic + t.classroomId}>📗 Topic: <b>{t.topic}</b> ({t.accuracy}%)</li>)}
            {!r.strengths.subject && !r.strengths.components.length && !r.strengths.topics.length && empty('Not enough data yet.')}
          </ul>
        </Section>
        <Section n={9} title="Areas for Improvement">
          <ul className="text-sm space-y-1.5">
            {r.weaknesses.subject && <li>📉 Weakest subject: <b>{r.weaknesses.subject.name}</b> ({r.weaknesses.subject.performance}%)</li>}
            {r.weaknesses.components.map((x: any) => <li key={x.key}>⚠️ {x.label}: <b>{x.percent}%</b></li>)}
            {r.weaknesses.topics.map((t: any) => <li key={t.topic + t.classroomId}>📕 Topic: <b>{t.topic}</b> ({t.accuracy}%){t.missedQuestions.length > 0 && <span className="block text-xs text-plmun-green/50 pl-5">Missed: {t.missedQuestions.slice(0, 2).map((m: any) => m.text).join(' · ')}</span>}</li>)}
            {!r.weaknesses.subject && !r.weaknesses.components.length && !r.weaknesses.topics.length && empty('No weak areas detected. 🎉')}
          </ul>
        </Section>
      </div>

      {/* Suggested learning plan */}
      {r.intervention.weakTopics.length > 0 && (
        <Section n={9} title="Suggested lessons, materials & practice (from this student's results)">
          <div className="space-y-3">{r.intervention.weakTopics.map((w: any) => (
            <div key={w.key} className="rounded-xl border border-plmun-green/10 p-3">
              <p className="font-semibold text-plmun-green">{w.topic} <span className="text-xs font-normal text-plmun-green/50">· {w.classroomName} · {w.accuracy}%</span></p>
              <ul className="text-sm text-plmun-green/70 list-disc pl-5 mt-1">{w.actions.map((a: any, i: number) => <li key={i}>{a.url && !a.suggested ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{a.text}</a> : a.text}{a.done && ' ✅'}</li>)}</ul>
            </div>))}</div>
        </Section>
      )}

      {/* 10 recommendations */}
      <Section n={10} title="Teacher Recommendations">
        {r.teacherRecommendations.length ? <div className="space-y-2 mb-3">{r.teacherRecommendations.map((x: any) => (
          <div key={x.id} className="rounded-xl bg-plmun-green-pale p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {x.topic && <p className="text-xs font-semibold text-plmun-gold-dark">{x.topic}</p>}
                {editing === x.id ? (
                  <div className="space-y-2"><textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={2} className={inputCls} /><div className="flex gap-2"><button onClick={() => saveEdit(x.id)} className="text-xs bg-plmun-green text-white px-3 py-1 rounded-lg">Save</button><button onClick={() => setEditing(null)} className="text-xs text-plmun-green/60">Cancel</button></div></div>
                ) : <Linkified text={x.message} className="text-sm text-plmun-green" />}
                <p className="text-[11px] text-plmun-green/40 mt-1">{x.teacherName} · {d(x.createdAt)}</p>
                {x.materialTitle && <p className="text-xs mt-1">📎 {x.materialUrl ? <a href={x.materialUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{x.materialTitle}</a> : x.materialTitle}{x.materialId && doneRes.has(x.materialId) && <span className="ml-1 text-emerald-600">· student completed ✅</span>}</p>}
                {x.practiceQuizTitle && <p className="text-xs mt-0.5">🎯 Practice quiz: {x.practiceQuizTitle}</p>}
              </div>
              <div className="flex flex-col items-end gap-1 no-print">
                <Chip cls={x.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : x.status === 'in_progress' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}>{x.status.replace('_', ' ')}</Chip>
                {isTeacher ? <div className="text-[11px] space-x-2"><button onClick={() => { setEditing(x.id); setEditText(x.message); }} className="text-plmun-green/60 hover:underline">Edit</button><button onClick={() => delRec(x.id)} className="text-red-500 hover:underline">Delete</button></div>
                  : x.status !== 'completed' && <div className="text-[11px] space-x-2">{x.status === 'pending' && <button onClick={() => setStatus(x.id, 'in_progress')} className="text-blue-600 hover:underline">Start</button>}<button onClick={() => setStatus(x.id, 'completed')} className="text-emerald-600 hover:underline">Mark done</button></div>}
              </div>
            </div>
          </div>))}</div> : <div className="mb-3">{empty(isTeacher ? 'No recommendations yet.' : 'Your teacher has not left recommendations yet.')}</div>}
        {isTeacher && inputs && (
          <form onSubmit={addRec} className="no-print grid sm:grid-cols-2 gap-2 border-t border-plmun-green/10 pt-3">
            <select className={inputCls} value={form.classroomId} onChange={(e) => setForm({ ...form, classroomId: e.target.value, materialId: '', practiceQuizId: '' })}>{r.subjects.map((x: any) => <option key={x.classroomId} value={x.classroomId}>{x.name}</option>)}</select>
            <input className={inputCls} list="weak-topics" placeholder="Topic (optional)" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
            <datalist id="weak-topics">{r.weaknesses.topics.map((t: any) => <option key={t.topic + t.classroomId} value={t.topic} />)}</datalist>
            <select className={inputCls} value={form.materialId} onChange={(e) => setForm({ ...form, materialId: e.target.value })}><option value="">Attach a material (optional)</option>{r.resources.materials.filter((m: any) => m.classroomId === form.classroomId).map((m: any) => <option key={m.id} value={m.id}>{m.title}{m.topic ? ` — ${m.topic}` : ''}</option>)}</select>
            <select className={inputCls} value={form.practiceQuizId} onChange={(e) => setForm({ ...form, practiceQuizId: e.target.value })}><option value="">Attach a practice quiz (optional)</option>{r.resources.practiceQuizzes.filter((q: any) => q.classroomId === form.classroomId).map((q: any) => <option key={q.id} value={q.id}>{q.title}</option>)}</select>
            <textarea className={`${inputCls} sm:col-span-2`} rows={2} maxLength={2000} placeholder="Personal comment or recommendation for this student…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <button disabled={saving} className="sm:col-span-2 bg-plmun-green text-white font-semibold py-2 rounded-xl disabled:opacity-50">{saving ? 'Sending…' : 'Add recommendation'}</button>
          </form>
        )}
      </Section>

      {/* 11 history */}
      <Section n={11} title="Learning Progress History">
        {tl.length > 1 ? (
          <div className="h-56 mb-3"><ResponsiveContainer width="100%" height="100%"><LineChart data={tl}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="date" tick={{ fontSize: 10 }} /><YAxis domain={[0, 100]} tick={{ fontSize: 10 }} /><Tooltip /><Legend /><ReferenceLine y={75} stroke="#dc2626" strokeDasharray="4 4" /><Line type="monotone" dataKey="percent" name="Score %" stroke="#1a4a2e" strokeWidth={2} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>
        ) : empty('Complete more quizzes, exams and assignments to see a trend.')}
        {r.history.timeline.length > 0 && <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr className="text-left text-plmun-green/40"><th>Date</th><th>Activity</th><th>Subject</th><th className="text-right">Score</th><th className="text-right">Change</th></tr></thead><tbody>
          {[...r.history.timeline].reverse().slice(0, 15).map((t: any, i: number) => (<tr key={i} className="border-t border-plmun-green/5"><td className="py-1">{d(t.at)}</td><td>{t.title} <span className="text-plmun-green/40">({t.kind})</span></td><td>{t.classroomName}</td><td className="text-right">{t.percent}%</td>
            <td className={`text-right font-semibold ${t.change === null ? 'text-gray-300' : t.change > 0 ? 'text-emerald-600' : t.change < 0 ? 'text-red-600' : ''}`}>{t.change === null ? '—' : `${t.change > 0 ? '▲ +' : t.change < 0 ? '▼ ' : ''}${t.change}`}</td></tr>))}</tbody></table></div>}
        {r.history.periodShift.length > 0 && <div className="mt-3 text-sm">{r.history.periodShift.map((p: any) => <p key={p.classroomName}>{p.classroomName}: Midterm {p.midterm} → Finals {p.finals} <b className={p.change >= 0 ? 'text-emerald-600' : 'text-red-600'}>({p.change >= 0 ? '▲ +' : '▼ '}{p.change})</b></p>)}</div>}
        {r.history.gradeChanges.length > 0 && <div className="mt-3 text-xs text-plmun-green/60"><b>Grade record changes:</b> {r.history.gradeChanges.slice(-6).map((g: any) => `${d(g.at)} ${g.classroomName} ${g.period}: ${g.total ?? 'incomplete'}${g.change ? ` (${g.change > 0 ? '+' : ''}${g.change})` : ''}`).join(' · ')}</div>}
        {r.history.topicProgress.length > 0 && <div className="mt-3"><p className="text-xs font-semibold text-plmun-green mb-1">Topic trends</p><div className="flex flex-wrap gap-2">{r.history.topicProgress.map((t: any) => <Chip key={t.topic + t.classroomId} cls={t.trend === 'improving' ? 'bg-emerald-100 text-emerald-700' : t.trend === 'declining' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}>{t.topic}: {t.trend}{t.change !== null && ` (${t.change > 0 ? '+' : ''}${t.change})`}</Chip>)}</div></div>}
      </Section>
      {isTeacher && r.pasteAttempts > 0 && <p className="text-[11px] text-plmun-green/40 no-print">Blocked paste attempts across assessments: {r.pasteAttempts} (basic deterrent signal only).</p>}
      <p className="text-[11px] text-plmun-green/40 text-center">Generated from live LMS records · {performanceLabel(s.performance)}</p>
    </div>
  );
};
export default ProgressReportView;
