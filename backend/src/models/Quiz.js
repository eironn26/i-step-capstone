const { query } = require('../config/database');

// ============================================================
// QUIZ MODEL — matches actual PostgreSQL schema
// Tables: quizzes, questions, answer_options,
//         quiz_sessions, quiz_participants, quiz_answers
// ============================================================

const Quiz = {

  // ----------------------------------------------------------
  // CREATE QUIZ
  // ----------------------------------------------------------
  async create({ title, description, classroomId, creatorId, coverImageUrl, timeLimit, isRandomized, showLeaderboard, allowRetakes, maxRetakes,
                assessmentType, deliveryMode, gradingPeriod, topic, isPractice, revealPolicy, dueAt, totalTimeLimit }) {
    const result = await query(
      `INSERT INTO quizzes
         (title, description, classroom_id, creator_id, cover_image_url,
          time_limit, is_randomized, show_leaderboard, allow_retakes, max_retakes,
          assessment_type, delivery_mode, grading_period, topic, is_practice, reveal_policy, due_at, total_time_limit)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING *`,
      [
        title,
        description || null,
        classroomId || null,
        creatorId,
        coverImageUrl || null,
        timeLimit || 30,
        isRandomized ?? true,
        showLeaderboard ?? true,
        allowRetakes ?? false,
        maxRetakes || 1,
        assessmentType || 'quiz',
        deliveryMode || 'live',
        gradingPeriod || 'midterm',
        topic || null,
        isPractice ?? false,
        revealPolicy || 'after_submit',
        dueAt || null,
        totalTimeLimit || null
      ]
    );
    return result.rows[0];
  },

  // ----------------------------------------------------------
  // GET ALL QUIZZES BY CREATOR
  // ----------------------------------------------------------
  async findByCreator(creatorId) {
    const result = await query(
      `SELECT q.*,
              COUNT(DISTINCT qs.id)::int AS question_count,
              COUNT(DISTINCT sess.id)::int AS session_count
       FROM quizzes q
       LEFT JOIN questions qs ON qs.quiz_id = q.id
       LEFT JOIN quiz_sessions sess ON sess.quiz_id = q.id
       WHERE q.creator_id = $1
       GROUP BY q.id
       ORDER BY q.created_at DESC`,
      [creatorId]
    );
    return result.rows;
  },

  // ----------------------------------------------------------
  // GET QUIZZES BY CLASSROOM
  // ----------------------------------------------------------
  async findByClassroom(classroomId) {
    const result = await query(
      `SELECT q.*,
              COUNT(DISTINCT qs.id)::int AS question_count
       FROM quizzes q
       LEFT JOIN questions qs ON qs.quiz_id = q.id
       WHERE q.classroom_id = $1
       GROUP BY q.id
       ORDER BY q.created_at DESC`,
      [classroomId]
    );
    return result.rows;
  },

  // ----------------------------------------------------------
  // GET SINGLE QUIZ (with questions + answer options)
  // ----------------------------------------------------------
  async findById(quizId) {
    const quizResult = await query(
      `SELECT * FROM quizzes WHERE id = $1`,
      [quizId]
    );
    if (quizResult.rows.length === 0) return null;

    const quiz = quizResult.rows[0];

    const questionsResult = await query(
      `SELECT
         q.id, q.question_text, q.question_type, q.image_url,
         q.time_limit, q.points, q.order_index, q.explanation,
         q.learning_tip, q.topic, q.accepted_answers,
         json_agg(
           json_build_object(
             'id',          ao.id,
             'text',        ao.option_text,
             'imageUrl',    ao.image_url,
             'isCorrect',   ao.is_correct,
             'explanation', ao.explanation,
             'orderIndex',  ao.order_index
           ) ORDER BY ao.order_index
         ) FILTER (WHERE ao.id IS NOT NULL) AS options
       FROM questions q
       LEFT JOIN answer_options ao ON ao.question_id = q.id
       WHERE q.quiz_id = $1
       GROUP BY q.id
       ORDER BY q.order_index`,
      [quizId]
    );

    quiz.questions = questionsResult.rows;
    return quiz;
  },

  // ----------------------------------------------------------
  // FIND QUIZ BY GAME PIN (live check via quiz_sessions)
  // ----------------------------------------------------------
  async findByGamePin(gamePin) {
    const result = await query(
      `SELECT q.*, s.id AS session_id
       FROM quizzes q
       JOIN quiz_sessions s ON s.quiz_id = q.id
       WHERE s.game_pin = $1 AND s.is_active = true
       LIMIT 1`,
      [gamePin]
    );
    return result.rows[0] || null;
  },

  // ----------------------------------------------------------
  // UPDATE QUIZ
  // ----------------------------------------------------------
  async update(quizId, fields) {
    const {
      title, description, classroomId, coverImageUrl,
      timeLimit, isRandomized, showLeaderboard,
      allowRetakes, maxRetakes, isPublished,
      assessmentType, deliveryMode, gradingPeriod, topic, isPractice, revealPolicy, dueAt, totalTimeLimit
    } = fields;

    const result = await query(
      `UPDATE quizzes SET
         title             = COALESCE($1,  title),
         description       = COALESCE($2,  description),
         classroom_id      = COALESCE($3,  classroom_id),
         cover_image_url   = COALESCE($4,  cover_image_url),
         time_limit        = COALESCE($5,  time_limit),
         is_randomized     = COALESCE($6,  is_randomized),
         show_leaderboard  = COALESCE($7,  show_leaderboard),
         allow_retakes     = COALESCE($8,  allow_retakes),
         max_retakes       = COALESCE($9,  max_retakes),
         is_published      = COALESCE($10, is_published),
         assessment_type   = COALESCE($11, assessment_type),
         delivery_mode     = COALESCE($12, delivery_mode),
         grading_period    = COALESCE($13, grading_period),
         topic             = COALESCE($14, topic),
         is_practice       = COALESCE($15, is_practice),
         reveal_policy     = COALESCE($16, reveal_policy),
         due_at            = COALESCE($17, due_at),
         total_time_limit  = COALESCE($18, total_time_limit),
         updated_at        = NOW()
       WHERE id = $19
       RETURNING *`,
      [
        title, description, classroomId, coverImageUrl,
        timeLimit, isRandomized, showLeaderboard,
        allowRetakes, maxRetakes, isPublished,
        assessmentType, deliveryMode, gradingPeriod, topic, isPractice, revealPolicy, dueAt, totalTimeLimit,
        quizId
      ]
    );
    return result.rows[0] || null;
  },

  // ----------------------------------------------------------
  // LAUNCH QUIZ — creates a quiz_session, sets quiz is_live
  // ----------------------------------------------------------
  async launch(quizId, hostId, gamePin) {
    // Mark quiz as live
    await query(
      `UPDATE quizzes SET is_live = true, game_pin = $1, updated_at = NOW() WHERE id = $2`,
      [gamePin, quizId]
    );

    // Create a session
    const sessionResult = await query(
      `INSERT INTO quiz_sessions (quiz_id, host_id, game_pin, started_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING *`,
      [quizId, hostId, gamePin]
    );
    return sessionResult.rows[0];
  },

  // ----------------------------------------------------------
  // ADD QUESTION + ANSWER OPTIONS
  // ----------------------------------------------------------
  async addQuestion(quizId, { questionText, questionType = 'multiple_choice', imageUrl, timeLimit, points, orderIndex, explanation, options, learningTip, topic, acceptedAnswers }) {
    const qResult = await query(
      `INSERT INTO questions
         (quiz_id, question_text, question_type, image_url, time_limit, points, order_index, explanation,
          learning_tip, topic, accepted_answers)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [quizId, questionText, questionType, imageUrl || null, timeLimit || 30, points || 100, orderIndex, explanation || null,
        learningTip || null, topic || null, acceptedAnswers || null]
    );
    const question = qResult.rows[0];

    // Insert answer options
    if (options && options.length > 0) {
      for (let i = 0; i < options.length; i++) {
        await query(
          `INSERT INTO answer_options (question_id, option_text, image_url, is_correct, order_index, explanation)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [question.id, options[i].text, options[i].imageUrl || null, options[i].isCorrect || false, i, options[i].explanation || null]
        );
      }
    }

    // Update total_points on quiz
    await query(
      `UPDATE quizzes SET total_points = (
         SELECT COALESCE(SUM(points),0) FROM questions WHERE quiz_id = $1
       ), updated_at = NOW() WHERE id = $1`,
      [quizId]
    );

    // Return question with options
    const full = await query(
      `SELECT q.*,
              json_agg(json_build_object(
                'id', ao.id, 'text', ao.option_text,
                'imageUrl', ao.image_url, 'isCorrect', ao.is_correct,
                'explanation', ao.explanation, 'orderIndex', ao.order_index
              ) ORDER BY ao.order_index) FILTER (WHERE ao.id IS NOT NULL) AS options
       FROM questions q
       LEFT JOIN answer_options ao ON ao.question_id = q.id
       WHERE q.id = $1
       GROUP BY q.id`,
      [question.id]
    );
    return full.rows[0];
  },

  // ----------------------------------------------------------
  // DELETE ALL QUESTIONS FOR A QUIZ (used when re-saving edited quiz)
  // ----------------------------------------------------------
  async deleteQuestions(quizId) {
    await query(`DELETE FROM questions WHERE quiz_id = $1`, [quizId]);
    await query(`UPDATE quizzes SET total_points = 0, updated_at = NOW() WHERE id = $1`, [quizId]);
  },

  // ----------------------------------------------------------
  // JOIN QUIZ SESSION — add participant
  // ----------------------------------------------------------
  async joinSession(sessionId, userId, nickname) {
    // Upsert participant (handles rejoins)
    const result = await query(
      `INSERT INTO quiz_participants (session_id, user_id, nickname)
       VALUES ($1,$2,$3)
       ON CONFLICT (session_id, user_id) DO UPDATE SET nickname = EXCLUDED.nickname
       RETURNING *`,
      [sessionId, userId, nickname || null]
    );
    return result.rows[0];
  },

  // ----------------------------------------------------------
  // FIND PARTICIPANT BY SESSION + USER
  // ----------------------------------------------------------
  async findParticipant(sessionId, userId) {
    const result = await query(
      `SELECT * FROM quiz_participants WHERE session_id = $1 AND user_id = $2`,
      [sessionId, userId]
    );
    return result.rows[0] || null;
  },

  // ----------------------------------------------------------
  // CHECK ANSWER (server-side) — returns points, time_limit, is_correct
  // ----------------------------------------------------------
  async checkAnswer(questionId, answerOptionId) {
    const result = await query(
      `SELECT q.points, q.time_limit,
              COALESCE(ao.is_correct, false) AS is_correct
       FROM questions q
       LEFT JOIN answer_options ao
         ON ao.id = $2 AND ao.question_id = q.id
       WHERE q.id = $1`,
      [questionId, answerOptionId || null]
    );
    return result.rows[0] || null;
  },

  // ----------------------------------------------------------
  // SUBMIT ANSWER
  // ----------------------------------------------------------
  async submitAnswer({ sessionId, participantId, questionId, answerOptionId, answerText, isCorrect, pointsEarned, responseTimeMs }) {
    const result = await query(
      `INSERT INTO quiz_answers
         (session_id, participant_id, question_id, answer_option_id, answer_text, is_correct, points_earned, response_time_ms)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [sessionId, participantId, questionId, answerOptionId || null, answerText || null, isCorrect, pointsEarned || 0, responseTimeMs || null]
    );

    // Update participant total score
    await query(
      `UPDATE quiz_participants SET total_score = COALESCE(total_score, 0) + $1 WHERE id = $2`,
      [pointsEarned || 0, participantId]
    );

    return result.rows[0];
  },

  // ----------------------------------------------------------
  // GET LEADERBOARD FOR A SESSION
  // ----------------------------------------------------------
  async getLeaderboard(sessionId) {
    const result = await query(
      `SELECT
         qp.id, qp.user_id, qp.nickname, qp.total_score,
         RANK() OVER (ORDER BY qp.total_score DESC)::int AS rank,
         u.username, u.first_name, u.last_name, u.avatar_url
       FROM quiz_participants qp
       JOIN users u ON u.id = qp.user_id
       WHERE qp.session_id = $1
       ORDER BY qp.total_score DESC`,
      [sessionId]
    );
    return result.rows;
  }
};

module.exports = Quiz;