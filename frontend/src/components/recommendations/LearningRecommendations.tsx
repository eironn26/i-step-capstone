import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Line, LineChart, ResponsiveContainer, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { studentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { labelColor, barColor } from '../../utils/grading';
import ProgressBar from '../shared/ProgressBar';

const ICON: Record<string, string> = { lesson: '📘', video: '🎬', reading: '📖', activity: '🧩', practice: '🎯', retake: '🔁', review_questions: '❓', teacher: '👩‍🏫' };

/** Personalised, data-driven improvement section for the student dashboard. */
const LearningRecommendations: React.FC = () => {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState<Set<string>>(new Set());

  const load = useCallback(() => studentAPI.myRecommendations().then((r) => { setD(r.data.data); setDone(new Set(r.data.data.completedResourceIds)); setError(''); })
    .catch((e) => setError(errMsg(e, 'Could not load your recommendations'))), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (id: string) => {
    const next = !done.has(id);
    try { await studentAPI.completeMaterial(id, next); setDone((s) => { const n = new Set(s); if (next) n.add(id); else n.delete(id); return n; }); load(); }
    catch (e) { toast.error(errMsg(e, 'Could not update')); }
  };
  const setRec = async (id: string, status: string) => { try { await studentAPI.updateRecommendation(id, { status }); load(); } catch (e) { toast.error(errMsg(e)); } };

  if (error) return <div className="bg-white rounded-2xl border border-plmun-green/10 p-5 text-sm text-red-600">{error} <button onClick={load} className="underline ml-2">Retry</button></div>;
  if (!d) return <div className="animate-pulse h-40 bg-white rounded-2xl" />;

  const hasData = d.performance.some((p: any) => p.percent !== null);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-plmun-green">🎯 My Learning Plan</h2>
        <Link to="/my-progress" className="text-sm font-semibold text-plmun-gold-dark hover:underline">Full progress report →</Link>
      </div>

      {!hasData ? (
        <div className="bg-white rounded-2xl border border-plmun-green/10 p-8 text-center text-sm text-plmun-green/50">
          <p className="text-3xl mb-2">🌱</p>Your personalised recommendations will appear here once you have quiz, exam, assignment, attendance or participation results.
        </div>
      ) : (
        <>
          <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
            <h3 className="font-bold text-plmun-green mb-3">Student Performance Analysis</h3>
            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
              {d.performance.filter((p: any) => p.percent !== null).map((p: any) => (
                <div key={p.key}><div className="flex justify-between text-sm"><span className="text-plmun-green">{p.label}: <b>{p.percent}%</b></span><span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${labelColor(p.percent)}`}>{p.status}</span></div><ProgressBar value={p.percent} /></div>
              ))}
            </div>
          </div>

          {d.insights.length > 0 && (
            <div className="space-y-2">
              {d.insights.map((i: any) => (
                <div key={i.key} className={`rounded-xl px-4 py-3 text-sm flex gap-2 ${i.type === 'strength' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-900 border border-amber-200'}`}>
                  <span>{i.type === 'strength' ? '🌟' : '📈'}</span><span>{i.message}</span></div>
              ))}
            </div>
          )}
        </>
      )}

      {d.weakTopics.map((w: any) => (
        <div key={w.key} className="bg-white rounded-2xl shadow-sm border-2 border-red-100 p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div><p className="text-xs text-plmun-green/40">Learning Recommendation · {w.classroomName}</p><h3 className="font-bold text-plmun-green text-lg">Topic: {w.topic}</h3></div>
            <div className="text-right"><span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-100 text-red-700">Status: {w.status}</span><p className="text-[11px] text-plmun-green/50 mt-1">{w.accuracy}% correct on {w.answered} questions</p></div>
          </div>
          <p className="text-sm font-semibold text-plmun-green mt-3 mb-1">Suggested actions</p>
          <ul className="space-y-1.5">
            {w.actions.map((a: any, i: number) => (
              <li key={i} className="flex items-start gap-2 text-sm text-plmun-green/80">
                <span>{ICON[a.type] || '•'}</span>
                <span className="flex-1">
                  {a.type === 'practice' ? <Link to={`/assessments/${a.quizId}/take`} className="text-blue-600 underline">{a.text}</Link>
                    : a.type === 'retake' ? <Link to={`/assessments/${a.quizId}/take`} className="text-blue-600 underline">{a.text}</Link>
                      : a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{a.text}{a.suggested && ' ↗'}</a> : a.text}
                  {a.suggested && <span className="ml-1 text-[10px] text-plmun-green/40">(search suggestion)</span>}
                  {a.type === 'practice' && a.done && <span className="ml-1 text-emerald-600">✅ taken</span>}
                </span>
                {a.resourceId && <label className="text-xs text-plmun-green/60 flex items-center gap-1 whitespace-nowrap cursor-pointer"><input type="checkbox" checked={done.has(a.resourceId)} onChange={() => toggle(a.resourceId)} /> Done</label>}
              </li>
            ))}
          </ul>
        </div>
      ))}

      {d.teacherRecommendations.length > 0 && (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <h3 className="font-bold text-plmun-green mb-2">👩‍🏫 From your teacher</h3>
          <div className="space-y-2">{d.teacherRecommendations.map((r: any) => (
            <div key={r.id} className="bg-plmun-green-pale rounded-xl p-3 flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">{r.topic && <p className="text-xs font-semibold text-plmun-gold-dark">{r.topic}</p>}<p className="text-sm text-plmun-green whitespace-pre-wrap">{r.message}</p>
                {r.materialTitle && <p className="text-xs mt-1">📎 {r.materialUrl ? <a className="text-blue-600 underline" target="_blank" rel="noopener noreferrer" href={r.materialUrl}>{r.materialTitle}</a> : r.materialTitle}</p>}
                {r.practiceQuizId && <p className="text-xs mt-0.5">🎯 <Link className="text-blue-600 underline" to={`/assessments/${r.practiceQuizId}/take`}>{r.practiceQuizTitle || 'Practice quiz'}</Link></p>}</div>
              <div className="text-xs space-x-2 whitespace-nowrap">
                {r.status === 'completed' ? <span className="text-emerald-600 font-semibold">✅ Done</span> : <>
                  {r.status === 'pending' && <button onClick={() => setRec(r.id, 'in_progress')} className="text-blue-600 hover:underline">Start</button>}
                  <button onClick={() => setRec(r.id, 'completed')} className="text-emerald-600 hover:underline">Mark done</button></>}
              </div>
            </div>))}</div>
        </div>
      )}

      {(d.progress.total > 0 || d.topicProgress.length > 0) && (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <h3 className="font-bold text-plmun-green mb-3">📊 Progress Tracker</h3>
          {d.progress.total > 0 && <div className="mb-4"><div className="flex justify-between text-sm mb-1"><span>Recommended actions completed</span><b>{d.progress.completed}/{d.progress.total}</b></div><ProgressBar value={d.progress.percent} height={10} color="#c9a84c" /></div>}
          <div className="grid sm:grid-cols-2 gap-3">
            {d.topicProgress.map((t: any) => (
              <div key={t.topic + t.classroomId} className="rounded-xl border border-plmun-green/10 p-3 flex items-center gap-3">
                <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-plmun-green truncate">{t.topic}</p>
                  <p className="text-xs"><span style={{ color: barColor(t.accuracy) }} className="font-bold">{t.accuracy}%</span>{' '}
                    <span className={t.trend === 'improving' ? 'text-emerald-600' : t.trend === 'declining' ? 'text-red-600' : 'text-plmun-green/50'}>{t.trend === 'improving' ? `▲ Improving (+${t.change})` : t.trend === 'declining' ? `▼ Declining (${t.change})` : t.trend === 'steady' ? '▬ Steady' : 'First result'}</span></p></div>
                {t.history.length > 1 && <div className="w-20 h-8"><ResponsiveContainer width="100%" height="100%"><LineChart data={t.history}><YAxis hide domain={[0, 100]} /><Line type="monotone" dataKey="accuracy" stroke={barColor(t.accuracy)} strokeWidth={2} dot={false} isAnimationActive={false} /></LineChart></ResponsiveContainer></div>}
              </div>))}
          </div>
        </div>
      )}
    </div>
  );
};
export default LearningRecommendations;
