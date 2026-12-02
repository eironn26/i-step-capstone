// Exercises submitAttempt -> result with a mocked DB layer (no Postgres needed).
const assert = require('assert');
const path = require('path');
const dbPath = require.resolve('../src/config/database');
const calls = [];
let attemptRow, responses = [];
const quiz = { id: 'qz', classroom_id: 'c1', title: 'Intro to Computers', assessment_type: 'quiz', delivery_mode: 'self_paced',
  is_published: true, is_randomized: false, reveal_policy: 'after_submit', answers_released: false, total_time_limit: null, due_at: null };
const questions = [
  { id: 'q1', quiz_id: 'qz', question_text: 'What does CPU stand for?', question_type: 'multiple_choice', points: 10, order_index: 0, explanation: 'CPU stands for Central Processing Unit. It executes instructions.', learning_tip: 'Think of it as the computer’s brain.', topic: 'Hardware' },
  { id: 'q2', quiz_id: 'qz', question_text: 'Expand RAM', question_type: 'short_answer', points: 10, order_index: 1, accepted_answers: 'Random Access Memory', explanation: null },
  { id: 'q3', quiz_id: 'qz', question_text: 'Discuss the OS role', question_type: 'essay', points: 20, order_index: 2 },
];
const options = [
  { id: 'o1', question_id: 'q1', option_text: 'Central Processing Unit', is_correct: true, order_index: 0, explanation: null },
  { id: 'o2', question_id: 'q1', option_text: 'Central Processing Utility', is_correct: false, order_index: 1, explanation: 'A “utility” is a helper program, not the processor.' },
];
const fakeQuery = async (text, params) => {
  calls.push(text);
  if (/FROM assessment_attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.id/.test(text)) return { rows: [{ ...attemptRow, classroom_id: 'c1' }] };
  if (/FROM assessment_attempts WHERE id = \$1/.test(text) || /SELECT \* FROM assessment_attempts WHERE id/.test(text)) return { rows: [attemptRow] };
  if (/FROM quizzes WHERE id = \$1/.test(text)) return { rows: [quiz] };
  if (/FROM questions WHERE quiz_id/.test(text)) return { rows: questions };
  if (/FROM answer_options/.test(text)) return { rows: options };
  if (/FROM assessment_responses WHERE attempt_id/.test(text)) return { rows: responses };
  return { rows: [] };
};
const fakeClient = { query: async (text, params) => {
  if (/INSERT INTO assessment_responses/.test(text)) responses.push({ id: 'r' + responses.length, question_id: params[1], option_id: params[2], answer_text: params[3], is_correct: params[4], points_awarded: params[5] });
  if (/UPDATE assessment_attempts SET status/.test(text)) Object.assign(attemptRow, { status: params[0], score: params[1], max_score: params[2], percent: params[3], needs_review: params[4] });
  return { rows: [] };
}, release() {} };
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { query: fakeQuery, getClient: async () => fakeClient, pool: {} } };
const gam = require.resolve('../src/controllers/gamificationController');
require.cache[gam] = { id: gam, filename: gam, loaded: true, exports: { awardXp: () => {} } };
const A = require('../src/controllers/assessmentController');

const run = (handler, req) => new Promise((resolve, reject) => {
  const res = { status() { return this; }, json: resolve };
  handler(req, res, reject);
});

(async () => {
  attemptRow = { id: 'a1', quiz_id: 'qz', student_id: 'stu', attempt_no: 1, status: 'in_progress', started_at: new Date() };
  const out = await run(A.submitAttempt, { params: { attemptId: 'a1' }, user: { id: 'stu', role: 'student' }, body: { answers: [
    { questionId: 'q1', optionId: 'o2' },              // wrong choice
    { questionId: 'q2', text: '  random access memory. ' }, // right short answer (normalised)
    { questionId: 'q3', text: 'The OS manages hardware…' } // essay -> manual
  ] } });
  const d = out.data;
  assert.strictEqual(d.summary.score, 10); assert.strictEqual(d.summary.maxScore, 40);
  assert.strictEqual(d.attempt.needsReview, true); assert.strictEqual(d.attempt.status, 'submitted');
  assert.strictEqual(d.summary.incorrectCount, 1); assert.strictEqual(d.summary.correctCount, 1); assert.strictEqual(d.summary.pendingCount, 1);
  assert.strictEqual(d.reveal, true);
  const q1 = d.questions[0];
  assert.strictEqual(q1.isCorrect, false);
  assert.strictEqual(q1.yourAnswer, 'Central Processing Utility');
  assert.strictEqual(q1.correctAnswer, 'Central Processing Unit');
  assert.ok(q1.explanation.includes('Central Processing Unit'));
  assert.ok(q1.whyWrong.includes('helper program'));
  assert.ok(q1.learningTip);
  assert.strictEqual(q1.options.find((o) => o.id === 'o1').isCorrect, true);
  assert.strictEqual(d.questions[1].isCorrect, true);
  assert.strictEqual(d.questions[2].isCorrect, null);

  // reveal policy "manual": score visible, answers + explanations hidden until released
  quiz.reveal_policy = 'manual'; quiz.answers_released = false;
  const hidden = (await run(A.getResult, { params: { attemptId: 'a1' }, user: { id: 'stu', role: 'student' } })).data;
  assert.strictEqual(hidden.reveal, false); assert.strictEqual(hidden.questions, null); assert.strictEqual(hidden.summary.score, 10);
  assert.ok(hidden.revealMessage);
  quiz.answers_released = true;
  const shown = (await run(A.getResult, { params: { attemptId: 'a1' }, user: { id: 'stu', role: 'student' } })).data;
  assert.strictEqual(shown.reveal, true); assert.ok(shown.questions.length === 3);
  console.log('reveal policy OK (hidden until released)');

  // another student cannot read this attempt
  const other = await run(A.getResult, { params: { attemptId: 'a1' }, user: { id: 'someone-else', role: 'student' } }).catch((e) => e);
  assert.ok(other instanceof Error && other.statusCode === 403, 'other students must be rejected');
  console.log('privacy check OK:', other.message);
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
