import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { activityAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ProgressBar from '../shared/ProgressBar';

const STATUS = ['present', 'late', 'absent', 'excused'] as const;
const sColor: Record<string, string> = { present: 'bg-emerald-100 text-emerald-700', late: 'bg-amber-100 text-amber-700', absent: 'bg-red-100 text-red-700', excused: 'bg-blue-100 text-blue-700' };
const inputCls = 'text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none focus:border-plmun-gold bg-white';

/** Student view: own attendance + participation */
const StudentRecords: React.FC<{ classroomId: string }> = ({ classroomId }) => {
  const [att, setAtt] = useState<any>(null);
  const [part, setPart] = useState<any[]>([]);
  useEffect(() => {
    Promise.all([activityAPI.getAttendance(classroomId), activityAPI.getParticipation(classroomId)])
      .then(([a, p]) => { setAtt(a.data); setPart(p.data.data); })
      .catch((e) => toast.error(errMsg(e, 'Failed to load records')));
  }, [classroomId]);
  if (!att) return <div className="animate-pulse h-24 bg-white rounded-2xl" />;
  const avg = part.length ? Math.round((part.reduce((n, p) => n + Number(p.score), 0) / part.length) * 100) / 100 : null;
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
        <h3 className="font-bold text-plmun-green mb-2">My Attendance</h3>
        <ProgressBar value={att.summary.percent} showLabel />
        <p className="text-xs text-plmun-green/50 mt-1 mb-3">Present {att.summary.present} · Late {att.summary.late} · Absent {att.summary.absent} · Excused {att.summary.excused}</p>
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
          {att.data.map((r: any) => (
            <div key={r.id} className="flex items-center justify-between text-sm px-3 py-2.5 rounded-xl border border-plmun-green/15 bg-plmun-green-pale/40">
              <span><span className="font-semibold text-plmun-green">{format(new Date(r.session_date), 'EEE, MMM d, yyyy')}</span>{r.session_title && <span className="block text-xs text-plmun-green/40">{r.session_title}</span>}</span>
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold capitalize ${sColor[r.status]}`}>{r.status}</span>
            </div>
          ))}
          {!att.data.length && <p className="text-sm text-plmun-green/40">No attendance recorded yet.</p>}
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
        <h3 className="font-bold text-plmun-green mb-2">My Class Participation</h3>
        <ProgressBar value={avg} showLabel />
        <div className="space-y-1 mt-3 max-h-72 overflow-y-auto">
          {part.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-sm py-1 border-b border-plmun-green/5">
              <span>{format(new Date(p.recorded_on), 'MMM d, yyyy')} <span className="text-xs text-plmun-green/40">{p.note}</span></span>
              <span className="font-semibold text-plmun-green">{Number(p.score)}</span>
            </div>
          ))}
          {!part.length && <p className="text-sm text-plmun-green/40">No participation recorded yet.</p>}
        </div>
      </div>
    </div>
  );
};

/** Teacher view: take attendance + record participation */
const TeacherRecords: React.FC<{ classroomId: string; members: any[] }> = ({ classroomId, members }) => {
  const [sessions, setSessions] = useState<any[]>([]);
  const [part, setPart] = useState<any[]>([]);
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [title, setTitle] = useState('');
  const [period, setPeriod] = useState('midterm');
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pf, setPf] = useState({ studentId: '', score: '', note: '', gradingPeriod: 'midterm' });
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyRec, setBusyRec] = useState<string | null>(null);

  const load = async () => {
    try {
      const [a, p] = await Promise.all([activityAPI.getAttendance(classroomId), activityAPI.getParticipation(classroomId)]);
      setSessions(a.data.data); setPart(p.data.data);
    } catch (e) { toast.error(errMsg(e, 'Failed to load records')); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [classroomId]);
  useEffect(() => { setMarks(Object.fromEntries(members.map((m) => [m.id, 'present']))); }, [members]);

  const saveAttendance = async () => {
    if (!members.length) { toast.error('No enrolled students yet'); return; }
    setSaving(true);
    try {
      await activityAPI.createAttendance(classroomId, { sessionDate: date, title: title || undefined, gradingPeriod: period, records: members.map((m) => ({ studentId: m.id, status: marks[m.id] || 'present' })) });
      toast.success('Attendance saved'); setTitle(''); await load();
    } catch (e) { toast.error(errMsg(e, 'Failed to save attendance')); }
    finally { setSaving(false); }
  };
  const delSession = async (id: string) => {
    if (!window.confirm('Delete this attendance session?')) return;
    try { await activityAPI.deleteAttendance(classroomId, id); setSessions((s) => s.filter((x) => x.id !== id)); toast.success('Deleted'); } catch (e) { toast.error(errMsg(e)); }
  };
  const changeStatus = async (sessionId: string, studentId: string, status: string) => {
    setBusyRec(`${sessionId}:${studentId}`);
    try {
      await activityAPI.updateAttendance(classroomId, sessionId, { records: [{ studentId, status }] });
      setSessions((list) => list.map((x) => x.id !== sessionId ? x : {
        ...x, records: x.records.some((r: any) => r.student_id === studentId)
          ? x.records.map((r: any) => r.student_id === studentId ? { ...r, status } : r)
          : [...x.records, { student_id: studentId, status }],
      }));
    } catch (e) { toast.error(errMsg(e, 'Failed to update attendance')); }
    finally { setBusyRec(null); }
  };
  const addPart = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(pf.score);
    if (!pf.studentId) { toast.error('Choose a student'); return; }
    if (pf.score === '' || !Number.isFinite(n) || n < 0 || n > 100) { toast.error('Score must be between 0 and 100'); return; }
    try { await activityAPI.addParticipation(classroomId, { ...pf, score: n }); toast.success('Participation recorded'); setPf({ ...pf, score: '', note: '' }); await load(); }
    catch (err) { toast.error(errMsg(err, 'Failed to save')); }
  };
  const delPart = async (id: string) => { try { await activityAPI.deleteParticipation(classroomId, id); setPart((p) => p.filter((x) => x.id !== id)); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 space-y-3">
        <h3 className="font-bold text-plmun-green">Take Attendance</h3>
        <div className="flex flex-wrap gap-2">
          <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
          <input className={`${inputCls} flex-1 min-w-[120px]`} placeholder="Session title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className={inputCls} value={period} onChange={(e) => setPeriod(e.target.value)}><option value="midterm">Midterm</option><option value="finals">Finals</option></select>
        </div>
        <div className="space-y-1 max-h-64 overflow-y-auto">
          {members.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-2 py-1">
              <span className="text-sm text-plmun-green">{m.first_name} {m.last_name}</span>
              <div className="flex gap-1">
                {STATUS.map((s) => (
                  <button key={s} type="button" onClick={() => setMarks({ ...marks, [m.id]: s })}
                    className={`text-[11px] px-2 py-1 rounded-full capitalize font-semibold border ${marks[m.id] === s ? sColor[s] + ' border-transparent' : 'border-plmun-green/10 text-plmun-green/40'}`}>{s}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <button onClick={saveAttendance} disabled={saving} className="w-full bg-plmun-green text-white py-2 rounded-xl text-sm font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Save Attendance'}</button>
        <div className="pt-3 border-t border-plmun-green/10">
          <h4 className="text-sm font-bold text-plmun-green mb-2">Attendance history</h4>
          <div className="space-y-3 max-h-[28rem] overflow-y-auto pr-1">
            {sessions.map((sess) => {
              const present = sess.records.filter((r: any) => r.status === 'present').length;
              const isOpen = openId === sess.id;
              return (
                <div key={sess.id} className="rounded-xl border border-plmun-green/15 bg-plmun-green-pale/40 overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-4 py-3">
                    <button type="button" onClick={() => setOpenId(isOpen ? null : sess.id)} className="flex-1 text-left">
                      <p className="font-semibold text-plmun-green">{format(new Date(sess.session_date), 'EEEE, MMM d, yyyy')}</p>
                      <p className="text-xs text-plmun-green/50 mt-0.5">
                        {sess.session_title ? `${sess.session_title} · ` : ''}<span className="capitalize">{sess.grading_period}</span> · {present}/{sess.records.length} present
                        <span className="ml-2 text-plmun-gold-dark font-semibold">{isOpen ? 'Hide ▲' : 'View / edit ▼'}</span>
                      </p>
                    </button>
                    <button onClick={() => delSession(sess.id)} className="text-xs text-red-500 hover:underline">Delete</button>
                  </div>
                  {isOpen && (
                    <div className="border-t border-plmun-green/10 bg-white px-4 py-2 space-y-1">
                      {members.map((m) => {
                        const rec = sess.records.find((r: any) => r.student_id === m.id);
                        return (
                          <div key={m.id} className="flex items-center justify-between gap-2 py-1">
                            <span className="text-sm text-plmun-green">{m.first_name} {m.last_name}</span>
                            <div className="flex gap-1">
                              {STATUS.map((st) => (
                                <button key={st} type="button" disabled={busyRec === `${sess.id}:${m.id}`} onClick={() => changeStatus(sess.id, m.id, st)}
                                  className={`text-[11px] px-2 py-1 rounded-full capitalize font-semibold border ${rec?.status === st ? sColor[st] + ' border-transparent' : 'border-plmun-green/10 text-plmun-green/40 hover:border-plmun-green/30'}`}>{st}</button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {!sessions.length && <p className="text-sm text-plmun-green/40">No attendance saved yet.</p>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 space-y-3">
        <h3 className="font-bold text-plmun-green">Class Participation</h3>
        <form onSubmit={addPart} className="grid grid-cols-2 gap-2">
          <select className={inputCls} value={pf.studentId} onChange={(e) => setPf({ ...pf, studentId: e.target.value })}>
            <option value="">Student…</option>{members.map((m) => <option key={m.id} value={m.id}>{m.first_name} {m.last_name}</option>)}
          </select>
          <input className={inputCls} type="number" min={0} max={100} step="0.01" placeholder="Score 0–100" value={pf.score} onChange={(e) => setPf({ ...pf, score: e.target.value })} />
          <input className={inputCls} placeholder="Note (optional)" value={pf.note} onChange={(e) => setPf({ ...pf, note: e.target.value })} />
          <select className={inputCls} value={pf.gradingPeriod} onChange={(e) => setPf({ ...pf, gradingPeriod: e.target.value })}><option value="midterm">Midterm</option><option value="finals">Finals</option></select>
          <button className="col-span-2 bg-plmun-green text-white py-2 rounded-xl text-sm font-semibold">Record</button>
        </form>
        <div className="max-h-72 overflow-y-auto space-y-1">
          {part.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-sm py-1 border-b border-plmun-green/5">
              <span>{p.first_name} {p.last_name} <span className="text-xs text-plmun-green/40">{format(new Date(p.recorded_on), 'MMM d')} · {p.grading_period} {p.note && `· ${p.note}`}</span></span>
              <span className="flex items-center gap-2"><b>{Number(p.score)}</b><button onClick={() => delPart(p.id)} className="text-xs text-red-500">✕</button></span>
            </div>
          ))}
          {!part.length && <p className="text-sm text-plmun-green/40">No participation recorded yet.</p>}
        </div>
      </div>
    </div>
  );
};

/** Dean view: attendance sessions and participation records, no editing controls */
const ReadOnlyRecords: React.FC<{ classroomId: string; members: any[] }> = ({ classroomId, members }) => {
  const [sessions, setSessions] = useState<any[] | null>(null);
  const [part, setPart] = useState<any[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    Promise.all([activityAPI.getAttendance(classroomId), activityAPI.getParticipation(classroomId)])
      .then(([a, p]) => { setSessions(a.data.data); setPart(p.data.data); })
      .catch((e) => { toast.error(errMsg(e, 'Failed to load records')); setSessions([]); });
  }, [classroomId]);
  if (!sessions) return <div className="animate-pulse h-24 bg-white rounded-2xl" />;
  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
        <h3 className="font-bold text-plmun-green mb-3">Attendance history</h3>
        <div className="space-y-3 max-h-[32rem] overflow-y-auto pr-1">
          {sessions.map((sess) => {
            const c = (st: string) => sess.records.filter((r: any) => r.status === st).length;
            const isOpen = openId === sess.id;
            return (
              <div key={sess.id} className="rounded-xl border border-plmun-green/15 bg-plmun-green-pale/40 overflow-hidden">
                <button type="button" onClick={() => setOpenId(isOpen ? null : sess.id)} className="w-full text-left px-4 py-3">
                  <p className="font-semibold text-plmun-green">{format(new Date(sess.session_date), 'EEEE, MMM d, yyyy')}</p>
                  <p className="text-xs text-plmun-green/50 mt-0.5">{sess.session_title ? `${sess.session_title} · ` : ''}<span className="capitalize">{sess.grading_period}</span> · Present {c('present')} · Late {c('late')} · Absent {c('absent')} · Excused {c('excused')}
                    <span className="ml-2 text-plmun-gold-dark font-semibold">{isOpen ? 'Hide ▲' : 'View ▼'}</span></p>
                </button>
                {isOpen && (
                  <div className="border-t border-plmun-green/10 bg-white px-4 py-2 space-y-1">
                    {members.map((m) => {
                      const rec = sess.records.find((r: any) => r.student_id === m.id);
                      return (
                        <div key={m.id} className="flex items-center justify-between gap-2 py-1">
                          <span className="text-sm text-plmun-green">{m.first_name} {m.last_name}</span>
                          {rec ? <span className={`text-[11px] px-2 py-0.5 rounded-full capitalize font-semibold ${sColor[rec.status]}`}>{rec.status}</span> : <span className="text-[11px] text-plmun-green/30">—</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
          {!sessions.length && <p className="text-sm text-plmun-green/40">No attendance has been recorded yet.</p>}
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
        <h3 className="font-bold text-plmun-green mb-3">Class participation</h3>
        <div className="max-h-[32rem] overflow-y-auto space-y-1">
          {part.map((p) => (
            <div key={p.id} className="flex items-center justify-between text-sm py-1 border-b border-plmun-green/5">
              <span>{p.first_name} {p.last_name} <span className="text-xs text-plmun-green/40">{format(new Date(p.recorded_on), 'MMM d')} · {p.grading_period} {p.note && `· ${p.note}`}</span></span>
              <b>{Number(p.score)}</b>
            </div>
          ))}
          {!part.length && <p className="text-sm text-plmun-green/40">No participation recorded yet.</p>}
        </div>
      </div>
    </div>
  );
};

const RecordsTab: React.FC<{ classroomId: string; isTeacher: boolean; members: any[]; readOnly?: boolean }> = ({ classroomId, isTeacher, members, readOnly = false }) =>
  isTeacher ? (readOnly ? <ReadOnlyRecords classroomId={classroomId} members={members} /> : <TeacherRecords classroomId={classroomId} members={members} />) : <StudentRecords classroomId={classroomId} />;
export default RecordsTab;
