import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { assessmentAPI, classroomAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import AssessmentCard from '../assessment/AssessmentCard';

const QuizzesTab: React.FC<{ classroomId: string; isTeacher: boolean; readOnly?: boolean }> = ({ classroomId, isTeacher, readOnly = false }) => {
  const [self, setSelf] = useState<any[]>([]);
  const [live, setLive] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([assessmentAPI.list(classroomId), classroomAPI.getQuizzes(classroomId)])
      .then(([a, q]) => { setSelf(a.data.data); setLive(q.data.data.filter((x: any) => x.delivery_mode !== 'self_paced')); })
      .catch((e) => toast.error(errMsg(e, 'Failed to load quizzes')))
      .finally(() => setLoading(false));
  }, [classroomId]);

  if (loading) return <div className="animate-pulse h-24 bg-white rounded-2xl" />;
  return (
    <div className="space-y-5">
      {isTeacher && !readOnly && (
        <Link to={`/quizzes/builder?classroomId=${classroomId}`} className="inline-block bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-plmun-green-light">+ Add Quiz / Exam</Link>
      )}
      <div>
        <h3 className="font-bold text-plmun-green mb-2">Quizzes & Exams (self-paced)</h3>
        {self.length === 0 ? <p className="text-sm text-plmun-green/40 bg-white rounded-2xl p-6 text-center border border-plmun-green/10">None yet.</p> : (
          <div className="grid sm:grid-cols-2 gap-3">{self.map((a) => <AssessmentCard key={a.id} a={a} isTeacher={isTeacher} />)}</div>
        )}
      </div>
      {live.length > 0 && (
        <div>
          <h3 className="font-bold text-plmun-green mb-2">Live quizzes</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {live.map((q) => (
              <div key={q.id} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-4">
                <p className="font-semibold text-plmun-green">🎮 {q.title}</p>
                <p className="text-xs text-plmun-green/40">{q.question_count} questions · {format(new Date(q.created_at), 'MMM d')}</p>
                <p className="text-xs text-plmun-green/50 mt-1">{isTeacher ? (readOnly ? null : <Link className="text-plmun-gold-dark font-semibold" to="/quizzes">Launch from Quizzes →</Link>) : 'Join with the PIN from your teacher.'}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
export default QuizzesTab;
