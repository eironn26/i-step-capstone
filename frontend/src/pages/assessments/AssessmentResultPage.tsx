import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { assessmentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ResultView from '../../components/assessment/ResultView';

const AssessmentResultPage: React.FC = () => {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    assessmentAPI.result(attemptId!).then((r) => setData(r.data.data)).catch((e) => setError(errMsg(e, 'Could not load the result')));
  }, [attemptId]);

  if (error) return <div className="max-w-xl mx-auto mt-16 bg-white rounded-2xl border border-plmun-green/10 p-8 text-center text-plmun-green">{error}</div>;
  if (!data) return <div className="max-w-3xl mx-auto animate-pulse space-y-3"><div className="h-40 bg-white rounded-2xl" /><div className="h-40 bg-white rounded-2xl" /></div>;
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Link to="/quizzes" className="text-sm text-plmun-green/60 hover:text-plmun-green">← Back to quizzes</Link>
      <ResultView data={data} />
      <div className="text-center"><Link to="/my-progress" className="text-sm font-semibold text-plmun-gold-dark hover:underline">See how this affects my progress →</Link></div>
    </div>
  );
};
export default AssessmentResultPage;
