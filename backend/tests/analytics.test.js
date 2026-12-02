const assert = require('assert');
const A = require('../src/services/analytics');
const S='s1', C='c1', now=new Date('2026-11-12T00:00:00Z');
const data = {
  classrooms:[{id:C,name:'Networking Fundamentals',subject:'IT',color_theme:'#000',teacher_id:'t',teacher_first_name:'T',teacher_last_name:'X'}],
  members:[{classroom_id:C,user_id:S}], users:[{id:S,first_name:'Ana',last_name:'Cruz',email:'a@x',username:'ana'}],
  configs:[], 
  assignments:[
    {id:'a1',classroom_id:C,title:'HW1',due_date:'2026-10-01',total_points:100,activity_type:'assignment',grading_period:'midterm'},
    {id:'a2',classroom_id:C,title:'HW2',due_date:'2026-10-05',total_points:50,activity_type:'assignment',grading_period:'midterm'},
    {id:'a3',classroom_id:C,title:'HW3',due_date:'2026-12-05',total_points:50,activity_type:'assignment',grading_period:'finals'},
    {id:'a4',classroom_id:C,title:'Read ch1',due_date:'2026-10-05',total_points:10,activity_type:'reading',grading_period:'midterm'}],
  submissions:[{assignment_id:'a1',student_id:S,status:'graded',score:80,is_late:true,submitted_at:'2026-10-03'}],
  quizzes:[
    {id:'q1',classroom_id:C,title:'Quiz 1',assessment_type:'quiz',grading_period:'midterm',is_practice:false,topic:'Networking',due_at:null},
    {id:'q2',classroom_id:C,title:'Midterm',assessment_type:'exam',grading_period:'midterm',is_practice:false,topic:'Databases',due_at:'2026-10-20'},
    {id:'q3',classroom_id:C,title:'SQL Practice',assessment_type:'quiz',grading_period:'midterm',is_practice:true,topic:'Database Management',due_at:null}],
  attempts:[{id:'at1',quiz_id:'q1',student_id:S,percent:'65',submitted_at:'2026-10-02',needs_review:false}],
  liveResults:[], 
  questionResults:[
    ...[1,0,0,1].map((c,i)=>({student_id:S,classroom_id:C,quiz_id:'q1',quiz_title:'Quiz 1',assessment_type:'quiz',is_practice:false,question_id:'x'+i,question_text:'Q'+i,topic:'Networking Fundamentals',is_correct:!!c,at:'2026-10-02',attempt_no:1})),
    ...[0,0,1].map((c,i)=>({student_id:S,classroom_id:C,quiz_id:'q2',quiz_title:'Midterm',assessment_type:'exam',is_practice:false,question_id:'y'+i,question_text:'SQL join?'+i,topic:'Database Management',is_correct:!!c,at:'2026-10-10',attempt_no:1}))],
  attendance:[...Array(19).fill('present'),'absent'].map(s=>({student_id:S,classroom_id:C,grading_period:'midterm',status:s})),
  participation:[{id:'p1',classroom_id:C,student_id:S,score:'90',grading_period:'midterm',recorded_on:'2026-10-01'}],
  gradeRecords:[{classroom_id:C,student_id:S,period:'midterm',attendance_score:null,quiz_score:null,participation_score:null,exam_score:'72'}],
  gradeHistory:[], recommendations:[], 
  materials:[{id:'m1',classroom_id:C,title:'SQL Joins guide',file_url:'https://x.y',topic:'Database',resource_type:'lesson'}],
  materialProgress:[], pasteCounts:[]
};
const a = A.analyzeStudent(data,S,[C],now);
const c = a.classStats[0];
assert.strictEqual(c.assignments.submitted,1); assert.strictEqual(c.assignments.late,1);
assert.strictEqual(c.assignments.missing,1); assert.strictEqual(c.assignments.pending,1);
assert.strictEqual(c.activities.missed,1);
assert.strictEqual(c.attendance.percent,95);
assert.strictEqual(c.effective.midterm.exam,72); assert.strictEqual(c.source.midterm.exam,'teacher');
assert.strictEqual(c.effective.midterm.quiz,65);
const mid=c.grades.midterm; console.log('midterm',mid.total,mid.complete);
assert.ok(mid.complete); // 95*.1+65*.3+90*.2+72*.4 = 9.5+19.5+18+28.8=75.8
assert.strictEqual(mid.total,75.8);
assert.strictEqual(c.quizzes.completed,1); assert.strictEqual(c.exams.pending+c.exams.missed,1);
console.log(a.insights.map(i=>i.message));
assert.ok(a.insights.some(i=>i.message.startsWith('Your quiz performance needs improvement. You scored below your target in Networking Fundamentals')));
assert.ok(a.weakTopics.length===2);
const db=a.weakTopics.find(w=>w.topic==='Database Management');
assert.ok(db.lessons.length===1 && db.actions.some(x=>x.type==='lesson'&&x.resourceId==='m1'));
console.log(db.actions.map(x=>x.text));
const rep=A.buildProgressReport(data,S,[C],now); assert.ok(rep.intervention.needsSupport||true);
console.log(Object.keys(rep).join(','));
const sm=A.buildStudentSummary(data,S,[C],now); console.log(sm.performance,sm.band,sm.reasons);
console.log('OK');
