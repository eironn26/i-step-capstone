import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { assessmentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { GuardedInput, GuardedTextarea } from '../../components/assessment/GuardedFields';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const fieldCls = 'w-full rounded-xl border-2 border-plmun-green/15 focus:border-plmun-gold outline-none px-4 py-3 text-sm text-plmun-green bg-white';

const TakeAssessmentPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, { optionId?: string; text?: string }>>({});
  const [submitting, setSubmitting] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const submittedRef = useRef(false);
  const lastLog = useRef(0);

  useEffect(() => {
    assessmentAPI.start(quizId!).then((r) => {
      const d = r.data.data;
      setData(d);
      if (d.quiz.timeLimitSeconds) {
        const used = Math.floor((Date.now() - new Date(d.attempt.startedAt).getTime()) / 1000);
        setLeft(Math.max(0, d.quiz.timeLimitSeconds - used));
      }
    }).catch((e) => setError(errMsg(e, 'Could not start this assessment')));
  }, [quizId]);

  const submit = useCallback(async (auto = false) => {
    if (!data || submittedRef.current) return;
    submittedRef.current = true; setSubmitting(true);
    try {
      const payload = data.questions.map((q: any) => ({ questionId: q.id, optionId: answers[q.id]?.optionId, text: answers[q.id]?.text }));
      await assessmentAPI.submit(data.attempt.id, payload);
      toast.success(auto ? 'Time is up — your answers were submitted.' : 'Submitted!');
      navigate(`/assessments/attempts/${data.attempt.id}/result`, { replace: true });
    } catch (e) {
      submittedRef.current = false;
      toast.error(errMsg(e, 'Submission failed. Please try again.'));
    } finally { setSubmitting(false); }
  }, [data, answers, navigate]);

  // countdown
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) { submit(true); return; }
    const t = setTimeout(() => setLeft((x) => (x === null ? x : x - 1)), 1000);
    return () => clearTimeout(t);
  }, [left, submit]);

  // warn before leaving mid-attempt
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const logPaste = (qid: string) => {
    const now = Date.now();
    if (now - lastLog.current < 2000 || !data) return; // don't spam the server
    lastLog.current = now;
    assessmentAPI.logPaste(data.attempt.id, qid).catch(() => {});
  };

  if (error) return (
    <div className="max-w-xl mx-auto mt-16 bg-white rounded-2xl border border-plmun-green/10 p-8 text-center">
      <p className="text-4xl mb-2">🔒</p><p className="text-plmun-green font-semibold">{error}</p>
      <button onClick={() => navigate(-1)} className="mt-4 text-sm text-plmun-gold-dark underline">Go back</button>
    </div>
  );
  if (!data) return <div className="max-w-3xl mx-auto animate-pulse space-y-3 mt-6"><div className="h-20 bg-white rounded-2xl" /><div className="h-48 bg-white rounded-2xl" /></div>;

  const answered = data.questions.filter((q: any) => answers[q.id]?.optionId || (answers[q.id]?.text || '').trim()).length;
  const total = data.questions.length;

  const confirmSubmit = () => {
    const un = total - answered;
    if (un > 0 && !window.confirm(`You have ${un} unanswered question${un > 1 ? 's' : ''}. Submit anyway?`)) return;
    submit(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 pb-16">
      <div className="sticky top-0 z-20 bg-plmun-green text-white rounded-2xl px-5 py-3 shadow-lg flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold truncate">{data.quiz.assessmentType === 'exam' ? '📘 Exam' : '🎯 Quiz'}: {data.quiz.title}</p>
          <p className="text-xs text-white/70">{answered}/{total} answered · Attempt {data.attempt.attemptNo}</p>
        </div>
        {left !== null && <div className={`font-mono font-bold text-lg px-3 py-1 rounded-xl ${left < 60 ? 'bg-red-500 animate-pulse' : 'bg-white/15'}`}>⏱ {fmt(left)}</div>}
      </div>

      <div className="text-xs text-plmun-green/60 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2">
        ✍️ Answer in your own words. Pasting text into answer fields is blocked on this page.
      </div>

      {data.questions.map((q: any, i: number) => (
        <div key={q.id} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <p className="text-xs text-plmun-green/40 mb-1">Question {i + 1} of {total} · {q.points} pts</p>
          <p className="font-semibold text-plmun-green mb-3 whitespace-pre-wrap">{q.text}</p>
          {q.imageUrl && <img src={q.imageUrl} alt="" className="max-h-60 rounded-xl mb-3" />}

          {q.options.length > 0 && (
            <div className="space-y-2">
              {q.options.map((o: any) => {
                const sel = answers[q.id]?.optionId === o.id;
                return (
                  <label key={o.id} className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 cursor-pointer transition-colors ${sel ? 'border-plmun-gold bg-plmun-gold/10' : 'border-plmun-green/10 hover:border-plmun-green/30'}`}>
                    <input type="radio" name={q.id} checked={sel} onChange={() => setAnswers({ ...answers, [q.id]: { optionId: o.id } })} className="accent-plmun-green" />
                    <span className="text-sm text-plmun-green">{o.text}</span>
                  </label>
                );
              })}
            </div>
          )}

          {q.type === 'short_answer' && (
            <GuardedInput className={fieldCls} placeholder="Type your answer…" value={answers[q.id]?.text || ''} maxLength={500}
              onChange={(e) => setAnswers({ ...answers, [q.id]: { text: e.target.value } })} onPasteBlocked={() => logPaste(q.id)} />
          )}
          {q.type === 'essay' && (
            <GuardedTextarea className={`${fieldCls} min-h-[160px]`} placeholder="Write your answer…" value={answers[q.id]?.text || ''} maxLength={10000}
              onChange={(e) => setAnswers({ ...answers, [q.id]: { text: e.target.value } })} onPasteBlocked={() => logPaste(q.id)} />
          )}
        </div>
      ))}

      <div className="flex justify-end">
        <button disabled={submitting} onClick={confirmSubmit} className="bg-plmun-gold hover:bg-plmun-gold-dark text-plmun-green font-bold px-8 py-3 rounded-xl disabled:opacity-50">
          {submitting ? 'Submitting…' : 'Submit'}
        </button>
      </div>
    </div>
  );
};
export default TakeAssessmentPage;
