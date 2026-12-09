/**
 * Pure analytics — takes the raw rows from academicData.loadAcademicData and derives:
 *  - per-classroom component scores (auto-computed from DB records, overridden by teacher-entered grades)
 *  - midterm / finals grades (separate) and the overall grade formula
 *  - submission counters, strengths / weaknesses, topic mastery and trends
 *  - recommendations that are generated ONLY from the student's real records
 * No DB access here, so everything is unit-testable.
 */
const {
  DEFAULT_CONFIG, round2, computePeriod, computeOverall, performanceLabel, standing
} = require('./gradeCalculator');

const PERIODS = ['midterm', 'finals'];
const TARGET = 75;      // "below target" threshold
const STRONG = 85;
const MIN_TOPIC_SAMPLE = 2;

const num = (x) => (x === null || x === undefined || x === '' ? null : Number(x));
const avg = (arr) => {
  const v = arr.map(num).filter((x) => x !== null && !Number.isNaN(x));
  return v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null;
};
const fullName = (u) => (u ? `${u.first_name} ${u.last_name}`.trim() : '');
const norm = (s) => String(s || '').trim().toLowerCase();
const topicMatches = (a, b) => {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};
const truncate = (s, n = 90) => (String(s || '').length > n ? `${String(s).slice(0, n - 1)}…` : String(s || ''));

const configFor = (data, classroomId) => {
  const c = data.configs.find((x) => x.classroom_id === classroomId);
  if (!c) return { ...DEFAULT_CONFIG };
  return {
    attendance: Number(c.attendance_weight), quiz: Number(c.quiz_weight),
    participation: Number(c.participation_weight), exam: Number(c.exam_weight),
    midterm: Number(c.midterm_weight), finals: Number(c.finals_weight), passing: Number(c.passing_grade)
  };
};

/** present = 1, late = 0.5, absent = 0, excused = ignored */
const attendanceSummary = (records) => {
  const c = { present: 0, late: 0, absent: 0, excused: 0 };
  records.forEach((r) => { if (c[r.status] !== undefined) c[r.status] += 1; });
  const denom = c.present + c.late + c.absent;
  return {
    ...c,
    total: records.length,
    percent: denom ? round2(((c.present + c.late * 0.5) / denom) * 100) : null
  };
};

const sortByDateDesc = (arr, key) => [...arr].sort((a, b) => new Date(b[key] || 0) - new Date(a[key] || 0));

// ------------------------------------------------------------------
// One student in one classroom
// ------------------------------------------------------------------
const analyzeClassroom = (data, studentId, classroomId, now = new Date()) => {
  const cls = data.classrooms.find((c) => c.id === classroomId);
  const config = configFor(data, classroomId);
  const weights = { attendance: config.attendance, quiz: config.quiz, participation: config.participation, exam: config.exam };

  // ---- assignments & activities ----
  const subs = new Map(data.submissions.filter((s) => s.student_id === studentId).map((s) => [s.assignment_id, s]));
  const items = data.assignments.filter((a) => a.classroom_id === classroomId).map((a) => {
    const s = subs.get(a.id);
    const submitted = !!(s && s.submitted_at);
    const due = a.due_date ? new Date(a.due_date) : null;
    let state;
    if (submitted) state = s.status === 'graded' ? 'graded' : (s.is_late ? 'late' : 'submitted');
    else if (due && due < now) state = 'missing';
    else state = 'pending';
    const score = s && s.score !== null && s.score !== undefined ? Number(s.score) : null;
    const total = Number(a.total_points) || 100;
    return {
      id: a.id, title: a.title, activityType: a.activity_type, period: a.grading_period,
      dueDate: a.due_date, submittedAt: s ? s.submitted_at : null, state,
      isLate: submitted && !!s.is_late, score, totalPoints: total,
      percent: score !== null ? round2((score / total) * 100) : null
    };
  });
  const assignmentItems = items.filter((i) => i.activityType === 'assignment');
  const activityItems = items.filter((i) => i.activityType !== 'assignment');
  const assignments = {
    items: assignmentItems,
    submitted: assignmentItems.filter((i) => i.submittedAt).length,
    late: assignmentItems.filter((i) => i.isLate).length,
    pending: assignmentItems.filter((i) => i.state === 'pending').length,
    missing: assignmentItems.filter((i) => i.state === 'missing').length,
    graded: assignmentItems.filter((i) => i.state === 'graded').length,
    avgPercent: avg(assignmentItems.map((i) => i.percent))
  };
  const activities = {
    items: activityItems,
    completed: activityItems.filter((i) => i.submittedAt).length,
    missed: activityItems.filter((i) => i.state === 'missing').length,
    pending: activityItems.filter((i) => i.state === 'pending').length
  };

  // ---- assessment results: best attempt per quiz (self-paced + live) ----
  const best = new Map();
  const quizById = new Map(data.quizzes.map((q) => [q.id, q]));
  data.attempts.filter((a) => a.student_id === studentId && quizById.has(a.quiz_id)).forEach((a) => {
    const q = quizById.get(a.quiz_id);
    if (q.classroom_id !== classroomId) return;
    const percent = num(a.percent);
    const prev = best.get(a.quiz_id);
    const count = (prev ? prev.attempts : 0) + 1;
    if (!prev || (percent !== null && percent >= (prev.percent === null ? -1 : prev.percent))) {
      best.set(a.quiz_id, {
        quizId: q.id, title: q.title, type: q.assessment_type, period: q.grading_period, isPractice: q.is_practice,
        mode: 'self_paced', percent, at: a.submitted_at, needsReview: !!a.needs_review, attemptId: a.id, attempts: count
      });
    } else prev.attempts = count;
  });
  data.liveResults.filter((r) => r.student_id === studentId && r.classroom_id === classroomId).forEach((r) => {
    const percent = r.total_questions ? round2((Number(r.correct) / Number(r.total_questions)) * 100) : null;
    const prev = best.get(r.quiz_id);
    if (!prev || (percent !== null && percent > (prev.percent === null ? -1 : prev.percent))) {
      best.set(r.quiz_id, {
        quizId: r.quiz_id, title: r.title, type: r.assessment_type, period: r.grading_period, isPractice: r.is_practice,
        mode: 'live', percent, at: r.submitted_at, needsReview: false, attempts: (prev ? prev.attempts : 0) + 1
      });
    }
  });
  const results = sortByDateDesc([...best.values()], 'at');

  // pending / missed self-paced assessments
  const pendingItems = data.quizzes
    .filter((q) => q.classroom_id === classroomId && !q.is_practice && !best.has(q.id))
    .map((q) => ({
      quizId: q.id, title: q.title, type: q.assessment_type, period: q.grading_period, dueAt: q.due_at,
      state: q.due_at && new Date(q.due_at) < now ? 'missed' : 'pending'
    }));
  const done = (type) => results.filter((r) => r.type === type && !r.isPractice);
  const quizzes = {
    completed: done('quiz').length,
    pending: pendingItems.filter((i) => i.type === 'quiz' && i.state === 'pending').length,
    missed: pendingItems.filter((i) => i.type === 'quiz' && i.state === 'missed').length,
    avgPercent: avg(done('quiz').map((r) => r.percent)),
    items: [...done('quiz'), ...pendingItems.filter((i) => i.type === 'quiz')]
  };
  const exams = {
    completed: done('exam').length,
    pending: pendingItems.filter((i) => i.type === 'exam' && i.state === 'pending').length,
    missed: pendingItems.filter((i) => i.type === 'exam' && i.state === 'missed').length,
    avgPercent: avg(done('exam').map((r) => r.percent)),
    items: [...done('exam'), ...pendingItems.filter((i) => i.type === 'exam')]
  };

  // ---- attendance & participation ----
  const att = data.attendance.filter((a) => a.student_id === studentId && a.classroom_id === classroomId);
  const attendance = {
    ...attendanceSummary(att),
    byPeriod: Object.fromEntries(PERIODS.map((p) => [p, attendanceSummary(att.filter((a) => a.grading_period === p)).percent]))
  };
  const part = data.participation.filter((p) => p.student_id === studentId && p.classroom_id === classroomId);
  const participation = {
    average: avg(part.map((p) => p.score)),
    byPeriod: Object.fromEntries(PERIODS.map((p) => [p, avg(part.filter((r) => r.grading_period === p).map((r) => r.score))])),
    records: part.map((p) => ({ id: p.id, score: Number(p.score), note: p.note, period: p.grading_period, date: p.recorded_on }))
  };

  // ---- grade components: auto from DB, overridden by teacher-entered values ----
  const auto = {}, saved = {}, effective = {}, source = {}, grades = {};
  PERIODS.forEach((p) => {
    auto[p] = {
      attendance: attendance.byPeriod[p],
      quiz: avg(done('quiz').filter((r) => r.period === p).map((r) => r.percent)),
      participation: participation.byPeriod[p],
      exam: avg(done('exam').filter((r) => r.period === p).map((r) => r.percent))
    };
    const rec = data.gradeRecords.find((g) => g.classroom_id === classroomId && g.student_id === studentId && g.period === p);
    saved[p] = rec ? {
      attendance: num(rec.attendance_score), quiz: num(rec.quiz_score),
      participation: num(rec.participation_score), exam: num(rec.exam_score), remarks: rec.remarks, updatedAt: rec.updated_at
    } : null;
    effective[p] = {}; source[p] = {};
    ['attendance', 'quiz', 'participation', 'exam'].forEach((k) => {
      const s = saved[p] ? saved[p][k] : null;
      effective[p][k] = s !== null && s !== undefined ? s : auto[p][k];
      source[p][k] = s !== null && s !== undefined ? 'teacher' : (auto[p][k] !== null ? 'auto' : null);
    });
    grades[p] = computePeriod(effective[p], weights);
  });
  const overall = computeOverall(grades.midterm, grades.finals, config);

  // ---- single performance index (used for filters / strongest & weakest subject) ----
  let performance;
  if (overall.complete) performance = overall.overall;
  else {
    const totals = PERIODS.filter((p) => grades[p].complete).map((p) => grades[p].total);
    performance = totals.length ? avg(totals) : avg([
      ...PERIODS.flatMap((p) => Object.values(effective[p])), assignments.avgPercent
    ]);
  }

  return {
    classroomId, name: cls ? cls.name : '', subject: cls ? cls.subject : null, color: cls ? cls.color_theme : null,
    teacherName: cls ? `${cls.teacher_first_name} ${cls.teacher_last_name}` : '',
    teacherId: cls ? cls.teacher_id : null,
    config, assignments, activities, quizzes, exams, results, attendance, participation,
    auto, saved, effective, source, grades, overall, performance,
    performanceLabel: performanceLabel(performance),
    standing: standing(overall.complete ? overall.overall : (PERIODS.filter((p) => grades[p].complete).length ? performance : null), config.passing)
  };
};

// ------------------------------------------------------------------
// Topic mastery (from real per-question results)
// ------------------------------------------------------------------
const analyzeTopics = (data, studentId, classroomIds) => {
  const rows = data.questionResults.filter((r) => r.student_id === studentId && classroomIds.includes(r.classroom_id));
  const map = new Map();
  rows.forEach((r) => {
    const key = `${r.classroom_id}::${norm(r.topic)}`;
    if (!map.has(key)) map.set(key, { classroomId: r.classroom_id, topic: r.topic, answered: 0, correct: 0, missed: new Map(), buckets: new Map(), assessmentTypes: new Set() });
    const t = map.get(key);
    t.answered += 1;
    t.assessmentTypes.add(r.assessment_type);
    if (r.is_correct) t.correct += 1;
    else if (!t.missed.has(r.question_id)) t.missed.set(r.question_id, { questionId: r.question_id, text: r.question_text, quizTitle: r.quiz_title });
    const bk = `${r.quiz_id}:${r.attempt_no}`;
    if (!t.buckets.has(bk)) t.buckets.set(bk, { quizTitle: r.quiz_title, at: r.at, answered: 0, correct: 0 });
    const b = t.buckets.get(bk);
    b.answered += 1; if (r.is_correct) b.correct += 1;
    if (r.at && (!b.at || new Date(r.at) > new Date(b.at))) b.at = r.at;
  });
  return [...map.values()].map((t) => {
    const accuracy = round2((t.correct / t.answered) * 100);
    const buckets = [...t.buckets.values()].sort((a, b) => new Date(a.at || 0) - new Date(b.at || 0))
      .map((b) => ({ at: b.at, quizTitle: b.quizTitle, accuracy: round2((b.correct / b.answered) * 100) }));
    let trend = 'new', change = null;
    if (buckets.length >= 2) {
      change = round2(buckets[buckets.length - 1].accuracy - buckets[0].accuracy);
      trend = change >= 5 ? 'improving' : change <= -5 ? 'declining' : 'steady';
    }
    return {
      classroomId: t.classroomId, topic: t.topic, answered: t.answered, correct: t.correct, accuracy,
      status: performanceLabel(accuracy), reliable: t.answered >= MIN_TOPIC_SAMPLE,
      isWeak: t.answered >= MIN_TOPIC_SAMPLE && accuracy < TARGET,
      isStrong: t.answered >= MIN_TOPIC_SAMPLE && accuracy >= STRONG,
      missedQuestions: [...t.missed.values()].slice(0, 5),
      inExams: t.assessmentTypes.has('exam'),
      inQuizzes: t.assessmentTypes.has('quiz'),
      buckets, trend, change
    };
  }).sort((a, b) => a.accuracy - b.accuracy);
};

// ------------------------------------------------------------------
// Recommendations built strictly from the student's weak topics
// ------------------------------------------------------------------
const buildTopicRecommendations = (data, studentId, classStats, topics) => {
  const doneMaterial = new Set(data.materialProgress.filter((m) => m.student_id === studentId).map((m) => m.material_id));
  const weak = topics.filter((t) => t.isWeak);
  return weak.map((t) => {
    const cls = classStats.find((c) => c.classroomId === t.classroomId);
    const mats = data.materials.filter((m) => m.classroom_id === t.classroomId && topicMatches(m.topic, t.topic));
    const pick = (types) => mats.filter((m) => types.includes(m.resource_type))
      .map((m) => ({ id: m.id, title: m.title, url: m.file_url, description: m.description, type: m.resource_type, done: doneMaterial.has(m.id) }));
    const lessons = pick(['lesson', 'material']);
    const videos = pick(['video']);
    const readings = pick(['reading']);
    const activities = pick(['activity']);
    const practiceQuizzes = data.quizzes
      .filter((q) => q.classroom_id === t.classroomId && q.is_practice && (topicMatches(q.topic, t.topic) || topicMatches(q.title, t.topic)))
      .map((q) => {
        const r = cls ? cls.results.find((x) => x.quizId === q.id) : null;
        return { id: q.id, title: q.title, done: !!r, bestPercent: r ? r.percent : null };
      });
    const retakes = cls ? cls.results
      .filter((r) => !r.isPractice && r.mode === 'self_paced' && r.percent !== null && r.percent < TARGET)
      .map((r) => ({ quizId: r.quizId, title: r.title, percent: r.percent })) : [];
    const poor = cls ? cls.results.filter((r) => r.percent !== null && r.percent < TARGET)
      .map((r) => ({ quizId: r.quizId, title: r.title, type: r.type, percent: r.percent })) : [];

    const actions = [];
    if (t.missedQuestions.length) {
      actions.push({ type: 'review_questions', text: `Review the questions you missed: ${t.missedQuestions.slice(0, 3).map((m) => `“${truncate(m.text, 70)}”`).join('; ')}` });
    }
    lessons.forEach((l) => actions.push({ type: 'lesson', text: `Review lesson: ${l.title}`, resourceId: l.id, url: l.url, done: l.done }));
    if (!lessons.length) actions.push({ type: 'lesson', text: `Review your class notes and lessons on ${t.topic}.`, generic: true });
    videos.forEach((v) => actions.push({ type: 'video', text: `Watch: ${v.title}`, resourceId: v.id, url: v.url, done: v.done }));
    if (!videos.length) actions.push({ type: 'video', text: `Search for tutorial videos on ${t.topic}`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.topic} tutorial`)}`, suggested: true });
    readings.forEach((r) => actions.push({ type: 'reading', text: `Read: ${r.title}`, resourceId: r.id, url: r.url, done: r.done }));
    activities.forEach((a) => actions.push({ type: 'activity', text: `Do activity: ${a.title}`, resourceId: a.id, url: a.url, done: a.done }));
    practiceQuizzes.forEach((p) => actions.push({ type: 'practice', text: `Take the practice quiz: ${p.title}`, quizId: p.id, done: p.done }));
    if (!practiceQuizzes.length) {
      retakes.slice(0, 2).forEach((r) => actions.push({ type: 'retake', text: `Retake “${r.title}” (your best: ${r.percent}%) once you have reviewed`, quizId: r.quizId }));
    }

    return {
      key: `topic:${t.classroomId}:${norm(t.topic)}`,
      classroomId: t.classroomId, classroomName: cls ? cls.name : '', topic: t.topic,
      accuracy: t.accuracy, answered: t.answered, status: t.status, trend: t.trend, change: t.change,
      missedQuestions: t.missedQuestions, poorAssessments: poor,
      lessons, videos, readings, activities, practiceQuizzes, actions
    };
  });
};

// ------------------------------------------------------------------
// Insights / personalised notifications (strengths & weaknesses)
// ------------------------------------------------------------------
const buildInsights = (classStats, topics) => {
  const insights = [];
  const lowest = (fn) => {
    const withVal = classStats.map((c) => ({ c, v: fn(c) })).filter((x) => x.v !== null && x.v !== undefined);
    return withVal.sort((a, b) => a.v - b.v)[0] || null;
  };
  const weakestTopicIn = (cid, type) => topics.filter((t) => t.classroomId === cid && t.reliable && (type === 'exam' ? t.inExams : t.inQuizzes)).sort((a, b) => a.accuracy - b.accuracy)[0];

  const comps = [
    { key: 'attendance', label: 'Attendance', fn: (c) => c.attendance.percent },
    { key: 'quizzes', label: 'Quizzes', fn: (c) => c.quizzes.avgPercent },
    { key: 'participation', label: 'Class Participation', fn: (c) => c.participation.average },
    { key: 'assignments', label: 'Assignments', fn: (c) => c.assignments.avgPercent },
    { key: 'midterm_exam', label: 'Midterm Exam', fn: (c) => c.effective.midterm.exam },
    { key: 'finals_exam', label: 'Finals Exam', fn: (c) => c.effective.finals.exam }
  ];
  const summary = comps.map((cmp) => {
    const value = avg(classStats.map(cmp.fn));
    return { key: cmp.key, label: cmp.label, percent: value, status: performanceLabel(value) };
  });

  summary.forEach((s) => {
    if (s.percent === null) return;
    const cmp = comps.find((c) => c.key === s.key);
    const low = lowest(cmp.fn);
    const where = low && classStats.length > 1 ? ` in ${low.c.name}` : '';
    if (s.percent < TARGET) {
      let message;
      if (s.key === 'quizzes') {
        const wt = low ? weakestTopicIn(low.c.classroomId, 'quiz') : null;
        const lq = low ? low.c.results.filter((r) => r.type === 'quiz' && !r.isPractice && r.percent !== null).sort((a, b) => a.percent - b.percent)[0] : null;
        const what = wt ? wt.topic : (lq ? lq.title : (low ? low.c.name : 'your quizzes'));
        message = `Your quiz performance needs improvement. You scored below your target in ${what}.`;
      } else if (s.key.endsWith('_exam')) {
        const wt = low ? weakestTopicIn(low.c.classroomId, 'exam') : null;
        const le = low ? low.c.results.filter((r) => r.type === 'exam' && r.percent !== null).sort((a, b) => a.percent - b.percent)[0] : null;
        const what = wt ? wt.topic : (le ? le.title : (low ? low.c.name : 'your exam topics'));
        message = `Your examination results show that you need more practice in ${what}.`;
      } else if (s.key === 'attendance') {
        const absent = classStats.reduce((n, c) => n + c.attendance.absent, 0);
        message = `Your attendance is ${s.percent}%${where}. You have ${absent} absence${absent === 1 ? '' : 's'} — try to attend every class.`;
      } else if (s.key === 'participation') {
        message = `Your class participation is ${s.percent}%${where}. Try to join discussions and answer in class more often.`;
      } else {
        const missing = classStats.reduce((n, c) => n + c.assignments.missing, 0);
        message = `Your assignment average is ${s.percent}%${where}.${missing ? ` You have ${missing} missing assignment${missing === 1 ? '' : 's'} to submit.` : ''}`;
      }
      insights.push({ key: `improve:${s.key}`, type: 'improve', component: s.key, percent: s.percent, message });
    } else if (s.percent >= 90) {
      const msgs = {
        participation: "You're doing great in class participation! Keep it up.",
        attendance: 'Excellent attendance! Keep showing up — it pays off.',
        quizzes: "You're performing excellently in your quizzes. Keep it up!",
        assignments: 'Your assignment scores are excellent. Great work!',
        midterm_exam: 'You did excellently in your midterm exam!',
        finals_exam: 'You did excellently in your finals exam!'
      };
      insights.push({ key: `strength:${s.key}`, type: 'strength', component: s.key, percent: s.percent, message: msgs[s.key] });
    }
  });
  return { summary, insights };
};

// ------------------------------------------------------------------
// Public builders
// ------------------------------------------------------------------
const memberClassrooms = (data, studentId, classroomIds) =>
  classroomIds.filter((cid) => data.members.some((m) => m.user_id === studentId && m.classroom_id === cid));

const analyzeStudent = (data, studentId, classroomIds, now = new Date()) => {
  const cids = memberClassrooms(data, studentId, classroomIds);
  const classStats = cids.map((cid) => analyzeClassroom(data, studentId, cid, now));
  const topics = analyzeTopics(data, studentId, cids);
  const { summary, insights } = buildInsights(classStats, topics);
  const weakTopics = buildTopicRecommendations(data, studentId, classStats, topics);
  const sum = (fn) => classStats.reduce((n, c) => n + fn(c), 0);
  const counts = {
    assignmentsSubmitted: sum((c) => c.assignments.submitted),
    assignmentsPending: sum((c) => c.assignments.pending),
    assignmentsLate: sum((c) => c.assignments.late),
    assignmentsMissing: sum((c) => c.assignments.missing),
    quizzesCompleted: sum((c) => c.quizzes.completed),
    quizzesPending: sum((c) => c.quizzes.pending + c.quizzes.missed),
    examsCompleted: sum((c) => c.exams.completed),
    examsPending: sum((c) => c.exams.pending + c.exams.missed),
    activitiesCompleted: sum((c) => c.activities.completed),
    activitiesMissed: sum((c) => c.activities.missed),
    activitiesPending: sum((c) => c.activities.pending)
  };
  const performance = avg(classStats.map((c) => c.performance));
  const band = performance === null ? 'no_data' : performance >= STRONG ? 'excelling' : performance >= TARGET ? 'on_track' : 'needs_support';
  const attendancePercent = avg(classStats.map((c) => c.attendance.percent));
  const reasons = [];
  if (performance !== null && performance < TARGET) reasons.push(`Overall performance is ${performance}% (below ${TARGET}%)`);
  weakTopics.slice(0, 3).forEach((w) => reasons.push(`Struggling with “${w.topic}” (${w.accuracy}%)`));
  if (counts.assignmentsMissing >= 2) reasons.push(`${counts.assignmentsMissing} missing assignments`);
  if (attendancePercent !== null && attendancePercent < TARGET) reasons.push(`Attendance is ${attendancePercent}%`);
  if (counts.assignmentsLate >= 3) reasons.push(`${counts.assignmentsLate} late submissions`);

  return { studentId, classStats, topics, weakTopics, insights, componentSummary: summary, counts, performance, band, attendancePercent, reasons };
};

const strongestWeakest = (a) => {
  const ranked = a.classStats.filter((c) => c.performance !== null).sort((x, y) => y.performance - x.performance);
  const strongTopics = a.topics.filter((t) => t.isStrong).sort((x, y) => y.accuracy - x.accuracy);
  const weakTopics = a.topics.filter((t) => t.isWeak).sort((x, y) => x.accuracy - y.accuracy);
  return {
    strongestSubject: ranked.length ? { name: ranked[0].name, performance: ranked[0].performance } : null,
    weakestSubject: ranked.length > 1 ? { name: ranked[ranked.length - 1].name, performance: ranked[ranked.length - 1].performance } : null,
    strongTopics, weakTopics
  };
};

/** Compact row for the teacher's student list. */
const buildStudentSummary = (data, studentId, classroomIds, now = new Date()) => {
  const a = analyzeStudent(data, studentId, classroomIds, now);
  const u = data.users.find((x) => x.id === studentId) || {};
  return {
    id: studentId, firstName: u.first_name, lastName: u.last_name, name: fullName(u), email: u.email, username: u.username, avatarUrl: u.avatar_url,
    classrooms: a.classStats.map((c) => ({ id: c.classroomId, name: c.name, subject: c.subject, performance: c.performance, teacherId: c.teacherId, teacherName: c.teacherName })),
    performance: a.performance, band: a.band, label: performanceLabel(a.performance),
    attendancePercent: a.attendancePercent, counts: a.counts,
    weakTopicCount: a.topics.filter((t) => t.isWeak).length,
    needsSupport: a.band === 'needs_support' || a.reasons.length >= 2,
    reasons: a.reasons
  };
};

/** Student-facing personalised recommendations (dashboard section). */
const buildStudentRecommendations = (data, studentId, classroomIds, now = new Date()) => {
  const a = analyzeStudent(data, studentId, classroomIds, now);
  const recs = data.recommendations.filter((r) => r.student_id === studentId && classroomIds.includes(r.classroom_id));
  const trackable = [];
  a.weakTopics.forEach((w) => w.actions.filter((x) => x.resourceId || x.type === 'practice').forEach((x) => trackable.push({ ...x, topic: w.topic })));
  recs.forEach((r) => trackable.push({ type: 'teacher', text: r.message, topic: r.topic, done: r.status === 'completed' }));
  const completed = trackable.filter((x) => x.done).length;
  return {
    performance: a.componentSummary,
    insights: a.insights,
    weakTopics: a.weakTopics,
    strengths: a.topics.filter((t) => t.isStrong).map((t) => ({ topic: t.topic, accuracy: t.accuracy, classroomId: t.classroomId, classroomName: (a.classStats.find((c) => c.classroomId === t.classroomId) || {}).name })),
    topicProgress: a.topics.filter((t) => t.buckets.length).map((t) => ({
      topic: t.topic, classroomId: t.classroomId, accuracy: t.accuracy, trend: t.trend, change: t.change,
      history: t.buckets.map((b) => ({ at: b.at, accuracy: b.accuracy, label: b.quizTitle }))
    })),
    progress: { total: trackable.length, completed, percent: trackable.length ? Math.round((completed / trackable.length) * 100) : null },
    teacherRecommendations: recs.map(mapRecommendation)
  };
};

const mapRecommendation = (r) => ({
  id: r.id, classroomId: r.classroom_id, topic: r.topic, message: r.message, status: r.status,
  materialId: r.material_id, materialTitle: r.material_title, materialUrl: r.material_url,
  practiceQuizId: r.practice_quiz_id, practiceQuizTitle: r.practice_quiz_title,
  teacherName: `${r.teacher_first_name || ''} ${r.teacher_last_name || ''}`.trim(),
  createdAt: r.created_at, completedAt: r.completed_at
});

/** Full individual progress report (teacher view and student's own view). */
const buildProgressReport = (data, studentId, classroomIds, now = new Date()) => {
  const a = analyzeStudent(data, studentId, classroomIds, now);
  const u = data.users.find((x) => x.id === studentId) || {};
  const sw = strongestWeakest(a);
  const recs = data.recommendations.filter((r) => r.student_id === studentId && classroomIds.includes(r.classroom_id));
  const label = (c) => ({ classroomId: c.classroomId, classroomName: c.name });

  const assessments = a.classStats.flatMap((c) => c.results.map((r) => ({ ...r, ...label(c) })))
    .sort((x, y) => new Date(y.at || 0) - new Date(x.at || 0));
  const pendingAssessments = a.classStats.flatMap((c) => [...c.quizzes.items, ...c.exams.items]
    .filter((i) => i.state === 'pending' || i.state === 'missed').map((i) => ({ ...i, ...label(c) })));

  // chronological timeline with change vs the previous result of the same type
  const events = [
    ...assessments.filter((r) => r.percent !== null).map((r) => ({ at: r.at, kind: r.type, title: r.title, percent: r.percent, ...label(a.classStats.find((c) => c.classroomId === r.classroomId)) })),
    ...a.classStats.flatMap((c) => c.assignments.items.filter((i) => i.percent !== null).map((i) => ({ at: i.submittedAt, kind: 'assignment', title: i.title, percent: i.percent, ...label(c) })))
  ].sort((x, y) => new Date(x.at || 0) - new Date(y.at || 0));
  const last = new Map();
  const timeline = events.map((e) => {
    const k = `${e.classroomId}:${e.kind}`;
    const prev = last.get(k);
    last.set(k, e.percent);
    return { ...e, change: prev === undefined ? null : round2(e.percent - prev) };
  });

  const gradeChanges = [];
  const byKey = new Map();
  data.gradeHistory.filter((g) => g.student_id === studentId && classroomIds.includes(g.classroom_id)).forEach((g) => {
    const k = `${g.classroom_id}:${g.period}`;
    const prev = byKey.get(k);
    const total = num(g.total_grade);
    byKey.set(k, total);
    const c = a.classStats.find((x) => x.classroomId === g.classroom_id);
    gradeChanges.push({ at: g.changed_at, classroomId: g.classroom_id, classroomName: c ? c.name : '', period: g.period, total, change: prev === undefined || prev === null || total === null ? null : round2(total - prev) });
  });
  const periodShift = a.classStats.filter((c) => c.grades.midterm.complete && c.grades.finals.complete)
    .map((c) => ({ classroomName: c.name, midterm: c.grades.midterm.total, finals: c.grades.finals.total, change: round2(c.grades.finals.total - c.grades.midterm.total) }));

  return {
    generatedAt: now.toISOString(),
    student: { id: studentId, name: fullName(u), firstName: u.first_name, lastName: u.last_name, email: u.email, username: u.username, avatarUrl: u.avatar_url },
    subjects: a.classStats.map((c) => ({ classroomId: c.classroomId, name: c.name, subject: c.subject, teacherName: c.teacherName, color: c.color })),
    summary: {
      performance: a.performance, label: performanceLabel(a.performance), band: a.band,
      attendancePercent: a.attendancePercent, counts: a.counts,
      standing: a.classStats.length ? a.classStats.map((c) => ({ classroomName: c.name, standing: c.standing, performance: c.performance })) : []
    },
    attendance: a.classStats.map((c) => ({ ...label(c), ...c.attendance })),
    assessments, pendingAssessments,
    quizAverage: avg(a.classStats.map((c) => c.quizzes.avgPercent)),
    examAverage: avg(a.classStats.map((c) => c.exams.avgPercent)),
    assignments: a.classStats.flatMap((c) => c.assignments.items.map((i) => ({ ...i, ...label(c) }))),
    activities: a.classStats.flatMap((c) => c.activities.items.map((i) => ({ ...i, ...label(c) }))),
    participation: a.classStats.map((c) => ({ ...label(c), average: c.participation.average, records: c.participation.records })),
    grades: a.classStats.map((c) => ({
      ...label(c), config: c.config, effective: c.effective, source: c.source, auto: c.auto,
      midterm: c.grades.midterm, finals: c.grades.finals, overall: c.overall, standing: c.standing, remarks: { midterm: c.saved.midterm && c.saved.midterm.remarks, finals: c.saved.finals && c.saved.finals.remarks }
    })),
    strengths: { subject: sw.strongestSubject, topics: sw.strongTopics.map((t) => ({ topic: t.topic, accuracy: t.accuracy, classroomId: t.classroomId })), components: a.componentSummary.filter((c) => c.percent !== null && c.percent >= STRONG) },
    weaknesses: { subject: sw.weakestSubject, topics: sw.weakTopics.map((t) => ({ topic: t.topic, accuracy: t.accuracy, classroomId: t.classroomId, missedQuestions: t.missedQuestions })), components: a.componentSummary.filter((c) => c.percent !== null && c.percent < TARGET) },
    intervention: {
      needsSupport: a.band === 'needs_support' || a.reasons.length >= 2,
      reasons: a.reasons,
      weakTopics: a.weakTopics,
      poorAssessments: assessments.filter((r) => r.percent !== null && r.percent < TARGET).map((r) => ({ quizId: r.quizId, title: r.title, type: r.type, percent: r.percent, classroomName: r.classroomName }))
    },
    insights: a.insights,
    teacherRecommendations: recs.map(mapRecommendation),
    history: { timeline, gradeChanges, periodShift, topicProgress: a.topics.filter((t) => t.buckets.length).map((t) => ({ topic: t.topic, classroomId: t.classroomId, trend: t.trend, change: t.change, history: t.buckets })) },
    pasteAttempts: data.pasteCounts.filter((p) => p.student_id === studentId).reduce((n, p) => n + Number(p.count), 0)
  };
};

module.exports = {
  PERIODS, TARGET, STRONG, configFor, attendanceSummary, analyzeClassroom, analyzeTopics, analyzeStudent,
  buildStudentSummary, buildStudentRecommendations, buildProgressReport, mapRecommendation, avg, num
};
