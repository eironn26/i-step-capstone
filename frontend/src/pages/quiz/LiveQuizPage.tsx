import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io, Socket } from 'socket.io-client';
import { quizAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';

type GameState = 'waiting' | 'question' | 'leaderboard' | 'ended';

interface Participant { userId: string; nickname: string; score: number; count: number; }
interface Question { id: string; question_text: string; options: any[]; time_limit: number; points: number; }
interface LeaderboardEntry { user_id: string; first_name: string; last_name: string; total_score: number; rank: number; }

const OPTION_COLORS = ['#e74c3c','#3498db','#f39c12','#27ae60'];
const OPTION_LABELS = ['A','B','C','D'];

const LiveQuizPage: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const socketRef = useRef<Socket | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef(sessionId);

  const [gameState, setGameState] = useState<GameState>('waiting');
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [timeLeft, setTimeLeft] = useState(30);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [answerResult, setAnswerResult] = useState<{ isCorrect: boolean; pointsEarned: number } | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myScore, setMyScore] = useState(0);
  const [startTime, setStartTime] = useState<number>(0);

  const isTeacher = user?.role === 'teacher' || user?.role === 'admin';

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;

    const token = localStorage.getItem('accessToken');
    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      auth: { token },
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Socket connected, sessionId:', sessionId, 'isTeacher:', isTeacher);
      if (isTeacher) {
        socket.emit('quiz:host', { sessionId });
      } else {
        socket.emit('quiz:join', { sessionId, nickname: user?.username });
      }
    });

    // Full list of participants already in the room (sent by server on quiz:host)
    socket.on('quiz:current_participants', (existingParticipants: Participant[]) => {
      setParticipants(existingParticipants);
    });

    // New participant joining
    socket.on('quiz:participant_joined', (data: Participant) => {
      setParticipants(prev => {
        const exists = prev.find(p => p.userId === data.userId);
        if (exists) return prev;
        return [...prev, data];
      });
    });

    socket.on('quiz:question', ({ questionIndex, question, timestamp, total }: any) => {
      console.log('Received question:', questionIndex, question);
      if (!question) return;
      setCurrentQuestion(question);
      setQuestionIndex(questionIndex);
      if (total) setTotalQuestions(total);
      setSelectedAnswer(null);
      setAnswerResult(null);
      setGameState('question');
      setStartTime(timestamp || Date.now());
      setTimeLeft(question?.time_limit || 30);
    });

    socket.on('quiz:ended', () => {
      setGameState('ended');
      loadLeaderboard();
    });

    socket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    socket.on('reconnect', () => {
      console.log('Socket reconnected, re-hosting/joining');
      if (isTeacher) {
        socket.emit('quiz:host', { sessionId });
      } else {
        socket.emit('quiz:join', { sessionId, nickname: user?.username });
      }
    });

    return () => {
      socket.disconnect();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [sessionId]);

  useEffect(() => {
    if (gameState === 'question' && timeLeft > 0) {
      timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000);
    }
    if (timeLeft === 0 && gameState === 'question') {
      handleAutoSubmit();
    }
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [timeLeft, gameState]);

  const handleAutoSubmit = async () => {
    // Teachers don't answer; students who already answered shouldn't resubmit
    if (isTeacher || selectedAnswer || !currentQuestion) return;
    try {
      await quizAPI.submitAnswer(sessionId!, {
        questionId: currentQuestion.id,
        responseTimeMs: (currentQuestion?.time_limit || 30) * 1000
      });
    } catch (err) {
      console.error('auto submit failed:', err);
    }
  };

  const handleSelectAnswer = async (optionId: string) => {
    if (selectedAnswer || gameState !== 'question') return;
    setSelectedAnswer(optionId);
    const responseTimeMs = Date.now() - startTime;
    try {
      const res = await quizAPI.submitAnswer(sessionId!, {
        questionId: currentQuestion!.id,
        answerOptionId: optionId,
        responseTimeMs
      });
      const result = res.data.data;
      setAnswerResult(result);
      setMyScore(s => s + (result.pointsEarned || 0));
    } catch (err) {
      console.error('submitAnswer failed:', err);
      toast.error('Failed to submit answer');
    }
  };

  const loadLeaderboard = async () => {
    try {
      const res = await quizAPI.getLeaderboard(sessionId!);
      setLeaderboard(res.data.data);
      setGameState('leaderboard');
    } catch (err) {
      console.error('loadLeaderboard failed:', err);
    }
  };

  const nextQuestion = () => {
    const nextIndex = questionIndex + 1;
    socketRef.current?.emit('quiz:next_question', { sessionId, questionIndex: nextIndex });
  };

  const startGame = () => {
    socketRef.current?.emit('quiz:next_question', { sessionId, questionIndex: 0 });
  };

  const endGame = () => {
    socketRef.current?.emit('quiz:end', { sessionId });
  };

  const timerPercent = currentQuestion ? (timeLeft / (currentQuestion?.time_limit || 30)) * 100 : 100;
  const timerColor = timeLeft > 10 ? '#4f46e5' : timeLeft > 5 ? '#f59e0b' : '#ef4444';

  // ============================================================
  // WAITING ROOM
  // ============================================================
  if (gameState === 'waiting') return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center animate-fade-in">
      <div className="text-center">
        <div className="w-20 h-20 bg-primary-100 dark:bg-primary-900/30 rounded-3xl flex items-center justify-center text-5xl mx-auto mb-4">
          🎮
        </div>
        <h1 className="font-display text-3xl font-bold text-gray-900 dark:text-white mb-2">Game Lobby</h1>
        <p className="text-gray-500 mb-6">Waiting for the game to start...</p>
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 min-w-64">
          <p className="text-sm text-gray-500 mb-3">
            Players joined: <strong>{participants.length}</strong>
          </p>
          <div className="flex flex-wrap gap-2 justify-center mb-4">
            {participants.map((p, i) => (
              <span key={i} className="bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 px-3 py-1 rounded-full text-sm font-medium">
                {p.nickname}
              </span>
            ))}
          </div>
          {user?.id && (
            <div className="bg-green-50 dark:bg-green-900/10 text-green-700 dark:text-green-400 px-4 py-2 rounded-xl text-sm font-semibold">
              ✅ You're in the game!
            </div>
          )}
          {isTeacher && (
            <button onClick={startGame} className="mt-4 w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-3 rounded-xl transition-colors">
              Start Game! 🚀
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // ============================================================
  // QUESTION
  // ============================================================
  if (gameState === 'question' && currentQuestion) return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-semibold text-gray-600 dark:text-gray-400">
            Question {questionIndex + 1}{totalQuestions > 0 ? ` / ${totalQuestions}` : ''}
          </span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-2xl" style={{ color: timerColor }}>{timeLeft}</span>
            <span className="text-gray-400 text-xs">sec</span>
          </div>
          <span className="font-semibold text-gray-600 dark:text-gray-400">+{currentQuestion.points} pts</span>
        </div>
        <div className="h-3 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all duration-1000"
            style={{ width: `${timerPercent}%`, backgroundColor: timerColor }} />
        </div>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 mb-4 text-center">
        <p className="text-xl font-bold text-gray-900 dark:text-white">{currentQuestion.question_text}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {currentQuestion.options.map((opt: any, i: number) => (
          <button
            key={opt.id}
            disabled={!!selectedAnswer || isTeacher}
            onClick={() => handleSelectAnswer(opt.id)}
            className={`p-4 rounded-2xl text-white font-bold text-left transition-all duration-200 ${
              selectedAnswer === opt.id
                ? answerResult?.isCorrect ? 'ring-4 ring-white scale-105' : 'opacity-50 scale-95'
                : selectedAnswer ? 'opacity-40' : 'hover:shadow-lg active:scale-95'
            }`}
            style={{ backgroundColor: OPTION_COLORS[i] }}
          >
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 bg-black/20 rounded-lg flex items-center justify-center text-sm font-black flex-shrink-0">
                {OPTION_LABELS[i]}
              </span>
              <span>{opt.option_text ?? opt.text}</span>
              {selectedAnswer === opt.id && answerResult && (
                <span className="ml-auto text-xl">{answerResult.isCorrect ? '✓' : '✗'}</span>
              )}
            </div>
          </button>
        ))}
      </div>

      {answerResult && (
        <div className={`mt-4 p-4 rounded-2xl text-center font-bold text-lg ${
          answerResult.isCorrect
            ? 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400'
            : 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400'
        }`}>
          {answerResult.isCorrect ? `🎉 Correct! +${answerResult.pointsEarned} pts` : '❌ Wrong!'}
        </div>
      )}

      {isTeacher && (
        <div className="flex gap-3 mt-4">
          <button onClick={nextQuestion} className="flex-1 bg-primary-600 text-white py-3 rounded-xl font-bold hover:bg-primary-700 transition-colors">
            Next Question →
          </button>
          <button onClick={endGame} className="bg-red-100 text-red-700 px-4 py-3 rounded-xl font-bold hover:bg-red-200 transition-colors">
            End Game
          </button>
        </div>
      )}
    </div>
  );

  // ============================================================
  // LEADERBOARD / ENDED
  // ============================================================
  if (gameState === 'leaderboard' || gameState === 'ended') return (
    <div className="max-w-lg mx-auto animate-fade-in">
      <div className="text-center mb-6">
        <div className="text-6xl mb-3">🏆</div>
        <h1 className="font-display text-3xl font-bold text-gray-900 dark:text-white">Final Results!</h1>
        <p className="text-gray-500 mt-1">Your score: <strong className="text-primary-600">{myScore} pts</strong></p>
      </div>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 space-y-2">
        {leaderboard.slice(0, 10).map((entry, i) => (
          <div key={entry.user_id} className={`flex items-center gap-3 p-3 rounded-xl ${
            entry.user_id === user?.id ? 'bg-primary-50 dark:bg-primary-900/20' : 'hover:bg-gray-50 dark:hover:bg-gray-800'
          }`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 ${
              i === 0 ? 'bg-yellow-400 text-yellow-900' :
              i === 1 ? 'bg-gray-300 text-gray-700' :
              i === 2 ? 'bg-orange-400 text-orange-900' :
              'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
            }`}>
              {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : entry.rank}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                {entry.first_name} {entry.last_name}
                {entry.user_id === user?.id && <span className="text-primary-600 text-xs ml-1">(you)</span>}
              </p>
            </div>
            <span className="font-bold text-gray-900 dark:text-white">{entry.total_score}</span>
          </div>
        ))}
      </div>
      <button onClick={() => navigate('/quizzes')} className="w-full mt-4 bg-primary-600 text-white py-3 rounded-xl font-bold hover:bg-primary-700 transition-colors">
        Back to Quizzes
      </button>
    </div>
  );

  return null;
};

export default LiveQuizPage;