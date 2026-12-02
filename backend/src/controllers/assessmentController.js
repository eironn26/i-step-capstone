const { query, getClient } = require('../config/database');
const { asyncHandler, createError } = require('../middleware/errorHandler');
const { assertClassroomTeacher } = require('../middleware/access');
const { round2, performanceLabel } = require('../services/gradeCalculator');
const { awardXp } = require('./gamificationController');

const CHOICE_TYPES = ['multiple_choice', 'true_false', 'image_choice'];
const notify = (userId, type, title, message, data = {}) =>
  query('INSERT INTO notifications (user_id, type, title, message, data) VALUES ($1,$2,$3,$4,$5)',
    [userId, type, title, message, JSON.stringify(data)]).catch(() => {});

const normalize = (s) => String(s || '').toLowerCase().normalize('NFKC').replace(/[\s]+/g, ' ').replace(/^[\s.,;:!?'"“”‘’-]+|[\s.,;:!?'"“”‘’-]+$/g, '').trim();
const acceptedList = (q, correctOptionTexts) => {
  const fromField = String(q.accepted_answers || '').split(/\r?\n|\|\|/).map((x) => x.trim()).filter(Boolean);
  return fromField.length ? fromField : correctOptionTexts;
};

// deterministic shuffle so a resumed attempt shows the same order
const seeded = (seedStr) => {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const shuffle = (arr, seed) => { const r = seeded(seed); const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const canRevealAnswers = (quiz, attempt, isTeacher, now = new Date()) => {
  if (isTeacher) return true;
  if (!attempt || attempt.status === 'in_progress') return false;
  if (quiz.reveal_policy === 'after_submit') return true;
  if (quiz.reveal_policy === 'after_due') return !!quiz.due_at && now >= new Date(quiz.due_at);
  return !!quiz.answers_released; // manual
};

const loadQuizWithQuestions = async (quizId) => {
  const q = await query('SELECT * FROM quizzes WHERE id = $1', [quizId]);
  if (!q.rows.length) throw createError('Assessment not found', 404);
  const qs = await query('SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index', [quizId]);
  const ids = qs.rows.map((x) => x.id);
  const opts = ids.length
    ? await query('SELECT * FROM answer_options WHERE question_id = ANY($1::uuid[]) ORDER BY order_index', [ids])
    : { rows: [] };
  const byQ = {};
  opts.rows.forEach((o) => { (byQ[o.question_id] = byQ[o.question_id] || []).push(o); });
  return { quiz: q.rows[0], questions: qs.rows.map((x) => ({ ...x, options: byQ[x.id] || [] })) };
};

const requireSelfPaced = (quiz) => {
  if (quiz.delivery_mode !== 'self_paced') throw createError('This is a live quiz, not a self-paced assessment', 400);
};

const isMember = async (classroomId, userId) => {
  const r = await query('SELECT 1 FROM classroom_members WHERE classroom_id = $1 AND user_id = $2 AND is_active = true', [classroomId, userId]);
  return r.rows.length > 0;
};

// ============================================================
// LIST  GET /assessments?classroomId=
// ============================================================
const listAssessments = asyncHandler(async (req, res) => {
  const { classroomId } = req.query;
  if (req.user.role === 'student') {
    const r = await query(
      `SELECT q.id, q.title, q.description, q.assessment_type, q.grading_period, q.topic, q.is_practice, q.due_at,
              q.allow_retakes, q.max_retakes, q.total_time_limit, q.reveal_policy, q.answers_released, q.classroom_id,
              c.name AS classroom_name, c.color_theme,
              (SELECT COUNT(*)::int FROM questions x WHERE x.quiz_id = q.id) AS question_count,
              (SELECT COALESCE(SUM(points),0)::int FROM questions x WHERE x.quiz_id = q.id) AS total_points
       FROM quizzes q
       JOIN classrooms c ON c.id = q.classroom_id
       JOIN classroom_members cm ON cm.classroom_id = q.classroom_id AND cm.user_id = $1 AND cm.is_active = true
       WHERE q.is_published = true AND q.delivery_mode = 'self_paced' AND ($2::uuid IS NULL OR q.classroom_id = $2::uuid)
       ORDER BY q.due_at NULLS LAST, q.created_at DESC`, [req.user.id, classroomId || null]);
    const att = await query(
      `SELECT id, quiz_id, attempt_no, status, percent, needs_review, submitted_at FROM assessment_attempts
       WHERE student_id = $1 ORDER BY attempt_no`, [req.user.id]);
    const now = new Date();
    const data = r.rows.map((q) => {
      const mine = att.rows.filter((a) => a.quiz_id === q.id);
      const done = mine.filter((a) => a.status !== 'in_progress');
      const inProg = mine.find((a) => a.status === 'in_progress');
      const limit = q.allow_retakes ? Math.max(Number(q.max_retakes) || 1, 1) : 1;
      const closed = !!q.due_at && new Date(q.due_at) < now;
      const bestPercent = done.reduce((m, a) => (a.percent !== null && (m === null || Number(a.percent) > m) ? Number(a.percent) : m), null);
      let state = 'available';
      if (inProg) state = 'in_progress';
      else if (done.length && (done.length >= limit || closed)) state = 'completed';
      else if (done.length) state = 'retake_available';
      else if (closed) state = 'closed';
      const latest = done[done.length - 1];
      return {
        ...q, state, attemptsUsed: done.length, attemptLimit: limit, bestPercent,
        latestAttemptId: latest ? latest.id : null, inProgressAttemptId: inProg ? inProg.id : null,
        needsReview: done.some((a) => a.needs_review)
      };
    });
    return res.json({ success: true, data });
  }
  // teacher / admin: assessments of classrooms they teach
  const r = await query(
    `SELECT q.*, c.name AS classroom_name,
            (SELECT COUNT(*)::int FROM questions x WHERE x.quiz_id = q.id) AS question_count,
            (SELECT COUNT(*)::int FROM assessment_attempts a WHERE a.quiz_id = q.id AND a.status <> 'in_progress') AS attempt_count,
            (SELECT COUNT(*)::int FROM assessment_attempts a WHERE a.quiz_id = q.id AND a.needs_review = true AND a.status <> 'in_progress') AS review_count,
            (SELECT ROUND(AVG(a.percent), 2) FROM assessment_attempts a WHERE a.quiz_id = q.id AND a.status <> 'in_progress') AS avg_percent
     FROM quizzes q JOIN classrooms c ON c.id = q.classroom_id
     WHERE q.delivery_mode = 'self_paced' AND ($1::text = 'admin' OR c.teacher_id = $2) AND ($3::uuid IS NULL OR q.classroom_id = $3::uuid)
     ORDER BY q.created_at DESC`, [req.user.role, req.user.id, classroomId || null]);
  res.json({ success: true, data: r.rows });
});

// ============================================================
// START  POST /assessments/:quizId/start
// ============================================================
const startAttempt = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') throw createError('Only students can take assessments', 403);
  const { quiz, questions } = await loadQuizWithQuestions(req.params.quizId);
  requireSelfPaced(quiz);
  if (!quiz.is_published) throw createError('This assessment is not published yet', 403);
  if (!quiz.classroom_id || !(await isMember(quiz.classroom_id, req.user.id))) throw createError('You are not enrolled in this class', 403);
  if (!questions.length) throw createError('This assessment has no questions', 400);
  if (quiz.due_at && new Date(quiz.due_at) < new Date()) throw createError('This assessment is already closed', 403);

  const mine = await query('SELECT * FROM assessment_attempts WHERE quiz_id = $1 AND student_id = $2 ORDER BY attempt_no', [quiz.id, req.user.id]);
  let attempt = mine.rows.find((a) => a.status === 'in_progress');
  if (!attempt) {
    const limit = quiz.allow_retakes ? Math.max(Number(quiz.max_retakes) || 1, 1) : 1;
    if (mine.rows.length >= limit) throw createError('You have used all of your attempts', 409);
    const ins = await query(
      'INSERT INTO assessment_attempts (quiz_id, student_id, attempt_no) VALUES ($1,$2,$3) RETURNING *',
      [quiz.id, req.user.id, mine.rows.length + 1]);
    attempt = ins.rows[0];
  }

  let list = questions.map((q) => ({
    id: q.id, text: q.question_text, type: q.question_type, imageUrl: q.image_url, points: q.points,
    options: q.options.map((o) => ({ id: o.id, text: o.option_text, imageUrl: o.image_url }))
  }));
  if (quiz.is_randomized) list = shuffle(list, attempt.id);

  res.json({
    success: true,
    data: {
      attempt: { id: attempt.id, attemptNo: attempt.attempt_no, startedAt: attempt.started_at },
      quiz: { id: quiz.id, title: quiz.title, description: quiz.description, assessmentType: quiz.assessment_type, dueAt: quiz.due_at, timeLimitSeconds: quiz.total_time_limit },
      questions: list
    }
  });
});

// ============================================================
// SUBMIT  POST /assessments/attempts/:attemptId/submit
// body: { answers: [{ questionId, optionId?, text? }] }
// ============================================================
const loadOwnAttempt = async (attemptId, userId) => {
  const r = await query('SELECT * FROM assessment_attempts WHERE id = $1', [attemptId]);
  if (!r.rows.length) throw createError('Attempt not found', 404);
  if (r.rows[0].student_id !== userId) throw createError('This is not your attempt', 403);
  return r.rows[0];
};

const submitAttempt = asyncHandler(async (req, res) => {
  const attempt = await loadOwnAttempt(req.params.attemptId, req.user.id);
  if (attempt.status !== 'in_progress') throw createError('This attempt was already submitted', 409);
  const { quiz, questions } = await loadQuizWithQuestions(attempt.quiz_id);
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  const byQ = new Map(answers.map((a) => [a.questionId, a]));

  let score = 0, max = 0, needsReview = false;
  const rows = questions.map((q) => {
    max += Number(q.points) || 0;
    const a = byQ.get(q.id) || {};
    const text = typeof a.text === 'string' ? a.text.slice(0, 10000) : null;
    let optionId = null, correct = false, graded = true;

    if (CHOICE_TYPES.includes(q.question_type)) {
      const opt = q.options.find((o) => o.id === a.optionId);
      optionId = opt ? opt.id : null;
      correct = !!(opt && opt.is_correct);
    } else if (q.question_type === 'short_answer') {
      const accepted = acceptedList(q, q.options.filter((o) => o.is_correct).map((o) => o.option_text)).map(normalize);
      if (!accepted.length) { graded = false; } // no key defined → teacher reviews
      else correct = !!text && accepted.includes(normalize(text));
      if (!text || !text.trim()) { correct = false; graded = true; }
    } else { // essay
      graded = !text || !text.trim();             // blank essay = 0, otherwise teacher grades
      correct = false;
    }
    const pts = correct ? Number(q.points) : 0;
    if (graded) score += pts; else needsReview = true;
    return { q, optionId, text, isCorrect: graded ? correct : null, points: pts };
  });

  const timeLimit = quiz.total_time_limit ? Number(quiz.total_time_limit) : null;
  const spent = Math.max(0, Math.round((Date.now() - new Date(attempt.started_at).getTime()) / 1000));
  const late = !!(timeLimit && spent > timeLimit + 30);

  const client = await getClient();
  try {
    await client.query('BEGIN');
    for (const r of rows) {
      await client.query(
        `INSERT INTO assessment_responses (attempt_id, question_id, option_id, answer_text, is_correct, points_awarded)
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (attempt_id, question_id) DO UPDATE SET option_id = EXCLUDED.option_id, answer_text = EXCLUDED.answer_text,
           is_correct = EXCLUDED.is_correct, points_awarded = EXCLUDED.points_awarded`,
        [attempt.id, r.q.id, r.optionId, r.text, r.isCorrect, r.points]);
    }
    await client.query(
      `UPDATE assessment_attempts SET status = $1, submitted_at = NOW(), score = $2, max_score = $3, percent = $4,
         needs_review = $5, is_late = $6, time_spent_seconds = $7 WHERE id = $8`,
      [needsReview ? 'submitted' : 'graded', round2(score), round2(max), max > 0 ? round2((score / max) * 100) : 0, needsReview, late, spent, attempt.id]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }

  if (attempt.attempt_no === 1) {
    awardXp(req.user.id, parseInt(process.env.XP_PER_QUIZ_COMPLETION) || 50, `Completed ${quiz.title}`, 'quiz', quiz.id);
  }
  res.json({ success: true, data: await buildResult(attempt.id, req.user, false) });
});

// ============================================================
// RESULT  GET /assessments/attempts/:attemptId/result
// ============================================================
const buildResult = async (attemptId, user, isTeacher) => {
  const a = await query('SELECT * FROM assessment_attempts WHERE id = $1', [attemptId]);
  const attempt = a.rows[0];
  const { quiz, questions } = await loadQuizWithQuestions(attempt.quiz_id);
  const resp = await query('SELECT * FROM assessment_responses WHERE attempt_id = $1', [attemptId]);
  const byQ = new Map(resp.rows.map((r) => [r.question_id, r]));
  const reveal = canRevealAnswers(quiz, attempt, isTeacher);

  const correctCount = resp.rows.filter((r) => r.is_correct === true).length;
  const incorrectCount = resp.rows.filter((r) => r.is_correct === false).length;
  const pendingCount = questions.length - correctCount - incorrectCount;
  const percent = attempt.percent === null ? null : Number(attempt.percent);

  const out = {
    attempt: {
      id: attempt.id, attemptNo: attempt.attempt_no, status: attempt.status, submittedAt: attempt.submitted_at,
      needsReview: attempt.needs_review, timeSpentSeconds: attempt.time_spent_seconds, isLate: attempt.is_late
    },
    quiz: { id: quiz.id, title: quiz.title, assessmentType: quiz.assessment_type, revealPolicy: quiz.reveal_policy, dueAt: quiz.due_at, classroomId: quiz.classroom_id },
    summary: {
      score: Number(attempt.score), maxScore: Number(attempt.max_score), percent,
      label: performanceLabel(percent), correctCount, incorrectCount, pendingCount, totalQuestions: questions.length
    },
    reveal,
    revealMessage: reveal ? null : (
      quiz.reveal_policy === 'after_due' ? 'Correct answers and explanations will be shown after the due date.'
        : quiz.reveal_policy === 'manual' ? 'Your teacher will release the correct answers and explanations later.'
          : 'Answers are not available yet.'),
    questions: null
  };
  if (!reveal) return out;

  out.questions = questions.map((q) => {
    const r = byQ.get(q.id) || {};
    const correctOpts = q.options.filter((o) => o.is_correct);
    const chosen = q.options.find((o) => o.id === r.option_id);
    const isChoice = CHOICE_TYPES.includes(q.question_type);
    const yourAnswer = isChoice ? (chosen ? chosen.option_text : null) : (r.answer_text || null);
    const accepted = q.question_type === 'short_answer' ? acceptedList(q, correctOpts.map((o) => o.option_text)) : [];
    const correctAnswer = isChoice ? correctOpts.map((o) => o.option_text).join(' / ')
      : q.question_type === 'short_answer' ? accepted.join(' / ') : null;
    let whyWrong = null;
    if (r.is_correct === false) {
      if (!yourAnswer) whyWrong = 'You did not answer this question.';
      else if (chosen && chosen.explanation) whyWrong = chosen.explanation;
      else if (correctAnswer) whyWrong = `“${yourAnswer}” is not the right answer here. The correct answer is “${correctAnswer}”.`;
    }
    return {
      id: q.id, text: q.question_text, type: q.question_type, topic: q.topic, points: Number(q.points),
      pointsAwarded: Number(r.points_awarded || 0), isCorrect: r.is_correct === undefined ? false : r.is_correct,
      yourAnswer, correctAnswer, explanation: q.explanation || null, whyWrong, learningTip: q.learning_tip || null,
      teacherFeedback: r.teacher_feedback || null, responseId: r.id || null,
      options: isChoice ? q.options.map((o) => ({ id: o.id, text: o.option_text, isCorrect: o.is_correct, isYours: o.id === r.option_id, explanation: o.explanation || null })) : []
    };
  });
  return out;
};

const getResult = asyncHandler(async (req, res) => {
  const a = await query('SELECT a.*, q.classroom_id FROM assessment_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.id = $1', [req.params.attemptId]);
  if (!a.rows.length) throw createError('Attempt not found', 404);
  const row = a.rows[0];
  let isTeacher = false;
  if (row.student_id !== req.user.id) {
    if (!['teacher', 'admin'].includes(req.user.role)) throw createError('You can only view your own results', 403);
    await assertClassroomTeacher(req.user, row.classroom_id);
    isTeacher = true;
  }
  if (row.status === 'in_progress') throw createError('This attempt has not been submitted yet', 400);
  const data = await buildResult(row.id, req.user, isTeacher);
  if (isTeacher) {
    const s = await query('SELECT first_name, last_name FROM users WHERE id = $1', [row.student_id]);
    data.student = { id: row.student_id, name: `${s.rows[0].first_name} ${s.rows[0].last_name}` };
  }
  res.json({ success: true, data });
});

// ============================================================
// TEACHER: attempts list, essay grading, release answers
// ============================================================
const quizForTeacher = async (user, quizId) => {
  const r = await query('SELECT * FROM quizzes WHERE id = $1', [quizId]);
  if (!r.rows.length) throw createError('Assessment not found', 404);
  if (!r.rows[0].classroom_id) throw createError('This assessment is not attached to a class', 400);
  await assertClassroomTeacher(user, r.rows[0].classroom_id);
  return r.rows[0];
};

const listAttempts = asyncHandler(async (req, res) => {
  const quiz = await quizForTeacher(req.user, req.params.quizId);
  const r = await query(
    `SELECT a.id, a.student_id, u.first_name, u.last_name, a.attempt_no, a.status, a.score, a.max_score, a.percent,
            a.needs_review, a.is_late, a.submitted_at, a.time_spent_seconds,
            (SELECT COUNT(*)::int FROM paste_attempts p WHERE p.attempt_id = a.id) AS paste_attempts
     FROM assessment_attempts a JOIN users u ON u.id = a.student_id
     WHERE a.quiz_id = $1 AND a.status <> 'in_progress' ORDER BY a.submitted_at DESC`, [quiz.id]);
  // students who have not taken it yet
  const missing = await query(
    `SELECT u.id, u.first_name, u.last_name FROM classroom_members cm JOIN users u ON u.id = cm.user_id
     WHERE cm.classroom_id = $1 AND cm.is_active = true
       AND NOT EXISTS (SELECT 1 FROM assessment_attempts a WHERE a.quiz_id = $2 AND a.student_id = u.id AND a.status <> 'in_progress')
     ORDER BY u.last_name`, [quiz.classroom_id, quiz.id]);
  res.json({ success: true, data: { quiz, attempts: r.rows, notTaken: missing.rows } });
});

/** GET /assessments/attempts/:attemptId/review — essays/short answers waiting for a grade (teacher) */
const listAttemptResponses = asyncHandler(async (req, res) => {
  const a = await query('SELECT a.*, q.classroom_id FROM assessment_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.id = $1', [req.params.attemptId]);
  if (!a.rows.length) throw createError('Attempt not found', 404);
  await assertClassroomTeacher(req.user, a.rows[0].classroom_id);
  const data = await buildResult(a.rows[0].id, req.user, true);
  res.json({ success: true, data });
});

const gradeResponse = asyncHandler(async (req, res) => {
  const r = await query(
    `SELECT r.id, r.attempt_id, q.points, q.question_text, a.student_id, a.quiz_id, qz.classroom_id, qz.title
     FROM assessment_responses r JOIN questions q ON q.id = r.question_id
     JOIN assessment_attempts a ON a.id = r.attempt_id JOIN quizzes qz ON qz.id = a.quiz_id WHERE r.id = $1`, [req.params.responseId]);
  if (!r.rows.length) throw createError('Response not found', 404);
  const row = r.rows[0];
  await assertClassroomTeacher(req.user, row.classroom_id);
  const pts = Number(req.body.points);
  if (!Number.isFinite(pts) || pts < 0 || pts > Number(row.points)) throw createError(`Points must be between 0 and ${row.points}`, 400);

  await query('UPDATE assessment_responses SET points_awarded = $1, is_correct = $2, teacher_feedback = $3 WHERE id = $4',
    [pts, pts >= Number(row.points), req.body.feedback || null, row.id]);
  const agg = await query(
    `SELECT COALESCE(SUM(points_awarded),0) AS score, COUNT(*) FILTER (WHERE is_correct IS NULL)::int AS pending
     FROM assessment_responses WHERE attempt_id = $1`, [row.attempt_id]);
  const att = await query('SELECT max_score FROM assessment_attempts WHERE id = $1', [row.attempt_id]);
  const max = Number(att.rows[0].max_score);
  const score = Number(agg.rows[0].score);
  const pending = agg.rows[0].pending;
  await query('UPDATE assessment_attempts SET score = $1, percent = $2, needs_review = $3, status = $4 WHERE id = $5',
    [round2(score), max > 0 ? round2((score / max) * 100) : 0, pending > 0, pending > 0 ? 'submitted' : 'graded', row.attempt_id]);
  if (pending === 0) notify(row.student_id, 'grade', 'Your assessment was graded', `“${row.title}” has been fully graded.`, { attemptId: row.attempt_id });
  res.json({ success: true, data: { score: round2(score), percent: max > 0 ? round2((score / max) * 100) : 0, pending } });
});

const releaseAnswers = asyncHandler(async (req, res) => {
  const quiz = await quizForTeacher(req.user, req.params.quizId);
  const released = req.body.released !== false;
  await query('UPDATE quizzes SET answers_released = $1, updated_at = NOW() WHERE id = $2', [released, quiz.id]);
  res.json({ success: true, data: { released } });
});

// ============================================================
// Anti copy-paste: log a blocked paste (deterrent only)
// ============================================================
const logPasteAttempt = asyncHandler(async (req, res) => {
  const attempt = await loadOwnAttempt(req.params.attemptId, req.user.id);
  if (attempt.status !== 'in_progress') return res.json({ success: true });
  const c = await query('SELECT COUNT(*)::int AS n FROM paste_attempts WHERE attempt_id = $1', [attempt.id]);
  if (c.rows[0].n < 200) {
    await query('INSERT INTO paste_attempts (attempt_id, student_id, question_id) VALUES ($1,$2,$3)',
      [attempt.id, req.user.id, req.body.questionId || null]);
  }
  res.json({ success: true });
});

module.exports = {
  listAssessments, startAttempt, submitAttempt, getResult, listAttempts, listAttemptResponses,
  gradeResponse, releaseAnswers, logPasteAttempt, canRevealAnswers, normalize
};
