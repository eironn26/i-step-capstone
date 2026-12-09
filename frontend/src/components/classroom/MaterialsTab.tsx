import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { classroomAPI, activityAPI, studentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import { Linkified } from '../../utils/linkify';

const TYPES = [
  { v: 'lesson', l: '📘 Lesson' }, { v: 'video', l: '🎬 Video' }, { v: 'reading', l: '📖 Reading' },
  { v: 'activity', l: '🧩 Activity' }, { v: 'material', l: '📁 Other material' },
];
const icon = (t: string) => (TYPES.find((x) => x.v === t)?.l || '📁').split(' ')[0];

const MaterialsTab: React.FC<{ classroomId: string; isTeacher: boolean; readOnly?: boolean }> = ({ classroomId, isTeacher, readOnly = false }) => {
  const [items, setItems] = useState<any[]>([]);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', resourceType: 'lesson', topic: '', url: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [show, setShow] = useState(false);

  const load = async () => {
    try {
      const res = await classroomAPI.getMaterials(classroomId);
      setItems(res.data.data);
      if (!isTeacher) {
        const p = await api.get(`/classrooms/${classroomId}/materials/progress`);
        setDone(new Set(p.data.data));
      }
    } catch (e) { toast.error(errMsg(e, 'Failed to load materials')); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [classroomId]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await activityAPI.createMaterial(classroomId, form);
      toast.success('Material added');
      setForm({ title: '', resourceType: 'lesson', topic: '', url: '', description: '' });
      setShow(false);
      await load();
    } catch (err) { toast.error(errMsg(err, 'Failed to add material')); }
    finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this material?')) return;
    try { await activityAPI.deleteMaterial(classroomId, id); setItems((x) => x.filter((m) => m.id !== id)); toast.success('Deleted'); }
    catch (err) { toast.error(errMsg(err, 'Failed to delete')); }
  };

  const toggle = async (id: string) => {
    const next = !done.has(id);
    try {
      await studentAPI.completeMaterial(id, next);
      setDone((d) => { const n = new Set(d); if (next) n.add(id); else n.delete(id); return n; });
    } catch (err) { toast.error(errMsg(err, 'Could not update progress')); }
  };

  const input = 'w-full text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none focus:border-plmun-gold';

  return (
    <div className="space-y-4">
      {isTeacher && !readOnly && (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          {!show ? (
            <button onClick={() => setShow(true)} className="bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-plmun-green-light">+ Add Material</button>
          ) : (
            <form onSubmit={add} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required className={input} placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <select className={input} value={form.resourceType} onChange={(e) => setForm({ ...form, resourceType: e.target.value })}>
                {TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
              </select>
              <input className={input} placeholder="Topic (e.g. Database Management) — used for recommendations" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
              <input className={input} type="url" placeholder="Link (https://…)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
              <textarea className={`${input} sm:col-span-2`} rows={2} placeholder="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <div className="sm:col-span-2 flex gap-2 justify-end">
                <button type="button" onClick={() => setShow(false)} className="px-4 py-2 text-sm text-plmun-green/60">Cancel</button>
                <button disabled={saving} className="bg-plmun-green text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
              </div>
            </form>
          )}
        </div>
      )}

      {loading ? <div className="animate-pulse h-24 bg-white rounded-2xl" /> : items.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 text-center py-14">
          <p className="text-4xl mb-2">📁</p><p className="text-plmun-green/50 text-sm">No materials yet.</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {items.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-plmun-green/10 flex items-center justify-center text-lg">{icon(m.resource_type)}</div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-sm text-plmun-green">{m.title}</p>
                <p className="text-xs text-plmun-green/40">{m.resource_type}{m.topic && ` · ${m.topic}`} · {m.first_name} {m.last_name}</p>
                {m.description && <Linkified text={m.description} className="text-sm text-plmun-green/60 mt-1" />}
                {m.file_url && (
                  <a href={m.file_url} target="_blank" rel="noopener noreferrer" className="inline-block mt-1 text-sm text-blue-600 underline break-all">Open resource ↗</a>
                )}
              </div>
              {isTeacher ? (
                readOnly ? null : <button onClick={() => remove(m.id)} className="text-xs text-red-500 hover:underline">Delete</button>
              ) : (
                <label className="flex items-center gap-1.5 text-xs text-plmun-green/60 cursor-pointer select-none">
                  <input type="checkbox" checked={done.has(m.id)} onChange={() => toggle(m.id)} /> Done
                </label>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default MaterialsTab;
