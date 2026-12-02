import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { quizAPI, classroomAPI } from '../../services/api';
import toast from 'react-hot-toast';

interface AnswerOption { text: string; isCorrect: boolean; explanation?: string; }
interface Question {
  questionText: string;
  questionType: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay';
  explanation: string;
  learningTip: string;
  topic: string;
  acceptedAnswers: string;
  timeLimit: number;
  points: number;
  options: AnswerOption[];
}

const defaultQuestion = (): Question => ({
  questionText: '',
  questionType: 'multiple_choice',
  explanation: '',
  learningTip: '',
  topic: '',
  acceptedAnswers: '',
  timeLimit: 30,
  points: 100,
  options: [
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
  ],
});

const OPTION_COLORS = ['#e74c3c', '#3498db', '#f39c12', '#27ae60'];
const OPTION_LABELS = ['A', 'B', 'C', 'D'];

const isChoice = (q: Question) => q.questionType === 'multiple_choice' || q.questionType === 'true_false';

const QuizBuilderPage: React.FC = () => {
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const { quizId } = useParams<{ quizId: string }>();
  const isEditing = !!quizId;

  const [step, setStep] = useState<'info' | 'questions' | 'review'>('info');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEditing);
  const [quizInfo, setQuizInfo] = useState<any>({
    title: '', description: '', timeLimit: 30, isRandomized: false, showLeaderboard: true,
    classroomId: search.get('classroomId') || '', deliveryMode: 'live', assessmentType: 'quiz', gradingPeriod: 'midterm',
    topic: '', isPractice: false, revealPolicy: 'after_submit', dueAt: '', totalTimeMinutes: '', allowRetakes: false, maxRetakes: 1, isPublished: false,
  });
  const [questions, setQuestions] = useState<Question[]>([defaultQuestion()]);
  const [activeQ, setActiveQ] = useState(0);

  const currentQ = questions[activeQ];

  useEffect(() => { classroomAPI.getAll().then((r) => setClassrooms(r.data.data)).catch(() => {}); }, []);

  useEffect(() => {
    if (isEditing && quizId) {
      loadQuiz(quizId);
    }
  }, [quizId]);

  const loadQuiz = async (id: string) => {
    try {
      const res = await quizAPI.get(id);
      const quiz = res.data.data;
      setQuizInfo({
        title: quiz.title || '',
        description: quiz.description || '',
        timeLimit: quiz.time_limit || 30,
        isRandomized: quiz.is_randomized || false,
        showLeaderboard: quiz.show_leaderboard ?? true,
        classroomId: quiz.classroom_id || '',
        deliveryMode: quiz.delivery_mode || 'live',
        assessmentType: quiz.assessment_type || 'quiz',
        gradingPeriod: quiz.grading_period || 'midterm',
        topic: quiz.topic || '',
        isPractice: !!quiz.is_practice,
        revealPolicy: quiz.reveal_policy || 'after_submit',
        dueAt: quiz.due_at ? new Date(new Date(quiz.due_at).getTime() - new Date(quiz.due_at).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '',
        totalTimeMinutes: quiz.total_time_limit ? Math.round(quiz.total_time_limit / 60) : '',
        allowRetakes: !!quiz.allow_retakes,
        maxRetakes: quiz.max_retakes || 1,
        isPublished: !!quiz.is_published,
      });
      if (quiz.questions && quiz.questions.length > 0) {
        setQuestions(quiz.questions.map((q: any) => ({
          questionText: q.question_text || '',
          questionType: q.question_type || 'multiple_choice',
          explanation: q.explanation || '',
          learningTip: q.learning_tip || '',
          topic: q.topic || '',
          acceptedAnswers: q.accepted_answers || '',
          timeLimit: q.time_limit || 30,
          points: q.points || 100,
          options: q.options?.map((o: any) => ({
            text: o.text || '',           // ✅ backend returns 'text' not 'option_text'
            isCorrect: o.isCorrect || false, // ✅ backend returns 'isCorrect' not 'is_correct'
            explanation: o.explanation || '',
          })) || [
            { text: '', isCorrect: true },
            { text: '', isCorrect: false },
            { text: '', isCorrect: false },
            { text: '', isCorrect: false },
          ],
        })));
      }
    } catch {
      toast.error('Failed to load quiz');
    } finally {
      setLoading(false);
    }
  };

  const updateQuestion = (update: Partial<Question>) => {
    setQuestions(qs => qs.map((q, i) => i === activeQ ? { ...q, ...update } : q));
  };

  const updateOption = (optIdx: number, text: string) => {
    const opts = [...currentQ.options];
    opts[optIdx] = { ...opts[optIdx], text };
    updateQuestion({ options: opts });
  };

  const setCorrect = (optIdx: number) => {
    const opts = currentQ.options.map((o, i) => ({ ...o, isCorrect: i === optIdx }));
    updateQuestion({ options: opts });
  };

  const addQuestion = () => {
    setQuestions(qs => [...qs, defaultQuestion()]);
    setActiveQ(questions.length);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length === 1) return;
    setQuestions(qs => qs.filter((_, i) => i !== idx));
    setActiveQ(Math.min(idx, questions.length - 2));
  };

  const selfPaced = quizInfo.deliveryMode === 'self_paced';

  const handleSave = async () => {
    if (!quizInfo.title.trim()) { toast.error('Quiz title is required'); return; }
    if (selfPaced && !quizInfo.classroomId) { toast.error('Choose the classroom for this self-paced quiz/exam'); return; }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) { toast.error(`Question ${i + 1} needs text`); return; }
      if (isChoice(q)) {
        if (q.options.some((o: AnswerOption) => !o.text.trim())) { toast.error(`Question ${i + 1} has empty options`); return; }
        if (!q.options.some((o: AnswerOption) => o.isCorrect)) { toast.error(`Question ${i + 1} needs a correct answer`); return; }
      } else if (q.questionType === 'short_answer' && !q.acceptedAnswers.trim()) {
        toast.error(`Question ${i + 1} needs at least one accepted answer`); return;
      }
    }
    if (selfPaced) {
      const missing = questions.filter((q) => !q.explanation.trim()).length;
      if (missing > 0 && !window.confirm(`${missing} question${missing > 1 ? 's have' : ' has'} no explanation. Students will only see the correct answer for ${missing > 1 ? 'them' : 'it'}. Save anyway?`)) return;
    }

    const info: any = {
      title: quizInfo.title, description: quizInfo.description, timeLimit: quizInfo.timeLimit,
      isRandomized: quizInfo.isRandomized, showLeaderboard: quizInfo.showLeaderboard,
      classroomId: quizInfo.classroomId || undefined, deliveryMode: quizInfo.deliveryMode,
      assessmentType: quizInfo.assessmentType, gradingPeriod: quizInfo.gradingPeriod,
      topic: quizInfo.topic || undefined, isPractice: quizInfo.isPractice, revealPolicy: quizInfo.revealPolicy,
      dueAt: quizInfo.dueAt ? new Date(quizInfo.dueAt).toISOString() : undefined,
      totalTimeLimit: quizInfo.totalTimeMinutes ? Math.round(Number(quizInfo.totalTimeMinutes) * 60) : undefined,
      allowRetakes: quizInfo.allowRetakes, maxRetakes: quizInfo.allowRetakes ? Number(quizInfo.maxRetakes) || 1 : 1,
    };
    const payload = (q: Question) => ({
      questionText: q.questionText, questionType: q.questionType, timeLimit: q.timeLimit, points: q.points,
      explanation: q.explanation || undefined, learningTip: q.learningTip || undefined, topic: q.topic || undefined,
      acceptedAnswers: q.questionType === 'short_answer' ? q.acceptedAnswers : undefined,
      options: isChoice(q) ? q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, explanation: o.explanation || undefined })) : [],
    });

    setSaving(true);
    try {
      let id = quizId;
      if (!isEditing) {
        const quizRes = await quizAPI.create(info);
        id = quizRes.data.data.id;
        for (const q of questions) await quizAPI.addQuestion(id!, payload(q));
        if (selfPaced) await quizAPI.update(id!, { isPublished: quizInfo.isPublished });
      } else {
        await quizAPI.update(quizId!, { ...info, isPublished: selfPaced ? quizInfo.isPublished : undefined });
        await quizAPI.deleteQuestions(quizId!);
        for (const q of questions) await quizAPI.addQuestion(quizId!, payload(q));
      }
      toast.success(isEditing ? 'Quiz updated! 🎉' : 'Quiz created! 🎉');
      navigate('/quizzes');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save quiz');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full" />
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-gray-900 dark:text-white">
            {isEditing ? 'Edit Quiz' : 'Quiz Builder'}
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {isEditing ? 'Update your quiz' : 'Create an interactive quiz for your students'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => navigate('/quizzes')}
            className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving}
            className="px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm disabled:opacity-60 transition-colors shadow-sm">
            {saving ? 'Saving...' : isEditing ? '💾 Update Quiz' : '💾 Save Quiz'}
          </button>
        </div>
      </div>

      {/* Steps */}
      <div className="flex items-center gap-2">
        {(['info', 'questions', 'review'] as const).map((s, i) => (
          <React.Fragment key={s}>
            <button onClick={() => setStep(s)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all ${
                step === s ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200'
              }`}>
              <span className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs font-bold">{i+1}</span>
              {s === 'info' ? 'Info' : s === 'questions' ? 'Questions' : 'Review'}
            </button>
            {i < 2 && <div className="flex-1 h-px bg-gray-200 dark:bg-gray-700 max-w-12" />}
          </React.Fragment>
        ))}
      </div>

      {/* Step: Quiz Info */}
      {step === 'info' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 space-y-4">
          <h2 className="font-display font-bold text-gray-900 dark:text-white text-lg">Quiz Details</h2>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Quiz Title *</label>
            <input type="text" value={quizInfo.title}
              onChange={e => setQuizInfo({ ...quizInfo, title: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none text-sm"
              placeholder="e.g. Chapter 5 Review Quiz" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Description</label>
            <textarea rows={2} value={quizInfo.description}
              onChange={e => setQuizInfo({ ...quizInfo, description: e.target.value })}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm resize-none"
              placeholder="Optional description for students..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Default Time per Question (seconds)</label>
            <input type="number" min={5} max={120} value={quizInfo.timeLimit}
              onChange={e => setQuizInfo({ ...quizInfo, timeLimit: +e.target.value })}
              className="w-32 px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm" />
          </div>
          <div className="flex flex-col gap-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <div className={`w-10 h-6 rounded-full transition-colors relative ${quizInfo.isRandomized ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'}`}
                onClick={() => setQuizInfo({ ...quizInfo, isRandomized: !quizInfo.isRandomized })}>
                <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${quizInfo.isRandomized ? 'translate-x-4' : ''}`} />
              </div>
              <span className="text-sm text-gray-700 dark:text-gray-300">Randomize question order</span>
            </label>
            <label className="flex items-center gap-3 cursor-pointer">
              <div className={`w-10 h-6 rounded-full transition-colors relative ${quizInfo.showLeaderboard ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-700'}`}
                onClick={() => setQuizInfo({ ...quizInfo, showLeaderboard: !quizInfo.showLeaderboard })}>
                <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${quizInfo.showLeaderboard ? 'translate-x-4' : ''}`} />
              </div>
              <span className="text-sm text-gray-700 dark:text-gray-300">Show live leaderboard</span>
            </label>
          </div>
          <div className="border-t border-gray-100 dark:border-gray-800 pt-4 space-y-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Assessment settings</p>
            <div className="grid grid-cols-2 gap-2">
              {[['live', '🎮 Live game', 'Real-time, PIN-based'], ['self_paced', '📝 Self-paced', 'Students answer on their own; answers + explanations shown after submit']].map(([v, l, d]) => (
                <button type="button" key={v} onClick={() => setQuizInfo({ ...quizInfo, deliveryMode: v })}
                  className={`text-left p-3 rounded-xl border-2 transition-all ${quizInfo.deliveryMode === v ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-200 dark:border-gray-700'}`}>
                  <p className="font-semibold text-sm text-gray-900 dark:text-white">{l}</p><p className="text-xs text-gray-400">{d}</p></button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-sm text-gray-600 dark:text-gray-400">Classroom {selfPaced && <span className="text-red-500">*</span>}
                <select value={quizInfo.classroomId} onChange={e => setQuizInfo({ ...quizInfo, classroomId: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm">
                  <option value="">{selfPaced ? 'Select classroom…' : 'None (general)'}</option>
                  {classrooms.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select></label>
              <label className="text-sm text-gray-600 dark:text-gray-400">Type
                <select value={quizInfo.assessmentType} onChange={e => setQuizInfo({ ...quizInfo, assessmentType: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm">
                  <option value="quiz">Quiz</option><option value="exam">Exam</option></select></label>
              <label className="text-sm text-gray-600 dark:text-gray-400">Grading period
                <select value={quizInfo.gradingPeriod} onChange={e => setQuizInfo({ ...quizInfo, gradingPeriod: e.target.value })}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm">
                  <option value="midterm">Midterm</option><option value="finals">Finals</option></select></label>
              <label className="text-sm text-gray-600 dark:text-gray-400">Topic (used for recommendations)
                <input value={quizInfo.topic} onChange={e => setQuizInfo({ ...quizInfo, topic: e.target.value })} placeholder="e.g. Database Management"
                  className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" /></label>
            </div>
            {selfPaced && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-sm text-gray-600 dark:text-gray-400">Due date (optional)
                  <input type="datetime-local" value={quizInfo.dueAt} onChange={e => setQuizInfo({ ...quizInfo, dueAt: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" /></label>
                <label className="text-sm text-gray-600 dark:text-gray-400">Time limit in minutes (optional)
                  <input type="number" min={1} max={600} value={quizInfo.totalTimeMinutes} onChange={e => setQuizInfo({ ...quizInfo, totalTimeMinutes: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" /></label>
                <label className="text-sm text-gray-600 dark:text-gray-400 sm:col-span-2">Show correct answers & explanations…
                  <select value={quizInfo.revealPolicy} onChange={e => setQuizInfo({ ...quizInfo, revealPolicy: e.target.value })}
                    className="mt-1 w-full px-3 py-2.5 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm">
                    <option value="after_submit">Right after the student submits</option>
                    <option value="after_due">Only after the due date has passed</option>
                    <option value="manual">Only when I release them</option></select></label>
                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400"><input type="checkbox" checked={quizInfo.isPractice} onChange={e => setQuizInfo({ ...quizInfo, isPractice: e.target.checked })} /> Practice quiz (not counted in grades; recommended to weak students)</label>
                <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400"><input type="checkbox" checked={quizInfo.allowRetakes} onChange={e => setQuizInfo({ ...quizInfo, allowRetakes: e.target.checked })} /> Allow retakes
                  {quizInfo.allowRetakes && <input type="number" min={2} max={10} value={quizInfo.maxRetakes} onChange={e => setQuizInfo({ ...quizInfo, maxRetakes: +e.target.value })} className="w-16 px-2 py-1 rounded-lg border border-gray-200 text-sm" />}
                  {quizInfo.allowRetakes && <span className="text-xs">attempts total</span>}</label>
                <label className="flex items-center gap-2 text-sm font-semibold text-gray-700 dark:text-gray-300 sm:col-span-2"><input type="checkbox" checked={quizInfo.isPublished} onChange={e => setQuizInfo({ ...quizInfo, isPublished: e.target.checked })} /> Publish now (students can see and take it)</label>
              </div>
            )}
          </div>
          <button onClick={() => setStep('questions')}
            className="w-full bg-primary-600 text-white py-2.5 rounded-xl font-semibold hover:bg-primary-700 transition-colors">
            Next: Add Questions →
          </button>
        </div>
      )}

      {/* Step: Questions */}
      {step === 'questions' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-2">
            {questions.map((q, i) => (
              <div key={i} onClick={() => setActiveQ(i)}
                className={`p-3 rounded-xl border-2 cursor-pointer transition-all group ${
                  activeQ === i ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20' : 'border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-gray-200'
                }`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-500">Q{i + 1}</span>
                  {questions.length > 1 && (
                    <button onClick={e => { e.stopPropagation(); removeQuestion(i); }}
                      className="text-gray-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">✕</button>
                  )}
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 truncate">
                  {q.questionText || 'New question'}
                </p>
              </div>
            ))}
            <button onClick={addQuestion}
              className="w-full p-3 rounded-xl border-2 border-dashed border-gray-200 dark:border-gray-700 text-gray-400 hover:border-primary-300 hover:text-primary-500 transition-all text-sm font-medium">
              + Add Question
            </button>
          </div>

          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900 dark:text-white">Question {activeQ + 1}</h3>
              <div className="flex gap-2">
                <select value={currentQ.questionType} onChange={e => updateQuestion({ questionType: e.target.value as Question['questionType'] })}
                  className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none">
                  <option value="multiple_choice">Multiple choice</option>
                  {selfPaced && <option value="short_answer">Short answer</option>}
                  {selfPaced && <option value="essay">Essay</option>}
                </select>
                {!selfPaced && <select value={currentQ.timeLimit} onChange={e => updateQuestion({ timeLimit: +e.target.value })}
                  className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none">
                  {[10,15,20,30,45,60,90,120].map(t => <option key={t} value={t}>{t}s</option>)}
                </select>}
                <select value={currentQ.points} onChange={e => updateQuestion({ points: +e.target.value })}
                  className="text-xs px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none">
                  {[50,100,150,200,250,500].map(p => <option key={p} value={p}>{p} pts</option>)}
                </select>
              </div>
            </div>
            <textarea
              value={currentQ.questionText}
              onChange={e => updateQuestion({ questionText: e.target.value })}
              placeholder="Type your question here..."
              rows={3}
              className="w-full px-4 py-3 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm resize-none font-medium"
            />
            {isChoice(currentQ) && (<div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Answer Options</p>
              <p className="text-xs text-gray-400 mb-3">Click the circle to mark the correct answer</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQ.options.map((opt, i) => (
                  <div key={i} className="flex items-center gap-2 p-3 rounded-xl border-2 transition-all"
                    style={{ borderColor: opt.isCorrect ? OPTION_COLORS[i] : '#e5e7eb', backgroundColor: opt.isCorrect ? OPTION_COLORS[i] + '15' : '' }}>
                    <button onClick={() => setCorrect(i)}
                      className="w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all"
                      style={{ borderColor: OPTION_COLORS[i], backgroundColor: opt.isCorrect ? OPTION_COLORS[i] : 'transparent' }}>
                      {opt.isCorrect && <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>}
                    </button>
                    <span className="font-bold text-xs flex-shrink-0" style={{ color: OPTION_COLORS[i] }}>{OPTION_LABELS[i]}</span>
                    <input type="text" value={opt.text} onChange={e => updateOption(i, e.target.value)}
                      placeholder={`Option ${OPTION_LABELS[i]}`}
                      className="flex-1 text-sm bg-transparent outline-none text-gray-700 dark:text-gray-300 placeholder-gray-300" />
                  </div>
                ))}
              </div>
            </div>)}

            {currentQ.questionType === 'short_answer' && (
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Accepted answers</p>
                <p className="text-xs text-gray-400 mb-2">One per line. Matching ignores capitalisation, extra spaces and end punctuation.</p>
                <textarea rows={3} value={currentQ.acceptedAnswers} onChange={e => updateQuestion({ acceptedAnswers: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" />
              </div>
            )}
            {currentQ.questionType === 'essay' && <p className="text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2">Essay answers are graded by you after submission (Results → Review). Add a model answer in the explanation below.</p>}

            {selfPaced && (
              <div className="space-y-3 border-t border-gray-100 dark:border-gray-800 pt-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Shown to students after submission</p>
                <textarea rows={2} value={currentQ.explanation} onChange={e => updateQuestion({ explanation: e.target.value })}
                  placeholder="Explanation: why is the correct answer correct? (e.g. CPU stands for Central Processing Unit. It executes instructions…)"
                  className="w-full px-3 py-2 rounded-xl border-2 border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" />
                {isChoice(currentQ) && currentQ.options.map((o, i) => (
                  <input key={i} value={o.explanation || ''} onChange={e => { const opts = [...currentQ.options]; opts[i] = { ...opts[i], explanation: e.target.value }; updateQuestion({ options: opts }); }}
                    placeholder={`Why is option ${OPTION_LABELS[i]} ${o.isCorrect ? 'correct' : 'wrong'}? (optional)`}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-xs" />
                ))}
                <input value={currentQ.learningTip} onChange={e => updateQuestion({ learningTip: e.target.value })} placeholder="💡 Learning tip (optional)"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" />
                <input value={currentQ.topic} onChange={e => updateQuestion({ topic: e.target.value })} placeholder="Topic of this question (e.g. SQL Joins) — drives personalised recommendations"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm" />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step: Review */}
      {step === 'review' && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6 space-y-4">
          <h2 className="font-display font-bold text-gray-900 dark:text-white text-lg">Quiz Summary</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Title', value: quizInfo.title || 'Untitled' },
              { label: 'Questions', value: questions.length },
              { label: 'Time/Question', value: `${quizInfo.timeLimit}s` },
              { label: 'Total Points', value: questions.reduce((a, q) => a + q.points, 0) },
            ].map(s => (
              <div key={s.label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3">
                <p className="text-xs text-gray-400 mb-0.5">{s.label}</p>
                <p className="font-bold text-gray-900 dark:text-white">{s.value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {questions.map((q, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800">
                <span className="font-bold text-primary-600 text-sm w-6 flex-shrink-0">Q{i+1}</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{q.questionText || 'No text'}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{isChoice(q) ? q.options.filter(o=>o.isCorrect).map(o=>o.text).join(', ') : q.questionType === 'essay' ? 'Essay (manual grading)' : q.acceptedAnswers.split('\n')[0]} ✓ · {q.points}pts · {q.timeLimit}s</p>
                </div>
              </div>
            ))}
          </div>
          <button onClick={handleSave} disabled={saving}
            className="w-full bg-primary-600 text-white py-3 rounded-xl font-bold hover:bg-primary-700 transition-colors disabled:opacity-60">
            {saving ? 'Saving...' : isEditing ? '💾 Update Quiz' : '🚀 Create Quiz'}
          </button>
        </div>
      )}
    </div>
  );
};

export default QuizBuilderPage;
