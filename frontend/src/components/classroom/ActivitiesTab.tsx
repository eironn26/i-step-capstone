import React, { useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { activityAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { Linkified } from '../../utils/linkify';

const inputCls = 'w-full text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none focus:border-plmun-gold';
const TYPE_LABEL: Record<string, string> = { assignment: '📝 Assignment', reading: '📖 Reading', video: '🎬 Video', quiz: '🎯 Quiz activity' };

const stateOf = (a: any) => {
  if (a.submitted_at) return a.submission_status === 'graded' ? { t: 'Graded', c: 'bg-emerald-100 text-emerald-700' } : a.is_late ? { t: 'Submitted late', c: 'bg-amber-100 text-amber-700' } : { t: 'Submitted', c: 'bg-blue-100 text-blue-700' };
  if (a.due_date && new Date(a.due_date) < new Date()) return { t: 'Missing', c: 'bg-red-100 text-red-700' };
  return { t: 'Pending', c: 'bg-gray-100 text-gray-600' };
};

// ---------- teacher: submissions + grading ----------
const SubmissionsPanel: React.FC<{ assignment: any; readOnly?: boolean }> = ({ assignment, readOnly = false }) => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [grading, setGrading] = useState<Record<string, { score: string; feedback: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    try { const r = await activityAPI.listSubmissions(assignment.id); setRows(r.data.data.submissions); }
    catch (e) { toast.error(errMsg(e, 'Failed to load submissions')); setRows([]); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [assignment.id]);

  const save = async (row: any) => {
    const g = grading[row.submission_id] || { score: String(row.score ?? ''), feedback: row.feedback || '' };
    const score = Number(g.score);
    if (g.score === '' || !Number.isFinite(score) || score < 0 || score > assignment.total_points) { toast.error(`Score must be between 0 and ${assignment.total_points}`); return; }
    setBusy(row.submission_id);
    try { await activityAPI.grade(row.submission_id, { score, feedback: g.feedback }); toast.success('Graded'); await load(); }
    catch (e) { toast.error(errMsg(e, 'Failed to save grade')); }
    finally { setBusy(null); }
  };

  if (!rows) return <div className="animate-pulse h-16 bg-gray-50 rounded-xl mt-3" />;
  return (
    <div className="mt-3 space-y-2">
      {rows.map((r) => (
        <div key={r.student_id} className="rounded-xl border border-plmun-green/10 p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-plmun-green">{r.first_name} {r.last_name}</p>
            <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${r.submitted_at ? (r.status === 'graded' ? 'bg-emerald-100 text-emerald-700' : r.is_late ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700') : 'bg-gray-100 text-gray-500'}`}>
              {r.submitted_at ? (r.status === 'graded' ? 'Graded' : r.is_late ? 'Late' : 'Submitted') : 'Not submitted'}
            </span>
          </div>
          {r.submitted_at && (
            <>
              <Linkified text={r.content || ''} className="text-sm text-plmun-green/70 mt-2 bg-plmun-green-pale rounded-lg p-2" />
              {readOnly ? (
                <p className="text-sm mt-2 text-plmun-green">Score: <b>{r.score ?? '—'}</b>/{assignment.total_points}{r.feedback ? <span className="text-plmun-green/60"> · {r.feedback}</span> : null}</p>
              ) : (
              <div className="flex flex-wrap gap-2 mt-2 items-center">
                <input type="number" min={0} max={assignment.total_points} placeholder={`/${assignment.total_points}`} className="w-24 text-sm rounded-lg px-2 py-1.5 border border-plmun-green/15"
                  value={grading[r.submission_id]?.score ?? (r.score ?? '')}
                  onChange={(e) => setGrading({ ...grading, [r.submission_id]: { score: e.target.value, feedback: grading[r.submission_id]?.feedback ?? (r.feedback || '') } })} />
                <input placeholder="Feedback (optional)" className="flex-1 min-w-[140px] text-sm rounded-lg px-2 py-1.5 border border-plmun-green/15"
                  value={grading[r.submission_id]?.feedback ?? (r.feedback || '')}
                  onChange={(e) => setGrading({ ...grading, [r.submission_id]: { score: grading[r.submission_id]?.score ?? String(r.score ?? ''), feedback: e.target.value } })} />
                <button disabled={busy === r.submission_id} onClick={() => save(r)} className="bg-plmun-green text-white text-xs font-semibold px-3 py-2 rounded-lg disabled:opacity-50">
                  {busy === r.submission_id ? 'Saving…' : r.status === 'graded' ? 'Update grade' : 'Grade'}
                </button>
              </div>
              )}
            </>
          )}
        </div>
      ))}
    </div>
  );
};

// ---------- student: submit ----------
const SubmitBox: React.FC<{ a: any; onDone: () => void }> = ({ a, onDone }) => {
  const [text, setText] = useState(a.submission_content || '');
  const [sending, setSending] = useState(false);
  const locked = a.submission_status === 'graded';
  const send = async () => {
    if (!text.trim()) { toast.error('Write your answer or paste a link first'); return; }
    setSending(true);
    try { const r = await activityAPI.submit(a.id, text); toast.success(r.data.message || 'Submitted'); onDone(); }
    catch (e) { toast.error(errMsg(e, 'Submission failed')); }
    finally { setSending(false); }
  };
  return (
    <div className="mt-3 space-y-2">
      <textarea disabled={locked} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your answer or paste a link to your work…" className={inputCls} />
      {!locked && <button disabled={sending} onClick={send} className="bg-plmun-green text-white text-sm font-semibold px-4 py-2 rounded-xl disabled:opacity-50">{sending ? 'Submitting…' : a.submitted_at ? 'Resubmit' : 'Submit'}</button>}
      {a.score !== null && a.score !== undefined && <p className="text-sm font-semibold text-emerald-700">Score: {a.score}/{a.total_points}</p>}
      {a.feedback && <p className="text-sm text-plmun-green/70">Feedback: {a.feedback}</p>}
    </div>
  );
};

const ActivitiesTab: React.FC<{ classroomId: string; isTeacher: boolean; readOnly?: boolean }> = ({ classroomId, isTeacher, readOnly = false }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: '', activityType: 'assignment', gradingPeriod: 'midterm', dueDate: '', totalPoints: '100', description: '' });

  const load = async () => {
    try { const r = await activityAPI.listAssignments(classroomId); setItems(r.data.data); }
    catch (e) { toast.error(errMsg(e, 'Failed to load activities')); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [classroomId]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    try {
      await activityAPI.createAssignment(classroomId, { ...form, dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : undefined, totalPoints: Number(form.totalPoints) });
      toast.success('Activity posted'); setShow(false);
      setForm({ title: '', activityType: 'assignment', gradingPeriod: 'midterm', dueDate: '', totalPoints: '100', description: '' });
      await load();
    } catch (err) { toast.error(errMsg(err, 'Failed to create activity')); }
    finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this activity and all submissions?')) return;
    try { await activityAPI.deleteAssignment(id); setItems((x) => x.filter((a) => a.id !== id)); toast.success('Deleted'); }
    catch (e) { toast.error(errMsg(e, 'Failed to delete')); }
  };

  return (
    <div className="space-y-4">
      {isTeacher && !readOnly && (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          {!show ? <button onClick={() => setShow(true)} className="bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-plmun-green-light">+ New Activity</button> : (
            <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required className={inputCls} placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select className={inputCls} value={form.activityType} onChange={(e) => setForm({ ...form, activityType: e.target.value })}>
                {Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <select className={inputCls} value={form.gradingPeriod} onChange={(e) => setForm({ ...form, gradingPeriod: e.target.value })}>
                <option value="midterm">Midterm period</option><option value="finals">Finals period</option>
              </select>
              <input className={inputCls} type="datetime-local" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              <input className={inputCls} type="number" min={1} max={1000} placeholder="Total points" value={form.totalPoints} onChange={(e) => setForm({ ...form, totalPoints: e.target.value })} />
              <textarea className={`${inputCls} sm:col-span-2`} rows={2} placeholder="Instructions / description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button type="button" onClick={() => setShow(false)} className="px-4 py-2 text-sm text-plmun-green/60">Cancel</button>
                <button disabled={saving} className="bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">{saving ? 'Posting…' : 'Post'}</button>
              </div>
            </form>
          )}
        </div>
      )}

      {loading ? <div className="animate-pulse h-24 bg-white rounded-2xl" /> : items.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 text-center py-14"><p className="text-4xl mb-2">📝</p><p className="text-plmun-green/50 text-sm">No activities yet.</p></div>
      ) : items.map((a) => {
        const st = isTeacher ? null : stateOf(a);
        return (
          <div key={a.id} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-plmun-green">{a.title}</p>
                <p className="text-xs text-plmun-green/40 mt-0.5">{TYPE_LABEL[a.activity_type] || a.activity_type} · {a.grading_period} · {a.total_points} pts{a.due_date && ` · Due ${format(new Date(a.due_date), 'MMM d, h:mm a')}`}</p>
                {a.description && <Linkified text={a.description} className="text-sm text-plmun-green/60 mt-1" />}
              </div>
              {isTeacher ? (
                <div className="flex flex-col items-end gap-1 text-xs">
                  <span className="text-plmun-green/60">{a.submitted_count}/{a.student_count} submitted · {a.late_count} late</span>
                  <div className="flex gap-3">
                    <button onClick={() => setOpen(open === a.id ? null : a.id)} className="text-plmun-gold-dark font-semibold hover:underline">{open === a.id ? 'Hide' : 'Submissions'}</button>
                    {!readOnly && <button onClick={() => remove(a.id)} className="text-red-500 hover:underline">Delete</button>}
                  </div>
                </div>
              ) : st && <span className={`text-[11px] px-2 py-1 rounded-full font-semibold whitespace-nowrap ${st.c}`}>{st.t}</span>}
            </div>
            {isTeacher ? (open === a.id && <SubmissionsPanel assignment={a} readOnly={readOnly} />) : <SubmitBox a={a} onDone={load} />}
          </div>
        );
      })}
    </div>
  );
};
export default ActivitiesTab;
