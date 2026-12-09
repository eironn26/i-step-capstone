import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { studentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ProgressReportView from '../../components/reports/ProgressReportView';
import ProgressBar from '../../components/shared/ProgressBar';
import { barColor, labelColor, performanceLabel } from '../../utils/grading';
import { useAuthStore } from '../../context/authStore';

const avg = (a: (number | null)[]) => { const v = a.filter((x): x is number => x !== null && x !== undefined); return v.length ? Math.round((v.reduce((n, x) => n + x, 0) / v.length) * 100) / 100 : null; };

const StudentProfilePage: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const [params, setParams] = useSearchParams();
  const classroomId = params.get('classroomId') || '';
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'overview' | 'report'>('overview');
  const isDean = useAuthStore((st) => st.user?.role === 'admin'); // Dean: view-only

  const load = useCallback(() => studentAPI.report(studentId!, classroomId || undefined).then((r) => { setReport(r.data.data); setError(''); })
    .catch((e) => setError(errMsg(e, 'Could not load this student'))), [studentId, classroomId]);
  useEffect(() => { setReport(null); load(); }, [load]);

  const print = () => { setTab('report'); toast('Choose “Save as PDF” as the destination in the print dialog.', { icon: '🖨️' }); setTimeout(() => window.print(), 350); };

  if (error) return <div className="max-w-xl mx-auto mt-16 bg-white rounded-2xl border border-plmun-green/10 p-8 text-center"><p className="text-4xl mb-2">🔒</p><p className="text-plmun-green">{error}</p><Link to="/students" className="text-sm text-plmun-gold-dark underline mt-3 inline-block">Back to students</Link></div>;
  if (!report) return <div className="max-w-5xl mx-auto animate-pulse space-y-3"><div className="h-24 bg-white rounded-2xl" /><div className="h-64 bg-white rounded-2xl" /></div>;

  const s = report.summary;
  const indicators = [
    { label: 'Attendance', v: s.attendancePercent },
    { label: 'Quizzes', v: report.quizAverage },
    { label: 'Exams', v: report.examAverage },
    { label: 'Assignments', v: avg(report.assignments.map((a: any) => a.percent)) },
    { label: 'Class participation', v: avg(report.participation.map((p: any) => p.average)) },
  ];
  const tabCls = (t: string) => `px-4 py-2 rounded-lg text-sm font-medium ${tab === t ? 'bg-white shadow text-plmun-green' : 'text-gray-500'}`;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div><Link to="/students" className="text-sm text-plmun-green/60 hover:text-plmun-green">← All students</Link>
          <h1 className="text-2xl font-bold text-plmun-green">{report.student.name}</h1></div>
        <div className="flex flex-wrap gap-2 items-center">
          {report.subjects.length > 1 || classroomId ? (
            <select value={classroomId} onChange={(e) => setParams(e.target.value ? { classroomId: e.target.value } : {})} className="rounded-xl border-2 border-plmun-green/15 px-3 py-2 text-sm bg-white">
              <option value="">{isDean ? 'All classes' : 'All my classes'}</option>{report.subjects.map((x: any) => <option key={x.classroomId} value={x.classroomId}>{x.name}</option>)}
            </select>
          ) : null}
          <Link to={`/grades?classroomId=${classroomId || report.subjects[0]?.classroomId || ''}`} className="text-sm font-semibold px-4 py-2 rounded-xl border border-plmun-green/20 text-plmun-green hover:bg-plmun-green-pale">🧮 Grades</Link>
          <button onClick={print} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-gold text-plmun-green hover:bg-plmun-gold-dark">🖨️ Print / Export PDF</button>
        </div>
      </div>

      <div className="no-print flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        <button className={tabCls('overview')} onClick={() => setTab('overview')}>Academic profile</button>
        <button className={tabCls('report')} onClick={() => setTab('report')}>Student Progress Report</button>
      </div>

      {isDean && (
        <div className="no-print rounded-xl border border-plmun-gold/30 bg-plmun-gold/10 px-4 py-2 text-sm text-plmun-green">
          👁️ View-only. Recommendations and grade changes are made by the student’s teachers.
        </div>
      )}

      {tab === 'overview' ? (
        <div className="space-y-4 no-print">
          {isDean && (
            <div className="bg-white rounded-2xl border border-plmun-green/10 p-5">
              <h3 className="font-bold text-plmun-green mb-2">Assigned teachers & subjects</h3>
              {report.subjects.length === 0 ? <p className="text-sm text-plmun-green/40">Not enrolled in any class.</p> : (
                <div className="grid sm:grid-cols-2 gap-2">
                  {report.subjects.map((x: any) => (
                    <Link key={x.classroomId} to={`/classrooms/${x.classroomId}`} className="rounded-xl border border-plmun-green/10 hover:border-plmun-gold p-3 block">
                      <p className="font-semibold text-sm text-plmun-green">{x.name}{x.subject ? ` · ${x.subject}` : ''}</p>
                      <p className="text-xs text-plmun-green/50">👩‍🏫 {x.teacherName}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
          {report.intervention.needsSupport && (
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-4"><p className="font-bold text-red-700">⚠️ Needs additional academic support</p>
              <ul className="text-sm text-red-800 list-disc pl-5">{report.intervention.reasons.map((x: string) => <li key={x}>{x}</li>)}</ul>
              <button onClick={() => setTab('report')} className="mt-2 text-sm font-semibold text-red-700 underline">{isDean ? 'Open the full progress report →' : 'Open progress report & add recommendations →'}</button></div>
          )}
          <div className="bg-white rounded-2xl border border-plmun-green/10 p-5 grid md:grid-cols-3 gap-5">
            <div className="text-center"><p className="text-xs text-plmun-green/50">Overall performance</p><p className="text-5xl font-extrabold" style={{ color: barColor(s.performance) }}>{s.performance ?? '—'}{s.performance !== null && <span className="text-2xl">%</span>}</p>
              <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${labelColor(s.performance)}`}>{performanceLabel(s.performance)}</span></div>
            <div className="md:col-span-2 space-y-2">{indicators.map((i) => <div key={i.label}><div className="flex justify-between text-xs text-plmun-green/70"><span>{i.label}</span><span className={`px-1.5 rounded ${labelColor(i.v)}`}>{performanceLabel(i.v)}</span></div><ProgressBar value={i.v} showLabel /></div>)}</div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[['📝 Assignments', `${s.counts.assignmentsSubmitted} submitted · ${s.counts.assignmentsPending} pending · ${s.counts.assignmentsLate} late · ${s.counts.assignmentsMissing} missing`],
              ['🎯 Quizzes', `${s.counts.quizzesCompleted} completed · ${s.counts.quizzesPending} pending`],
              ['📘 Exams', `${s.counts.examsCompleted} completed · ${s.counts.examsPending} pending`],
              ['🧩 Activities', `${s.counts.activitiesCompleted} completed · ${s.counts.activitiesMissed} missed`]].map(([t, v]) => (
              <div key={t} className="bg-white rounded-2xl border border-plmun-green/10 p-4"><p className="font-semibold text-plmun-green text-sm">{t}</p><p className="text-xs text-plmun-green/60 mt-1">{v}</p></div>))}
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-plmun-green/10 p-5"><h3 className="font-bold text-emerald-700 mb-2">💪 Doing well</h3>
              <ul className="text-sm space-y-1">{report.strengths.subject && <li>Strongest subject: <b>{report.strengths.subject.name}</b></li>}{report.strengths.components.map((x: any) => <li key={x.key}>{x.label}: {x.percent}%</li>)}{report.strengths.topics.map((t: any) => <li key={t.topic}>{t.topic}: {t.accuracy}%</li>)}</ul>
              {!report.strengths.subject && !report.strengths.components.length && !report.strengths.topics.length && <p className="text-sm text-plmun-green/40">Not enough data yet.</p>}</div>
            <div className="bg-white rounded-2xl border border-plmun-green/10 p-5"><h3 className="font-bold text-red-700 mb-2">📌 Needs support</h3>
              <ul className="text-sm space-y-1">{report.weaknesses.components.map((x: any) => <li key={x.key}>{x.label}: {x.percent}%</li>)}{report.weaknesses.topics.map((t: any) => <li key={t.topic}>{t.topic}: {t.accuracy}%</li>)}</ul>
              {!report.weaknesses.components.length && !report.weaknesses.topics.length && <p className="text-sm text-plmun-green/40">Nothing flagged. 🎉</p>}</div>
          </div>
        </div>
      ) : (
        <div className="print-area">
          <fieldset disabled={isDean} className="min-w-0 border-0 p-0 m-0"><ProgressReportView report={report} mode="teacher" onChanged={load} /></fieldset>
        </div>
      )}
    </div>
  );
};
export default StudentProfilePage;
