import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { assessmentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ResultView from '../../components/assessment/ResultView';
import { labelColor } from '../../utils/grading';

const AssessmentAttemptsPage: React.FC = () => {
  const { quizId } = useParams<{ quizId: string }>();
  const [data, setData] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => assessmentAPI.attempts(quizId!).then((r) => setData(r.data.data)).catch((e) => setError(errMsg(e, 'Could not load results'))), [quizId]);
  useEffect(() => { load(); }, [load]);

  const open = async (attemptId: string, studentName: string) => {
    try { const r = await assessmentAPI.review(attemptId); setReview({ ...r.data.data, attemptId, student: { name: studentName } }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    catch (e) { toast.error(errMsg(e, 'Could not open attempt')); }
  };
  const grade = async (responseId: string, points: number, feedback: string) => {
    try {
      await assessmentAPI.gradeResponse(responseId, { points, feedback });
      toast.success('Grade saved');
      const r = await assessmentAPI.review(review.attemptId);
      setReview({ ...r.data.data, attemptId: review.attemptId, student: review.student });
      load();
    } catch (e) { toast.error(errMsg(e, 'Failed to save grade')); }
  };
  const release = async (released: boolean) => {
    try { await assessmentAPI.releaseAnswers(quizId!, released); toast.success(released ? 'Answers released to students' : 'Answers hidden again'); load(); }
    catch (e) { toast.error(errMsg(e)); }
  };

  if (error) return <div className="max-w-xl mx-auto mt-16 bg-white rounded-2xl p-8 text-center text-plmun-green">{error}</div>;
  if (!data) return <div className="animate-pulse h-64 bg-white rounded-2xl" />;
  const { quiz, attempts, notTaken } = data;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <Link to="/quizzes" className="text-sm text-plmun-green/60 hover:text-plmun-green">← Back</Link>
      {review ? (
        <>
          <button onClick={() => setReview(null)} className="text-sm text-plmun-gold-dark font-semibold">← All attempts</button>
          <ResultView data={review} teacher onGrade={grade} />
        </>
      ) : (
        <>
          <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 flex flex-wrap items-center justify-between gap-3">
            <div><h1 className="text-xl font-bold text-plmun-green">{quiz.title}</h1><p className="text-xs text-plmun-green/50">{attempts.length} submitted · {notTaken.length} not yet taken · answers policy: {quiz.reveal_policy.replace('_', ' ')}</p></div>
            {quiz.reveal_policy === 'manual' && (
              <button onClick={() => release(!quiz.answers_released)} className={`text-sm font-semibold px-4 py-2 rounded-xl ${quiz.answers_released ? 'bg-gray-100 text-plmun-green' : 'bg-plmun-gold text-plmun-green'}`}>
                {quiz.answers_released ? 'Hide answers again' : 'Release answers & explanations'}
              </button>
            )}
          </div>
          <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-plmun-green/50 border-b border-plmun-green/10"><th className="p-3">Student</th><th>Attempt</th><th>Score</th><th>Submitted</th><th>Flags</th><th /></tr></thead>
              <tbody>
                {attempts.map((a: any) => (
                  <tr key={a.id} className="border-b border-plmun-green/5">
                    <td className="p-3 font-semibold text-plmun-green">{a.first_name} {a.last_name}</td>
                    <td>#{a.attempt_no}</td>
                    <td><span className={`px-2 py-0.5 rounded-full text-xs font-bold ${labelColor(a.percent === null ? null : Number(a.percent))}`}>{a.percent}%</span> <span className="text-xs text-plmun-green/40">{Number(a.score)}/{Number(a.max_score)}</span></td>
                    <td className="text-xs text-plmun-green/50">{format(new Date(a.submitted_at), 'MMM d, h:mm a')}</td>
                    <td className="text-xs space-x-1">
                      {a.needs_review && <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Needs grading</span>}
                      {a.is_late && <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Over time</span>}
                      {a.paste_attempts > 0 && <span className="bg-red-50 text-red-600 px-2 py-0.5 rounded-full" title="Blocked paste attempts (a basic deterrent signal only)">📋 {a.paste_attempts} paste attempt{a.paste_attempts > 1 ? 's' : ''}</span>}
                    </td>
                    <td className="pr-3 text-right"><button onClick={() => open(a.id, `${a.first_name} ${a.last_name}`)} className="text-xs font-semibold text-plmun-gold-dark hover:underline">Review</button></td>
                  </tr>
                ))}
                {!attempts.length && <tr><td colSpan={6} className="p-8 text-center text-plmun-green/40">No submissions yet.</td></tr>}
              </tbody>
            </table>
          </div>
          {notTaken.length > 0 && <p className="text-xs text-plmun-green/50 bg-white rounded-2xl border border-plmun-green/10 p-4"><b>Not taken yet:</b> {notTaken.map((s: any) => `${s.first_name} ${s.last_name}`).join(', ')}</p>}
          <p className="text-[11px] text-plmun-green/40">Paste-attempt counts are only a basic deterrent signal — not proof of cheating.</p>
        </>
      )}
    </div>
  );
};
export default AssessmentAttemptsPage;
