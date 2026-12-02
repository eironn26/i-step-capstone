const Quiz = require('../models/Quiz');
const { awardXp } = require('./gamificationController');
const { query } = require('../config/database');
const { assertClassroomTeacher } = require('../middleware/access');

const NEW_FIELDS = ['assessmentType','deliveryMode','gradingPeriod','topic','isPractice','revealPolicy','dueAt','totalTimeLimit'];
const pickNew = (body) => Object.fromEntries(NEW_FIELDS.filter((k) => body[k] !== undefined && body[k] !== '').map((k) => [k, body[k]]));
const ENUMS = {
  assessmentType: ['quiz','exam'], deliveryMode: ['live','self_paced'], gradingPeriod: ['midterm','finals'],
  revealPolicy: ['after_submit','after_due','manual']
};
const validateNew = (f) => {
  for (const [k, allowed] of Object.entries(ENUMS)) if (f[k] !== undefined && !allowed.includes(f[k])) return `Invalid ${k}`;
  if (f.dueAt && Number.isNaN(new Date(f.dueAt).getTime())) return 'Invalid due date';
  if (f.totalTimeLimit !== undefined && (!Number.isFinite(Number(f.totalTimeLimit)) || Number(f.totalTimeLimit) < 0)) return 'Invalid time limit';
  return null;
};
/** Teachers may only attach quizzes to classrooms they teach; only the creator (or admin) edits a quiz. */
const assertOwnsQuiz = async (user, quizId) => {
  const r = await query('SELECT creator_id FROM quizzes WHERE id = $1', [quizId]);
  if (!r.rows.length) return { status: 404, message: 'Quiz not found' };
  if (user.role !== 'admin' && r.rows[0].creator_id !== user.id) return { status: 403, message: 'You can only modify your own quizzes' };
  return null;
};

// ============================================================
// CREATE QUIZ
// ============================================================
exports.createQuiz = async (req, res) => {
  try {
    const {
      title, description, classroomId, coverImageUrl,
      timeLimit, isRandomized, showLeaderboard,
      allowRetakes, maxRetakes
    } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Title is required' });
    }
    const extra = pickNew(req.body);
    const bad = validateNew(extra);
    if (bad) return res.status(400).json({ success: false, message: bad });
    if (classroomId) await assertClassroomTeacher(req.user, classroomId);

    const quiz = await Quiz.create({
      ...extra,
      title,
      description,
      classroomId,
      creatorId: req.user.id,
      coverImageUrl,
      timeLimit,
      isRandomized,
      showLeaderboard,
      allowRetakes,
      maxRetakes
    });

    res.status(201).json({ success: true, data: quiz });
  } catch (err) {
    console.error('createQuiz error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

// ============================================================
// GET MY QUIZZES (teacher's own)
// ============================================================
exports.getMyQuizzes = async (req, res) => {
  try {
    console.log('👤 user id:', req.user.id);
    const quizzes = await Quiz.findByCreator(req.user.id);
    console.log('📦 quizzes found:', quizzes.length);
    res.json({ success: true, data: quizzes });
  } catch (err) {
    console.error('getMyQuizzes error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// GET QUIZZES IN A CLASSROOM
// ============================================================
exports.getClassroomQuizzes = async (req, res) => {
  try {
    const quizzes = await Quiz.findByClassroom(req.params.classroomId);
    res.json({ success: true, data: quizzes });
  } catch (err) {
    console.error('getClassroomQuizzes error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// GET SINGLE QUIZ (with questions + options)
// ============================================================
exports.getQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);

    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }

    if (req.user.role === 'student') {
      // students must never receive answers / explanations from this endpoint
      quiz.questions = (quiz.questions || []).map((q) => ({
        id: q.id, question_text: q.question_text, question_type: q.question_type, image_url: q.image_url,
        time_limit: q.time_limit, points: q.points, order_index: q.order_index,
        options: (q.options || []).map((o) => ({ id: o.id, text: o.text, imageUrl: o.imageUrl, orderIndex: o.orderIndex }))
      }));
    }

    res.json({ success: true, data: quiz });
  } catch (err) {
    console.error('getQuiz error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// UPDATE QUIZ
// ============================================================
exports.updateQuiz = async (req, res) => {
  try {
    const denied = await assertOwnsQuiz(req.user, req.params.quizId);
    if (denied) return res.status(denied.status).json({ success: false, message: denied.message });
    const bad = validateNew(pickNew(req.body));
    if (bad) return res.status(400).json({ success: false, message: bad });
    if (req.body.classroomId) await assertClassroomTeacher(req.user, req.body.classroomId);
    const updated = await Quiz.update(req.params.quizId, { ...req.body, ...pickNew(req.body) });

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('updateQuiz error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

// ============================================================
// ADD QUESTION TO QUIZ
// ============================================================
exports.addQuestion = async (req, res) => {
  try {
    const { questionText, questionType, imageUrl, timeLimit, points, explanation, options, orderIndex, learningTip, topic, acceptedAnswers } = req.body;
    const denied = await assertOwnsQuiz(req.user, req.params.quizId);
    if (denied) return res.status(denied.status).json({ success: false, message: denied.message });

    if (!questionText) {
      return res.status(400).json({ success: false, message: 'questionText is required' });
    }
    const type = questionType || 'multiple_choice';
    if (!['multiple_choice', 'true_false', 'image_choice', 'short_answer', 'essay'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid question type' });
    }
    const needsOptions = ['multiple_choice', 'true_false', 'image_choice'].includes(type);
    if (needsOptions) {
      if (!options || options.length < 2) {
        return res.status(400).json({ success: false, message: 'At least 2 answer options are required' });
      }
      if (!options.some(o => o.isCorrect)) {
        return res.status(400).json({ success: false, message: 'At least one option must be marked as correct' });
      }
    }

    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }

    const question = await Quiz.addQuestion(req.params.quizId, {
      questionText,
      questionType,
      imageUrl,
      timeLimit,
      points,
      explanation,
      learningTip,
      topic,
      acceptedAnswers,
      options: needsOptions ? options : [],
      orderIndex: orderIndex ?? quiz.questions.length
    });

    res.status(201).json({ success: true, data: question });
  } catch (err) {
    console.error('addQuestion error:', err);
    res.status(err.statusCode || 500).json({ success: false, message: err.message });
  }
};

// ============================================================
// LAUNCH QUIZ — creates session, returns game PIN
// ============================================================
exports.launchQuiz = async (req, res) => {
  try {
    const quiz = await Quiz.findById(req.params.quizId);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Quiz not found' });
    }
    if (!quiz.questions || quiz.questions.length === 0) {
      return res.status(400).json({ success: false, message: 'Cannot launch a quiz with no questions' });
    }
    if (quiz.delivery_mode === 'self_paced') {
      return res.status(400).json({ success: false, message: 'Self-paced assessments are published, not launched live' });
    }
    const denied = await assertOwnsQuiz(req.user, req.params.quizId);
    if (denied) return res.status(denied.status).json({ success: false, message: denied.message });

    const gamePin = String(Math.floor(100000 + Math.random() * 900000));
    const session = await Quiz.launch(req.params.quizId, req.user.id, gamePin);

    res.json({ success: true, data: { session, gamePin } });
  } catch (err) {
    console.error('launchQuiz error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// JOIN QUIZ SESSION via game PIN
// ============================================================
exports.joinQuizSession = async (req, res) => {
  try {
    const { gamePin, nickname } = req.body;

    if (!gamePin) {
      return res.status(400).json({ success: false, message: 'gamePin is required' });
    }

    const quiz = await Quiz.findByGamePin(gamePin);
    if (!quiz) {
      return res.status(404).json({ success: false, message: 'Invalid or expired game PIN' });
    }

    const participant = await Quiz.joinSession(quiz.session_id, req.user.id, nickname);

    res.json({
      success: true,
      data: {
        sessionId: quiz.session_id,
        quizId: quiz.id,
        title: quiz.title,
        participant
      }
    });
  } catch (err) {
    console.error('joinQuizSession error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// SUBMIT ANSWER — server computes correctness + points
// ============================================================
exports.submitAnswer = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { questionId, answerOptionId, answerText, responseTimeMs } = req.body;

    if (!questionId) {
      return res.status(400).json({ success: false, message: 'questionId is required' });
    }

    // Find (or create) the participant row for this user
    let participant = await Quiz.findParticipant(sessionId, req.user.id);
    if (!participant) {
      participant = await Quiz.joinSession(sessionId, req.user.id, req.user.username);
    }

    // Server checks if the answer is correct (never trust the client)
    const q = await Quiz.checkAnswer(questionId, answerOptionId);
    if (!q) {
      return res.status(404).json({ success: false, message: 'Question not found' });
    }

    const isCorrect = q.is_correct;
    let pointsEarned = 0;

    if (isCorrect) {
      const limitMs = (q.time_limit || 30) * 1000;
      const used = Math.min(Math.max(Number(responseTimeMs) || limitMs, 0), limitMs);
      // 50% base points + up to 50% bonus depending on speed
      pointsEarned = Math.round(q.points * (0.5 + 0.5 * (1 - used / limitMs)));
    }

    await Quiz.submitAnswer({
      sessionId,
      participantId: participant.id,
      questionId,
      answerOptionId,
      answerText,
      isCorrect,
      pointsEarned,
      responseTimeMs
    });

    // Give XP so it shows up on the global leaderboard
    if (pointsEarned > 0) {
      await awardXp(req.user.id, pointsEarned, 'Correct quiz answer', 'quiz', sessionId);
    }

    // camelCase to match the frontend
    res.json({ success: true, data: { isCorrect, pointsEarned } });
  } catch (err) {
    console.error('submitAnswer error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// DELETE ALL QUESTIONS (called before re-saving on edit)
// ============================================================
exports.deleteQuestions = async (req, res) => {
  try {
    const denied = await assertOwnsQuiz(req.user, req.params.quizId);
    if (denied) return res.status(denied.status).json({ success: false, message: denied.message });
    const used = await query('SELECT COUNT(*)::int AS n FROM assessment_attempts WHERE quiz_id = $1', [req.params.quizId]);
    if (used.rows[0].n > 0) {
      return res.status(409).json({ success: false, message: 'Students have already taken this assessment, so its questions can no longer be replaced. Duplicate it instead.' });
    }
    await Quiz.deleteQuestions(req.params.quizId);
    res.json({ success: true });
  } catch (err) {
    console.error('deleteQuestions error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// ============================================================
// GET LEADERBOARD FOR A SESSION
// ============================================================
exports.getLeaderboard = async (req, res) => {
  try {
    const leaderboard = await Quiz.getLeaderboard(req.params.sessionId);
    res.json({ success: true, data: leaderboard });
  } catch (err) {
    console.error('getLeaderboard error:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};