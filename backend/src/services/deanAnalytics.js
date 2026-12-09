/**
 * Pure school-wide analytics for the Dean dashboard / monitoring / reports.
 * No DB access: takes the rows from academicData.loadAcademicData and reuses analytics.js,
 * so the numbers always match what teachers and students see.
 */
const { round2 } = require('./gradeCalculator');
const A = require('./analytics');

const TARGET = A.TARGET;
const num = A.num;
const avg = A.avg;
// pg returns DATE columns as local-midnight Date objects, so read the LOCAL calendar day (never toISOString)
const dateOnly = (v) => {
  if (v instanceof Date) {
    const p2 = (n) => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p2(v.getMonth() + 1)}-${p2(v.getDate())}`;
  }
  return String(v || '').slice(0, 10);
};

/** Term filter: attendance (session_date) and participation (recorded_on) inside [start, end]. */
const filterByTerm = (data, term) => {
  if (!term) return data;
  const s = dateOnly(term.start_date), e = dateOnly(term.end_date);
  const inside = (d) => { const x = dateOnly(d); return x >= s && x <= e; };
  return {
    ...data,
    attendance: data.attendance.filter((r) => inside(r.session_date)),
    participation: data.participation.filter((r) => inside(r.recorded_on))
  };
};

const weekStart = (d) => {
  const x = new Date(dateOnly(d) + 'T00:00:00Z');
  const day = (x.getUTCDay() + 6) % 7; // Monday = 0
  x.setUTCDate(x.getUTCDate() - day);
  return x.toISOString().slice(0, 10);
};

const buildSchool = (data, studentIds, classroomIds, now = new Date()) => {
  const students = studentIds.map((id) => {
    const s = A.buildStudentSummary(data, id, classroomIds, now);
    const part = data.participation.filter((p) => p.student_id === id).map((p) => p.score);
    return { ...s, participationAverage: avg(part) };
  });

  // ---- classrooms ----
  const classrooms = data.classrooms.map((c) => {
    const att = data.attendance.filter((r) => r.classroom_id === c.id);
    const attSum = A.attendanceSummary(att);
    const part = data.participation.filter((p) => p.classroom_id === c.id);
    const members = data.members.filter((m) => m.classroom_id === c.id).map((m) => m.user_id);
    const perf = students.map((s) => (s.classrooms.find((x) => x.id === c.id) || {}).performance).filter((v) => v !== null && v !== undefined);
    const dates = [...new Set(att.map((r) => dateOnly(r.session_date)))].sort();
    const lastAttendance = dates.length ? dates[dates.length - 1] : null;
    return {
      id: c.id, name: c.name, subject: c.subject, color: c.color_theme,
      teacherId: c.teacher_id, teacherName: `${c.teacher_first_name} ${c.teacher_last_name}`.trim(),
      studentCount: members.length,
      avgPerformance: avg(perf),
      attendancePercent: attSum.percent, present: attSum.present, late: attSum.late, absent: attSum.absent, excused: attSum.excused,
      attendanceSessions: dates.length, lastAttendance,
      participationAverage: avg(part.map((p) => p.score)), participationRecords: part.length
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  // ---- teachers ----
  const byTeacher = new Map();
  classrooms.forEach((c) => {
    if (!byTeacher.has(c.teacherId)) byTeacher.set(c.teacherId, { id: c.teacherId, name: c.teacherName, classrooms: [] });
    byTeacher.get(c.teacherId).classrooms.push(c);
  });
  const teachers = [...byTeacher.values()].map((t) => {
    const cids = new Set(t.classrooms.map((c) => c.id));
    const studentSet = new Set(data.members.filter((m) => cids.has(m.classroom_id)).map((m) => m.user_id));
    const att = A.attendanceSummary(data.attendance.filter((r) => cids.has(r.classroom_id)));
    const part = data.participation.filter((p) => cids.has(p.classroom_id)).map((p) => p.score);
    return {
      id: t.id, name: t.name,
      classroomCount: t.classrooms.length, studentCount: studentSet.size,
      subjects: [...new Set(t.classrooms.map((c) => c.subject).filter(Boolean))],
      avgPerformance: avg(t.classrooms.map((c) => c.avgPerformance)),
      attendancePercent: att.percent, participationAverage: avg(part),
      needsSupportCount: students.filter((s) => s.needsSupport && s.classrooms.some((x) => cids.has(x.id))).length,
      lastAttendance: t.classrooms.map((c) => c.lastAttendance).filter(Boolean).sort().pop() || null
    };
  }).sort((a, b) => a.name.localeCompare(b.name));

  // ---- attention list ----
  const attention = students.filter((s) => s.needsSupport).map((s) => {
    const reasons = [...s.reasons];
    if (s.participationAverage !== null && s.participationAverage < TARGET) reasons.push(`Participation is ${s.participationAverage}%`);
    const severity = (s.performance !== null && s.performance < 65) || reasons.length >= 4 ? 'high' : 'medium';
    return {
      id: s.id, name: s.name, email: s.email, performance: s.performance, attendancePercent: s.attendancePercent,
      participationAverage: s.participationAverage, reasons, severity,
      classrooms: s.classrooms.map((x) => ({ id: x.id, name: x.name, subject: x.subject, teacherName: x.teacherName, teacherId: x.teacherId, performance: x.performance })),
      counts: s.counts
    };
  }).sort((a, b) => (a.severity === b.severity ? (a.performance ?? 101) - (b.performance ?? 101) : a.severity === 'high' ? -1 : 1));

  // ---- cards ----
  const withPerf = students.filter((s) => s.performance !== null);
  const allAtt = A.attendanceSummary(data.attendance);
  const bands = { excelling: 0, on_track: 0, needs_support: 0, no_data: 0 };
  students.forEach((s) => { bands[s.band] += 1; });
  const cards = {
    students: students.length,
    avgPerformance: avg(withPerf.map((s) => s.performance)),
    passRate: withPerf.length ? round2((withPerf.filter((s) => s.performance >= TARGET).length / withPerf.length) * 100) : null,
    attendancePercent: allAtt.percent,
    participationAverage: avg(data.participation.map((p) => p.score)),
    needsSupport: attention.length,
    bands
  };

  // ---- weekly attendance trend (last 8 weeks that have data) ----
  const weeks = new Map();
  data.attendance.forEach((r) => {
    const k = weekStart(r.session_date);
    if (!weeks.has(k)) weeks.set(k, []);
    weeks.get(k).push(r);
  });
  const attendanceTrend = [...weeks.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-8)
    .map(([week, rows]) => ({ week, percent: A.attendanceSummary(rows).percent, records: rows.length }));

  // ---- alerts (computed live from real records) ----
  const alerts = [];
  const nowMs = now.getTime();
  classrooms.forEach((c) => {
    if (c.studentCount > 0 && c.lastAttendance === null) {
      alerts.push({ type: 'no_attendance', severity: 'info', message: `${c.name} (${c.teacherName}) has no attendance recorded yet.` });
    } else if (c.studentCount > 0 && c.lastAttendance && (nowMs - new Date(`${c.lastAttendance}T00:00:00Z`).getTime()) / 86400000 > 21) {
      alerts.push({ type: 'stale_attendance', severity: 'info', message: `${c.name} (${c.teacherName}): no attendance recorded in over 3 weeks.` });
    }
    if (c.attendancePercent !== null && c.attendancePercent < TARGET) {
      alerts.push({ type: 'low_attendance', severity: 'warning', message: `${c.name}: class attendance is ${c.attendancePercent}%.` });
    }
    if (c.avgPerformance !== null && c.avgPerformance < TARGET) {
      alerts.push({ type: 'low_performance', severity: 'warning', message: `${c.name}: class average performance is ${c.avgPerformance}%.` });
    }
  });
  if (attention.length) alerts.unshift({ type: 'attention', severity: 'danger', message: `${attention.length} student${attention.length === 1 ? '' : 's'} need academic attention.` });

  return { students, classrooms, teachers, attention, cards, attendanceTrend, alerts };
};

// ------------------------------------------------------------------
// Reports (rows for preview/CSV)
// ------------------------------------------------------------------
const pct = (v) => (v === null || v === undefined ? '' : v);
const REPORTS = {
  students: {
    title: 'Student Academic Summary',
    columns: ['Student', 'Email', 'Subjects', 'Teachers', 'Performance %', 'Attendance %', 'Participation %', 'Status', 'Late', 'Missing'],
    rows: (s) => s.students.map((x) => [
      x.name, x.email, x.classrooms.map((c) => c.name).join('; '), [...new Set(x.classrooms.map((c) => c.teacherName))].join('; '),
      pct(x.performance), pct(x.attendancePercent), pct(x.participationAverage),
      ({ excelling: 'Performing well', on_track: 'On track', needs_support: 'Needs support', no_data: 'No data yet' })[x.band],
      x.counts.assignmentsLate, x.counts.assignmentsMissing + x.counts.activitiesMissed
    ])
  },
  teachers: {
    title: 'Teacher Overview',
    columns: ['Teacher', 'Subjects', 'Classes', 'Students', 'Avg performance %', 'Attendance %', 'Participation %', 'Students needing support', 'Last attendance'],
    rows: (s) => s.teachers.map((t) => [t.name, t.subjects.join('; '), t.classroomCount, t.studentCount, pct(t.avgPerformance), pct(t.attendancePercent), pct(t.participationAverage), t.needsSupportCount, t.lastAttendance || ''])
  },
  attendance: {
    title: 'Attendance & Participation by Class',
    columns: ['Class', 'Subject', 'Teacher', 'Students', 'Sessions', 'Attendance %', 'Present', 'Late', 'Absent', 'Excused', 'Participation %', 'Last attendance'],
    rows: (s) => s.classrooms.map((c) => [c.name, c.subject || '', c.teacherName, c.studentCount, c.attendanceSessions, pct(c.attendancePercent), c.present, c.late, c.absent, c.excused, pct(c.participationAverage), c.lastAttendance || ''])
  },
  attention: {
    title: 'Students Requiring Attention',
    columns: ['Student', 'Severity', 'Performance %', 'Attendance %', 'Subjects', 'Teachers', 'Reasons'],
    rows: (s) => s.attention.map((a) => [a.name, a.severity, pct(a.performance), pct(a.attendancePercent), a.classrooms.map((c) => c.name).join('; '), [...new Set(a.classrooms.map((c) => c.teacherName))].join('; '), a.reasons.join('; ')])
  }
};

/** CSV-safe cell: quotes, and neutralises spreadsheet formulas (=, +, -, @). */
const csvCell = (v) => {
  let s = v === null || v === undefined ? '' : String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (columns, rows) => `﻿${[columns, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

module.exports = { filterByTerm, buildSchool, REPORTS, toCsv, csvCell, weekStart };
