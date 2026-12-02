import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { quizAPI } from '../../services/api';
import toast from 'react-hot-toast';

const JoinQuizPage: React.FC = () => {
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [joining, setJoining] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length !== 6) return;
    setJoining(true);
    try {
      const res = await quizAPI.join(pin.trim());
      const { sessionId } = res.data.data;
      navigate(`/quizzes/live/${sessionId}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Game not found. Check your PIN.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center animate-fade-in">
      <div className="text-center max-w-sm w-full">
        <div className="text-7xl mb-4 animate-bounce-gentle">🎮</div>
        <h1 className="font-display text-3xl font-bold text-gray-900 dark:text-white mb-2">Join a Game</h1>
        <p className="text-gray-500 mb-8">Enter the 6-digit PIN shown on your teacher's screen</p>

        <form onSubmit={handleJoin} className="space-y-4">
          <input
            type="text"
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            maxLength={6}
            className="w-full px-6 py-5 rounded-2xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white text-center text-4xl font-mono font-bold tracking-widest focus:border-primary-500 focus:ring-4 focus:ring-primary-100 outline-none transition-all"
          />
          <button
            type="submit"
            disabled={pin.length !== 6 || joining}
            className="w-full bg-primary-600 hover:bg-primary-700 text-white font-bold py-4 rounded-2xl text-lg transition-all shadow-sm hover:shadow-glow-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {joining ? 'Joining...' : 'Join Game! 🚀'}
          </button>
        </form>

        <p className="text-xs text-gray-400 mt-6">
          Don't have a PIN? Ask your teacher to launch a quiz session.
        </p>
      </div>
    </div>
  );
};

export default JoinQuizPage;
