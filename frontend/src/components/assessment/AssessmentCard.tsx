import React from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { labelColor, performanceLabel } from '../../utils/grading';

/** One self-paced quiz / exam card — works for teacher and student rows from GET /assessments */
const AssessmentCard: React.FC<{ a: any; isTeacher: boolean }> = ({ a, isTeacher }) => {
  const isExam = a.assessment_type === 'exam';
  const badge = (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isExam ? 'bg-red-100 text-red-700' : 'bg-plmun-green/10 text-plmun-green'}`}>
      {isExam ? 'EXAM' : a.is_practice ? 'PRACTICE' : 'QUIZ'} · {a.grading_period}
    </span>
  );

  if (isTeacher) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0"><p className="font-semibold text-plmun-green truncate">{a.title}</p><p className="text-xs text-plmun-green/40">{a.classroom_name}</p></div>
          <div className="flex flex-col items-end gap-1">{badge}<span className={`text-[10px] font-semibold ${a.is_published ? 'text-emerald-600' : 'text-gray-400'}`}>{a.is_published ? 'Published' : 'Draft'}</span></div>
        </div>
        <p className="text-xs text-plmun-green/50 mt-2">{a.question_count} questions · {a.attempt_count} submitted{a.review_count > 0 && ` · ${a.review_count} need grading`}{a.avg_percent !== null && a.avg_percent !== undefined && ` · avg ${a.avg_percent}%`}</p>
        <div className="flex gap-2 mt-3">
          <Link to={`/assessments/${a.id}/attempts`} className="flex-1 text-center bg-plmun-green text-white text-xs font-bold py-2 rounded-xl">Results</Link>
          <Link to={`/quizzes/builder/${a.id}`} className="flex-1 text-center border border-plmun-green/20 text-plmun-green/70 text-xs font-bold py-2 rounded-xl">Edit</Link>
        </div>
      </div>
    );
  }

  const stateLabel: Record<string, string> = { available: 'Start', in_progress: 'Continue', retake_available: 'Retake', completed: 'Done', closed: 'Closed' };
  const canStart = ['available', 'in_progress', 'retake_available'].includes(a.state);
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="font-semibold text-plmun-green truncate">{a.title}</p><p className="text-xs text-plmun-green/40">{a.classroom_name}{a.topic && ` · ${a.topic}`}</p></div>
        {badge}
      </div>
      <p className="text-xs text-plmun-green/50 mt-2">
        {a.question_count} questions · {a.total_points} pts
        {a.due_at && ` · Due ${format(new Date(a.due_at), 'MMM d, h:mm a')}`}
        {a.total_time_limit ? ` · ${Math.round(a.total_time_limit / 60)} min` : ''}
      </p>
      {a.attemptsUsed > 0 && (
        <p className="text-xs mt-1">Attempts {a.attemptsUsed}/{a.attemptLimit}
          {a.bestPercent !== null && <span className={`ml-2 px-2 py-0.5 rounded-full font-semibold ${labelColor(a.bestPercent)}`}>Best {a.bestPercent}% · {performanceLabel(a.bestPercent)}</span>}
          {a.needsReview && <span className="ml-2 text-amber-600">(awaiting grading)</span>}
        </p>
      )}
      <div className="flex gap-2 mt-3">
        {canStart && <Link to={`/assessments/${a.id}/take`} className="flex-1 text-center bg-plmun-green text-white text-xs font-bold py-2 rounded-xl">{stateLabel[a.state]}</Link>}
        {a.latestAttemptId && <Link to={`/assessments/attempts/${a.latestAttemptId}/result`} className="flex-1 text-center border border-plmun-green/20 text-plmun-green/70 text-xs font-bold py-2 rounded-xl">View result</Link>}
        {!canStart && !a.latestAttemptId && <span className="flex-1 text-center text-xs text-plmun-green/40 py-2">{stateLabel[a.state]}</span>}
      </div>
    </div>
  );
};
export default AssessmentCard;
