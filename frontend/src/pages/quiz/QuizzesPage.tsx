import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/authStore';
import { quizAPI } from '../../services/api';
import toast from 'react-hot-toast';
import { assessmentAPI } from '../../services/api';
import AssessmentCard from '../../components/assessment/AssessmentCard';

const QuizzesPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [joinPin, setJoinPin] = useState('');
  const [joining, setJoining] = useState(false);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [assessLoading, setAssessLoading] = useState(true);
  const [activePIN, setActivePIN] = useState<{pin: string, title: string, sessionId: string} | null>(null);
  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  useEffect(() => {
    if (isTeacher) fetchQuizzes(); else setLoading(false);
    assessmentAPI.list().then((r) => setAssessments(r.data.data)).catch(() => {}).finally(() => setAssessLoading(false));
    // eslint-disable-next-line
  }, []);

  const fetchQuizzes = async () => {
    try {
      const res = await quizAPI.getMyQuizzes();
      setQuizzes(res.data.data.filter((q: any) => q.delivery_mode !== 'self_paced'));
    } catch {} finally { setLoading(false); }
  };

  const handleJoinByPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinPin.trim()) return;
    setJoining(true);
    try {
      const res = await quizAPI.join(joinPin.trim());
      navigate(`/quizzes/live/${res.data.data.sessionId}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Game not found');
    } finally { setJoining(false); }
  };

  const handleLaunch = async (quiz: any) => {
    try {
      const res = await quizAPI.launch(quiz.id);
      setActivePIN({
        pin: res.data.data.gamePin,
        title: quiz.title,
        sessionId: res.data.data.session.id.toString()
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to launch quiz');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-plmun-green">Quizzes</h1>
          <p className="text-plmun-green/50 text-sm mt-0.5">Play, create, and track quizzes</p>
        </div>
        {isTeacher && (
          <Link to="/quizzes/builder"
            className="flex items-center gap-2 bg-plmun-green hover:bg-plmun-green-light text-white px-4 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Quiz
          </Link>
        )}
      </div>

      {/* Join PIN */}
      <div className="bg-plmun-green rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <svg width="100%" height="100%"><defs><pattern id="q-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 15 H30 M15 0 V30" stroke="#c9a84c" strokeWidth="0.5" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="url(#q-grid)"/></svg>
        </div>
        <div className="relative flex items-center gap-3 mb-1">
          <div className="w-9 h-9 rounded-xl bg-plmun-gold/20 border border-plmun-gold/40 flex items-center justify-center text-lg">🎮</div>
          <h2 className="text-lg font-bold">Join a Live Quiz</h2>
        </div>
        <p className="relative text-white/50 text-sm mb-4 ml-12">Enter the 6-digit game PIN from your teacher</p>
        <form onSubmit={handleJoinByPin} className="relative flex gap-3">
          <input
            type="text"
            value={joinPin}
            onChange={e => setJoinPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            maxLength={6}
            className="flex-1 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-white/30 font-mono text-xl font-bold tracking-widest text-center outline-none focus:bg-white/20 transition-colors"
          />
          <button type="submit" disabled={joinPin.length !== 6 || joining}
            className="bg-plmun-gold hover:bg-plmun-gold-dark text-white font-bold px-6 py-3 rounded-xl disabled:opacity-50 transition-all text-sm">
            {joining ? '...' : 'Join!'}
          </button>
        </form>
      </div>

      {/* My Quizzes */}
      {isTeacher && (
        <div>
          <h2 className="font-bold text-plmun-green text-lg mb-3">My Live Quizzes</h2>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1,2,3].map(i => <div key={i} className="animate-pulse h-32 bg-plmun-green/5 rounded-2xl" />)}
            </div>
          ) : quizzes.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 p-8 text-center">
              <p className="text-4xl mb-3">📝</p>
              <p className="text-plmun-green/50">No quizzes yet. Create your first quiz!</p>
              <Link to="/quizzes/builder"
                className="inline-block mt-4 bg-plmun-green text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-plmun-green-light transition-colors">
                Create Quiz
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {quizzes.map((quiz: any) => (
                <div key={quiz.id} className="bg-white rounded-2xl shadow-card border border-plmun-green/10 hover:border-plmun-gold/30 p-5 transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 bg-plmun-green/10 rounded-xl flex items-center justify-center text-xl">📝</div>
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      quiz.status === 'active' ? 'bg-emerald-100 text-emerald-700' :
                      quiz.status === 'live' ? 'bg-red-100 text-red-700 animate-pulse' :
                      'bg-plmun-green/10 text-plmun-green/60'
                    }`}>
                      {quiz.status || 'draft'}
                    </span>
                  </div>
                  <h3 className="font-bold text-plmun-green mb-1 truncate">{quiz.title}</h3>
                  <p className="text-xs text-plmun-green/40 mb-4">{quiz.question_count || 0} questions · {quiz.total_points || 0} pts</p>
                  <div className="flex gap-2">
                    <button onClick={() => handleLaunch(quiz)}
                      className="flex-1 bg-plmun-green hover:bg-plmun-green-light text-white text-xs font-bold py-2 rounded-xl transition-colors">
                      🚀 Launch
                    </button>
                    <Link to={`/quizzes/builder/${quiz.id}`}
                      className="flex-1 text-center border border-plmun-green/20 text-plmun-green/60 text-xs font-bold py-2 rounded-xl hover:bg-plmun-green-pale transition-colors">
                      ✏️ Edit
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Self-paced quizzes & exams (answers + explanations after submit) */}
      <div>
        <h2 className="font-bold text-plmun-green text-lg mb-3">{isTeacher ? 'Self-paced Quizzes & Exams' : 'My Quizzes & Exams'}</h2>
        {assessLoading ? (
          <div className="animate-pulse h-28 bg-plmun-green/5 rounded-2xl" />
        ) : assessments.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 p-8 text-center text-plmun-green/50 text-sm">
            {isTeacher ? 'No self-paced quizzes or exams yet. Create one with “Create Quiz” and choose “Self-paced”.' : 'Nothing assigned to you right now.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {assessments.map((a) => <AssessmentCard key={a.id} a={a} isTeacher={isTeacher} />)}
          </div>
        )}
      </div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          { to: '/quizzes/join', icon: '🎮', title: 'Join Live Game', desc: 'Enter a game PIN and compete in real-time', bg: 'bg-emerald-50' },
          ...(isTeacher ? [{ to: '/quizzes/builder', icon: '✏️', title: 'Quiz Builder', desc: 'Create interactive quizzes with multiple question types', bg: 'bg-plmun-gold/10' }] : []),
          { to: '/leaderboard', icon: '🏆', title: 'Leaderboard', desc: 'See top performers and rankings', bg: 'bg-plmun-green/10' },
        ].map(item => (
          <Link key={item.to} to={item.to}
            className="bg-white rounded-2xl shadow-card border border-plmun-green/10 hover:border-plmun-gold/30 p-5 hover:shadow-card-hover transition-all group">
            <div className={`w-12 h-12 ${item.bg} rounded-xl flex items-center justify-center text-2xl mb-3 group-hover:scale-110 transition-transform`}>
              {item.icon}
            </div>
            <h3 className="font-bold text-plmun-green mb-1">{item.title}</h3>
            <p className="text-sm text-plmun-green/50">{item.desc}</p>
          </Link>
        ))}
      </div>

      {/* How it works */}
      <div className="bg-white rounded-2xl shadow-card border border-plmun-green/10 p-6">
        <h2 className="font-bold text-plmun-green text-lg mb-4">How Live Quizzes Work</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { step: '1', title: 'Teacher Launches', desc: 'Teacher creates a quiz and starts a live session', icon: '👩‍🏫' },
            { step: '2', title: 'Students Join', desc: 'Enter the 6-digit PIN to join the game room', icon: '🎮' },
            { step: '3', title: 'Compete & Win', desc: 'Answer fast for bonus points. See live leaderboard!', icon: '🏆' },
          ].map(item => (
            <div key={item.step} className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-plmun-green flex items-center justify-center text-plmun-gold font-bold text-sm flex-shrink-0">
                {item.step}
              </div>
              <div>
                <p className="font-semibold text-sm text-plmun-green">{item.icon} {item.title}</p>
                <p className="text-xs text-plmun-green/40 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Game PIN Modal */}
      {activePIN && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-white rounded-3xl p-8 max-w-sm w-full mx-4 text-center shadow-2xl border border-plmun-green/10">
            <div className="text-5xl mb-4">🎮</div>
            <h2 className="font-bold text-plmun-green text-xl mb-1">{activePIN.title}</h2>
            <p className="text-plmun-green/50 text-sm mb-6">Share this PIN with your students</p>
            <div className="bg-plmun-green rounded-2xl p-6 mb-6">
              <p className="text-xs font-semibold text-plmun-gold uppercase tracking-widest mb-2">Game PIN</p>
              <p className="font-mono font-black text-6xl text-white tracking-widest">{activePIN.pin}</p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => { navigator.clipboard.writeText(activePIN.pin); toast.success('PIN copied!'); }}
                className="flex-1 border-2 border-plmun-green text-plmun-green font-bold py-3 rounded-xl hover:bg-plmun-green-pale transition-colors">
                📋 Copy PIN
              </button>
              <button
                onClick={() => { const sid = activePIN.sessionId; setActivePIN(null); navigate(`/quizzes/live/${sid}`); }}
                className="flex-1 bg-plmun-green text-white font-bold py-3 rounded-xl hover:bg-plmun-green-light transition-colors">
                Start →
              </button>
            </div>
            <button onClick={() => setActivePIN(null)} className="mt-4 text-sm text-plmun-green/40 hover:text-plmun-green transition-colors">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuizzesPage;
