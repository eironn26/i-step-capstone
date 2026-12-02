const { query } = require('../config/database');

/**
 * Loads every raw record needed to analyse the given students inside the given classrooms.
 * Only plain SELECTs; all aggregation happens in analytics.js so it can be unit-tested.
 * Callers MUST already have verified that the classroomIds are ones the viewer may see.
 */
const loadAcademicData = async (studentIds, classroomIds) => {
  if (!studentIds.length || !classroomIds.length) {
    return {
      classrooms: [], members: [], users: [], configs: [], assignments: [], submissions: [], quizzes: [],
      attempts: [], liveResults: [], questionResults: [], attendance: [], participation: [],
      gradeRecords: [], gradeHistory: [], recommendations: [], materials: [], materialProgress: [], pasteCounts: []
    };
  }
  const S = studentIds;
  const C = classroomIds;
  const q = (text, params) => query(text, params).then((r) => r.rows);

  const [
    classrooms, members, users, configs, assignments, submissions, quizzes, attempts, liveResults,
    selfQuestionResults, liveQuestionResults, attendance, participation, gradeRecords, gradeHistory,
    recommendations, materials, materialProgress, pasteCounts
  ] = await Promise.all([
    q(`SELECT c.id, c.name, c.subject, c.color_theme, c.teacher_id,
              t.first_name AS teacher_first_name, t.last_name AS teacher_last_name
       FROM classrooms c JOIN users t ON t.id = c.teacher_id
       WHERE c.id = ANY($1::uuid[])`, [C]),
    q(`SELECT classroom_id, user_id, joined_at FROM classroom_members
       WHERE is_active = true AND classroom_id = ANY($1::uuid[]) AND user_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT id, first_name, last_name, email, username, avatar_url FROM users WHERE id = ANY($1::uuid[])`, [S]),
    q(`SELECT * FROM grading_configs WHERE classroom_id = ANY($1::uuid[])`, [C]),
    q(`SELECT id, classroom_id, title, due_date, total_points, activity_type, grading_period, allow_late_submissions
       FROM assignments WHERE is_published = true AND classroom_id = ANY($1::uuid[])`, [C]),
    q(`SELECT s.id, s.assignment_id, s.student_id, s.status, s.score, s.is_late, s.submitted_at, s.graded_at
       FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE a.classroom_id = ANY($1::uuid[]) AND s.student_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT id, classroom_id, title, assessment_type, grading_period, is_practice, topic, due_at,
              allow_retakes, max_retakes, total_points
       FROM quizzes WHERE is_published = true AND delivery_mode = 'self_paced' AND classroom_id = ANY($1::uuid[])`, [C]),
    q(`SELECT a.id, a.quiz_id, a.student_id, a.attempt_no, a.status, a.percent, a.submitted_at, a.needs_review, a.is_late
       FROM assessment_attempts a JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.status IN ('submitted','graded') AND q.classroom_id = ANY($1::uuid[]) AND a.student_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT qp.user_id AS student_id, qp.session_id, qs.created_at AS submitted_at,
              q.id AS quiz_id, q.title, q.classroom_id, q.assessment_type, q.grading_period, q.is_practice, q.topic,
              (SELECT COUNT(*) FROM questions qq WHERE qq.quiz_id = q.id)::int AS total_questions,
              (SELECT COUNT(DISTINCT qa.question_id) FROM quiz_answers qa
                 WHERE qa.participant_id = qp.id AND qa.is_correct = true)::int AS correct
       FROM quiz_participants qp
       JOIN quiz_sessions qs ON qs.id = qp.session_id
       JOIN quizzes q ON q.id = qs.quiz_id
       WHERE q.delivery_mode = 'live' AND q.classroom_id = ANY($1::uuid[]) AND qp.user_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT a.student_id, q.classroom_id, q.id AS quiz_id, q.title AS quiz_title, q.assessment_type, q.is_practice,
              qu.id AS question_id, qu.question_text,
              COALESCE(NULLIF(qu.topic, ''), NULLIF(q.topic, ''), q.title) AS topic,
              r.is_correct, a.submitted_at AS at, a.attempt_no
       FROM assessment_responses r
       JOIN assessment_attempts a ON a.id = r.attempt_id
       JOIN questions qu ON qu.id = r.question_id
       JOIN quizzes q ON q.id = a.quiz_id
       WHERE a.status IN ('submitted','graded') AND r.is_correct IS NOT NULL
         AND q.classroom_id = ANY($1::uuid[]) AND a.student_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT qp.user_id AS student_id, q.classroom_id, q.id AS quiz_id, q.title AS quiz_title, q.assessment_type, q.is_practice,
              qu.id AS question_id, qu.question_text,
              COALESCE(NULLIF(qu.topic, ''), NULLIF(q.topic, ''), q.title) AS topic,
              qa.is_correct, qa.answered_at AS at, 1 AS attempt_no
       FROM quiz_answers qa
       JOIN quiz_participants qp ON qp.id = qa.participant_id
       JOIN questions qu ON qu.id = qa.question_id
       JOIN quizzes q ON q.id = qu.quiz_id
       WHERE q.delivery_mode = 'live' AND qa.is_correct IS NOT NULL
         AND q.classroom_id = ANY($1::uuid[]) AND qp.user_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT ar.student_id, s.classroom_id, s.grading_period, s.session_date, ar.status
       FROM attendance_records ar JOIN attendance_sessions s ON s.id = ar.attendance_session_id
       WHERE s.classroom_id = ANY($1::uuid[]) AND ar.student_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT id, classroom_id, student_id, score, note, grading_period, recorded_on
       FROM participation_records WHERE classroom_id = ANY($1::uuid[]) AND student_id = ANY($2::uuid[])
       ORDER BY recorded_on`, [C, S]),
    q(`SELECT * FROM grade_records WHERE classroom_id = ANY($1::uuid[]) AND student_id = ANY($2::uuid[])`, [C, S]),
    q(`SELECT classroom_id, student_id, period, total_grade, changed_at FROM grade_history
       WHERE classroom_id = ANY($1::uuid[]) AND student_id = ANY($2::uuid[]) ORDER BY changed_at`, [C, S]),
    q(`SELECT r.*, t.first_name AS teacher_first_name, t.last_name AS teacher_last_name,
              m.title AS material_title, m.file_url AS material_url, qz.title AS practice_quiz_title
       FROM teacher_recommendations r
       JOIN users t ON t.id = r.teacher_id
       LEFT JOIN materials m ON m.id = r.material_id
       LEFT JOIN quizzes qz ON qz.id = r.practice_quiz_id
       WHERE r.classroom_id = ANY($1::uuid[]) AND r.student_id = ANY($2::uuid[])
       ORDER BY r.created_at DESC`, [C, S]),
    q(`SELECT id, classroom_id, title, description, file_url, topic, resource_type
       FROM materials WHERE is_visible = true AND classroom_id = ANY($1::uuid[])`, [C]),
    q(`SELECT material_id, student_id, completed_at FROM material_progress WHERE student_id = ANY($1::uuid[])`, [S]),
    q(`SELECT p.student_id, a.quiz_id, COUNT(*)::int AS count
       FROM paste_attempts p JOIN assessment_attempts a ON a.id = p.attempt_id
       JOIN quizzes q ON q.id = a.quiz_id
       WHERE q.classroom_id = ANY($1::uuid[]) AND p.student_id = ANY($2::uuid[])
       GROUP BY p.student_id, a.quiz_id`, [C, S])
  ]);

  return {
    classrooms, members, users, configs, assignments, submissions, quizzes, attempts, liveResults,
    questionResults: [...selfQuestionResults, ...liveQuestionResults],
    attendance, participation, gradeRecords, gradeHistory, recommendations, materials, materialProgress, pasteCounts
  };
};

module.exports = { loadAcademicData };
