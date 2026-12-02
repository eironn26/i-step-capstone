import React from 'react';
import { labelColor, barColor } from '../../utils/grading';

/** Shared by the student result page and the teacher's attempt review. */
const ResultView: React.FC<{ data: any; teacher?: boolean; onGrade?: (responseId: string, points: number, feedback: string) => Promise<void> }> = ({ data, teacher, onGrade }) => {
  const s = data.summary;
  const [grading, setGrading] = React.useState<Record<string, { points: string; feedback: string }>>({});
  const [busy, setBusy] = React.useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
        <p className="text-xs text-plmun-green/40">{data.quiz.assessmentType === 'exam' ? 'Exam' : 'Quiz'} result{data.student && ` · ${data.student.name}`}</p>
        <h2 className="text-xl font-bold text-plmun-green">{data.quiz.title}</h2>
        <div className="grid sm:grid-cols-4 gap-3 mt-4">
          <div className="sm:col-span-1 rounded-2xl p-4 text-center" style={{ backgroundColor: `${barColor(s.percent)}15` }}>
            <p className="text-4xl font-extrabold" style={{ color: barColor(s.percent) }}>{s.percent === null ? '—' : `${s.percent}%`}</p>
            <span className={`inline-block mt-1 text-xs font-bold px-2 py-0.5 rounded-full ${labelColor(s.percent)}`}>{s.label}</span>
          </div>
          <div className="rounded-2xl bg-plmun-green-pale p-4 text-center"><p className="text-2xl font-bold text-plmun-green">{s.score}/{s.maxScore}</p><p className="text-xs text-plmun-green/50">Score</p></div>
          <div className="rounded-2xl bg-emerald-50 p-4 text-center"><p className="text-2xl font-bold text-emerald-700">{s.correctCount}</p><p className="text-xs text-emerald-700/60">Correct</p></div>
          <div className="rounded-2xl bg-red-50 p-4 text-center"><p className="text-2xl font-bold text-red-600">{s.incorrectCount}</p><p className="text-xs text-red-600/60">Incorrect{s.pendingCount > 0 && ` · ${s.pendingCount} pending`}</p></div>
        </div>
        {data.attempt.needsReview && <p className="mt-3 text-sm text-amber-700 bg-amber-50 rounded-xl px-3 py-2">⏳ Some answers (e.g. essays) are waiting for your teacher to grade. Your score will update.</p>}
        {data.attempt.isLate && <p className="mt-2 text-xs text-amber-700">Submitted after the time limit.</p>}
      </div>

      {!data.reveal && (
        <div className="bg-blue-50 border border-blue-200 text-blue-800 rounded-2xl p-5 text-sm">🔐 {data.revealMessage}</div>
      )}

      {data.questions?.map((q: any, i: number) => {
        const state = q.isCorrect === true ? 'correct' : q.isCorrect === false ? 'wrong' : 'pending';
        const frame = state === 'correct' ? 'border-emerald-300' : state === 'wrong' ? 'border-red-300' : 'border-amber-300';
        return (
          <div key={q.id} className={`bg-white rounded-2xl shadow-sm border-2 ${frame} p-5`}>
            <div className="flex items-start justify-between gap-2">
              <p className="font-semibold text-plmun-green"><span className="text-plmun-green/40 mr-1">{i + 1}.</span>{q.text}</p>
              <span className={`text-[11px] font-bold px-2 py-1 rounded-full whitespace-nowrap ${state === 'correct' ? 'bg-emerald-100 text-emerald-700' : state === 'wrong' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                {state === 'correct' ? '✓ Correct' : state === 'wrong' ? '✗ Incorrect' : 'Awaiting grade'} · {q.pointsAwarded}/{q.points}
              </span>
            </div>

            {q.options.length > 0 ? (
              <div className="mt-3 space-y-1.5">
                {q.options.map((o: any) => {
                  const cls = o.isCorrect ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : o.isYours ? 'bg-red-50 border-red-400 text-red-800' : 'bg-gray-50 border-transparent text-plmun-green/60';
                  return (
                    <div key={o.id} className={`rounded-xl border-2 px-3 py-2 text-sm ${cls}`}>
                      <div className="flex justify-between gap-2"><span>{o.text}</span>
                        <span className="text-xs font-semibold whitespace-nowrap">{o.isCorrect && '✓ Correct answer'}{o.isYours && !o.isCorrect && '✗ Your answer'}{o.isYours && o.isCorrect && ' · Your answer'}</span>
                      </div>
                      {o.explanation && (o.isCorrect || o.isYours) && <p className="text-xs mt-1 opacity-80">{o.explanation}</p>}
                    </div>
                  );
                })}
                {!q.yourAnswer && <p className="text-xs text-red-600">You left this unanswered.</p>}
              </div>
            ) : (
              <div className="mt-3 space-y-2 text-sm">
                <div className={`rounded-xl border-2 px-3 py-2 ${state === 'correct' ? 'bg-emerald-50 border-emerald-400 text-emerald-800' : state === 'wrong' ? 'bg-red-50 border-red-400 text-red-800' : 'bg-amber-50 border-amber-300 text-amber-800'}`}>
                  <p className="text-xs font-semibold mb-0.5">{teacher ? 'Student’s answer' : 'Your answer'}</p>
                  <p className="whitespace-pre-wrap">{q.yourAnswer || <i>No answer</i>}</p>
                </div>
                {q.correctAnswer && state !== 'correct' && (
                  <div className="rounded-xl border-2 bg-emerald-50 border-emerald-400 text-emerald-800 px-3 py-2"><p className="text-xs font-semibold mb-0.5">Correct answer</p><p>{q.correctAnswer}</p></div>
                )}
              </div>
            )}

            {state === 'wrong' && q.whyWrong && (
              <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800"><b>Why your answer is not correct: </b>{q.whyWrong}</div>
            )}
            <div className="mt-3 rounded-xl bg-plmun-green-pale px-3 py-2 text-sm text-plmun-green/80">
              <b>Explanation: </b>{q.explanation || <span className="italic text-plmun-green/40">Your teacher hasn’t added an explanation for this question yet.</span>}
            </div>
            {q.learningTip && <div className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">💡 <b>Learning tip: </b>{q.learningTip}</div>}
            {q.teacherFeedback && <div className="mt-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800">👩‍🏫 <b>Teacher feedback: </b>{q.teacherFeedback}</div>}

            {teacher && onGrade && q.responseId && (q.type === 'essay' || q.type === 'short_answer') && (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-plmun-green/10 pt-3">
                <input type="number" min={0} max={q.points} step="0.5" placeholder={`0–${q.points}`} className="w-24 text-sm rounded-lg px-2 py-1.5 border border-plmun-green/15"
                  value={grading[q.responseId]?.points ?? String(q.pointsAwarded)}
                  onChange={(e) => setGrading({ ...grading, [q.responseId]: { points: e.target.value, feedback: grading[q.responseId]?.feedback ?? (q.teacherFeedback || '') } })} />
                <input placeholder="Feedback" className="flex-1 min-w-[140px] text-sm rounded-lg px-2 py-1.5 border border-plmun-green/15"
                  value={grading[q.responseId]?.feedback ?? (q.teacherFeedback || '')}
                  onChange={(e) => setGrading({ ...grading, [q.responseId]: { points: grading[q.responseId]?.points ?? String(q.pointsAwarded), feedback: e.target.value } })} />
                <button disabled={busy === q.responseId} onClick={async () => {
                  const g = grading[q.responseId] || { points: String(q.pointsAwarded), feedback: q.teacherFeedback || '' };
                  setBusy(q.responseId);
                  try { await onGrade(q.responseId, Number(g.points), g.feedback); } finally { setBusy(null); }
                }} className="bg-plmun-green text-white text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50">{busy === q.responseId ? 'Saving…' : 'Save grade'}</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
export default ResultView;
