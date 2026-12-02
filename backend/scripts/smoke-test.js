/**
 * End-to-end smoke test against a RUNNING backend + migrated database.
 *   node scripts/smoke-test.js
 * Provide existing accounts via env (all passwords for the same-named accounts):
 *   API=http://localhost:5000/api
 *   TEACHER_EMAIL / TEACHER_PASSWORD         teacher who owns CLASSROOM_ID
 *   STUDENT_EMAIL / STUDENT_PASSWORD         student enrolled in CLASSROOM_ID
 *   OTHER_STUDENT_EMAIL / OTHER_STUDENT_PASSWORD   (optional) a student NOT enrolled in the class
 *   OTHER_TEACHER_EMAIL / OTHER_TEACHER_PASSWORD   (optional) a teacher who does NOT teach the class
 *   CLASSROOM_ID
 * It creates test data (a post, a comment, a quiz, an attendance session...) in that classroom.
 */
const API = process.env.API || 'http://localhost:5000/api';
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? '✅' : '❌'} ${name}${cond ? '' : ` ${extra}`}`); };

const call = async (method, path, token, body) => {
  const r = await fetch(`${API}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await r.json(); } catch {}
  return { status: r.status, body: j };
};
const login = async (email, password) => {
  if (!email) return null;
  const r = await call('POST', '/auth/login', null, { email, password });
  return r.body?.data ? { token: r.body.data.accessToken, user: r.body.data.user } : null;
};

(async () => {
  const E = process.env, cid = E.CLASSROOM_ID;
  const T = await login(E.TEACHER_EMAIL, E.TEACHER_PASSWORD), S = await login(E.STUDENT_EMAIL, E.STUDENT_PASSWORD);
  const OS = await login(E.OTHER_STUDENT_EMAIL, E.OTHER_STUDENT_PASSWORD), OT = await login(E.OTHER_TEACHER_EMAIL, E.OTHER_TEACHER_PASSWORD);
  if (!T || !S || !cid) { console.error('Set TEACHER_*, STUDENT_* and CLASSROOM_ID (see header).'); process.exit(2); }

  // ---- comments + links
  const post = await call('POST', `/classrooms/${cid}/announcements`, T.token, { content: 'Read https://example.com/guide now', postType: 'discussion' });
  ok('teacher can post a link', post.status === 201, JSON.stringify(post.body));
  const pid = post.body?.data?.id, cp = `/classrooms/${cid}/announcements/${pid}/comments`;
  const c1 = await call('POST', cp, S.token, { content: 'Thanks! https://example.org' });
  ok('student can comment', c1.status === 201 && c1.body.commentCount === 1, JSON.stringify(c1.body));
  ok('comment is persisted and listed', (await call('GET', cp, T.token)).body.count === 1);
  ok('empty comment rejected', (await call('POST', cp, S.token, { content: '   ' })).status === 400);
  const cid1 = c1.body.data?.id;
  ok('author can edit', (await call('PUT', `${cp}/${cid1}`, S.token, { content: 'edited' })).status === 200);
  ok('teacher cannot edit someone else\'s comment', (await call('PUT', `${cp}/${cid1}`, T.token, { content: 'x' })).status === 403);
  if (OS) ok('non-member student cannot comment', (await call('POST', cp, OS.token, { content: 'hi' })).status === 403);
  ok('teacher can moderate (delete) student comment', (await call('DELETE', `${cp}/${cid1}`, T.token)).status === 200);

  // ---- grades
  const cfg = await call('PUT', `/grades/config/${cid}`, T.token, { attendance: 10, quiz: 30, participation: 20, exam: 30, midterm: 50, finals: 50 });
  ok('weights not totalling 100 are rejected', cfg.status === 400, JSON.stringify(cfg.body));
  ok('teacher saves valid weights', (await call('PUT', `/grades/config/${cid}`, T.token, { attendance: 10, quiz: 30, participation: 20, exam: 40, midterm: 50, finals: 50 })).status === 200);
  ok('student cannot change weights', (await call('PUT', `/grades/config/${cid}`, S.token, { attendance: 10, quiz: 30, participation: 20, exam: 40 })).status === 403);
  const g = `/grades/classroom/${cid}/students/${S.user.id}`;
  ok('score > 100 rejected', (await call('PUT', g, T.token, { period: 'midterm', attendance: 101 })).status === 400);
  ok('score < 0 rejected', (await call('PUT', g, T.token, { period: 'midterm', quiz: -1 })).status === 400);
  const save = await call('PUT', g, T.token, { period: 'midterm', attendance: 100, quiz: 91.6, participation: 99, exam: 74 });
  ok('midterm total = 86.88', save.body?.data?.midterm?.total === 86.88, JSON.stringify(save.body?.data?.midterm));
  ok('student cannot write grades', (await call('PUT', g, S.token, { period: 'midterm', exam: 100 })).status === 403);
  const mine = await call('GET', '/grades/me', S.token);
  ok('student sees own grade', mine.body?.data?.some((c) => c.midterm?.total === 86.88));
  if (OT) ok('other teacher cannot read this class grades', [403, 404].includes((await call('GET', `/grades/classroom/${cid}`, OT.token)).status));

  // ---- students / reports
  const list = await call('GET', '/teacher/students', T.token);
  ok('teacher lists enrolled students', list.status === 200 && list.body.data.students.some((s) => s.id === S.user.id));
  ok('student cannot use teacher student list', (await call('GET', '/teacher/students', S.token)).status === 403);
  ok('teacher opens student report', (await call('GET', `/teacher/students/${S.user.id}/report`, T.token)).status === 200);
  if (OT) ok('other teacher blocked from student report', (await call('GET', `/teacher/students/${S.user.id}/report`, OT.token)).status === 403);
  if (OS) ok('student cannot read another student\'s report', (await call('GET', `/teacher/students/${S.user.id}/report`, OS.token)).status === 403);
  ok('student reads own report', (await call('GET', '/students/me/report', S.token)).status === 200);
  ok('student gets recommendations', (await call('GET', '/students/me/recommendations', S.token)).status === 200);

  // ---- self-paced quiz with explanations
  const quiz = await call('POST', '/quizzes', T.token, { title: 'Smoke quiz', classroomId: cid, deliveryMode: 'self_paced', assessmentType: 'quiz', topic: 'Hardware', revealPolicy: 'after_submit' });
  ok('teacher creates self-paced quiz', quiz.status === 201, JSON.stringify(quiz.body));
  const qid = quiz.body?.data?.id;
  await call('POST', `/quizzes/${qid}/questions`, T.token, { questionText: 'What does CPU stand for?', explanation: 'CPU stands for Central Processing Unit.', learningTip: 'The brain of the computer', topic: 'Hardware', points: 10,
    options: [{ text: 'Central Processing Unit', isCorrect: true }, { text: 'Central Processing Utility', isCorrect: false, explanation: 'A utility is a helper program.' }] });
  await call('PUT', `/quizzes/${qid}`, T.token, { isPublished: true });
  const detail = await call('GET', `/quizzes/${qid}`, S.token);
  ok('student quiz detail leaks no answers', !JSON.stringify(detail.body).includes('isCorrect'));
  const start = await call('POST', `/assessments/${qid}/start`, S.token);
  ok('student starts attempt (no answer flags sent)', start.status === 200 && !JSON.stringify(start.body).includes('is_correct') && !JSON.stringify(start.body).includes('explanation'));
  const q = start.body.data.questions[0], wrong = q.options.find((o) => o.text.includes('Utility'));
  const early = await call('GET', `/assessments/attempts/${start.body.data.attempt.id}/result`, S.token);
  ok('result unavailable before submit', early.status === 400);
  const sub = await call('POST', `/assessments/attempts/${start.body.data.attempt.id}/submit`, S.token, { answers: [{ questionId: q.id, optionId: wrong.id }] });
  const r = sub.body?.data?.questions?.[0];
  ok('wrong answer reveals correct answer + explanation after submit', r && r.correctAnswer === 'Central Processing Unit' && r.explanation && r.whyWrong && r.learningTip, JSON.stringify(sub.body));
  if (OS) ok('other student cannot read the attempt', (await call('GET', `/assessments/attempts/${start.body.data.attempt.id}/result`, OS.token)).status === 403);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
