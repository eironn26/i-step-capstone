import React, { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { commentAPI } from '../../services/api';
import { linkify } from '../../utils/linkify';
import Avatar from './Avatar';

interface Props {
  classroomId: string;
  postId: string;
  initialCount: number;
  onCountChange?: (n: number) => void;
}

const MAX = 2000;
const errMsg = (e: any, fallback: string) => e?.response?.data?.message || fallback;

const CommentSection: React.FC<Props> = ({ classroomId, postId, initialCount, onCountChange }) => {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [count, setCount] = useState(initialCount);

  const updateCount = (n: number) => { setCount(n); onCountChange?.(n); };

  const load = useCallback(async () => {
    setLoading(true); setLoadError('');
    try {
      const res = await commentAPI.list(classroomId, postId);
      setComments(res.data.data);
      updateCount(res.data.count);
    } catch (e: any) {
      setLoadError(errMsg(e, 'Could not load comments'));
    } finally { setLoading(false); }

  }, [classroomId, postId]);

  useEffect(() => { if (open && comments === null) load(); }, [open, comments, load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = text.trim();
    if (!content) { setFormError('Write something first.'); return; }
    if (content.length > MAX) { setFormError(`Comments can be at most ${MAX} characters.`); return; }
    setSending(true); setFormError('');
    try {
      const res = await commentAPI.create(classroomId, postId, content);
      setComments((c) => [...(c || []), res.data.data]);   // shown immediately
      updateCount(res.data.commentCount);
      setText('');
      toast.success('Comment posted');
    } catch (err: any) {
      const m = errMsg(err, 'Failed to post comment. Please try again.');
      setFormError(m); toast.error(m);
    } finally { setSending(false); }
  };

  const saveEdit = async (id: string) => {
    const content = editText.trim();
    if (!content) { toast.error('Comment cannot be empty'); return; }
    setBusyId(id);
    try {
      const res = await commentAPI.update(classroomId, postId, id, content);
      setComments((c) => (c || []).map((x) => (x.id === id ? res.data.data : x)));
      setEditingId(null);
      toast.success('Comment updated');
    } catch (err: any) { toast.error(errMsg(err, 'Failed to update comment')); }
    finally { setBusyId(null); }
  };

  const remove = async (c: any) => {
    const own = c.canEdit;
    if (!window.confirm(own ? 'Delete your comment?' : `Remove ${c.author.firstName}'s comment from this post?`)) return;
    setBusyId(c.id);
    try {
      const res = await commentAPI.remove(classroomId, postId, c.id);
      setComments((list) => (list || []).filter((x) => x.id !== c.id));
      updateCount(res.data.commentCount);
      toast.success('Comment deleted');
    } catch (err: any) { toast.error(errMsg(err, 'Failed to delete comment')); }
    finally { setBusyId(null); }
  };

  return (
    <div className="mt-3">
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="text-xs font-medium text-plmun-green/60 hover:text-plmun-green transition-colors flex items-center gap-1">
        💬 {count} {count === 1 ? 'comment' : 'comments'} <span className="text-[10px]">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="mt-3 pt-3 border-t border-plmun-green/10 space-y-3">
          {loading && <div className="animate-pulse space-y-2"><div className="h-10 bg-gray-50 rounded-xl" /><div className="h-10 bg-gray-50 rounded-xl" /></div>}
          {loadError && (
            <div className="text-xs bg-red-50 text-red-700 rounded-xl p-3 flex items-center justify-between">
              <span>{loadError}</span>
              <button onClick={load} className="font-semibold underline">Retry</button>
            </div>
          )}
          {!loading && !loadError && comments && comments.length === 0 && (
            <p className="text-xs text-plmun-green/40">No comments yet. Be the first to comment!</p>
          )}

          {comments?.map((c) => (
            <div key={c.id} className="flex gap-2.5">
              <Avatar first={c.author.firstName} last={c.author.lastName} url={c.author.avatarUrl} size={30}
                color={c.author.role === 'teacher' ? '#c9a84c' : '#1a4a2e'} />
              <div className="flex-1 min-w-0">
                <div className="bg-plmun-green-pale rounded-xl px-3 py-2">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-sm font-semibold text-plmun-green">{c.author.firstName} {c.author.lastName}</span>
                    <span className="text-[11px] text-plmun-green/40">@{c.author.username}</span>
                    {c.author.role !== 'student' && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-plmun-gold/20 text-plmun-gold-dark capitalize">{c.author.role}</span>
                    )}
                  </div>
                  {editingId === c.id ? (
                    <div className="mt-1.5 space-y-2">
                      <textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={2} maxLength={MAX}
                        className="w-full text-sm rounded-lg border border-plmun-green/20 px-2.5 py-1.5 outline-none focus:border-plmun-gold" />
                      <div className="flex gap-2">
                        <button disabled={busyId === c.id} onClick={() => saveEdit(c.id)}
                          className="text-xs bg-plmun-green text-white px-3 py-1 rounded-lg disabled:opacity-50">{busyId === c.id ? 'Saving…' : 'Save'}</button>
                        <button onClick={() => setEditingId(null)} className="text-xs text-plmun-green/60 px-2">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-plmun-green/80 mt-0.5 whitespace-pre-wrap break-words">{linkify(c.content)}</p>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 px-1 text-[11px] text-plmun-green/40">
                  <span>{format(new Date(c.createdAt), 'MMM d, h:mm a')}{c.isEdited && ' · edited'}</span>
                  {c.canEdit && editingId !== c.id && (
                    <button onClick={() => { setEditingId(c.id); setEditText(c.content); }} className="hover:text-plmun-green">Edit</button>
                  )}
                  {c.canDelete && (
                    <button disabled={busyId === c.id} onClick={() => remove(c)} className="hover:text-red-600">
                      {c.canEdit ? 'Delete' : 'Remove'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          <form onSubmit={submit} className="flex gap-2 items-start">
            <div className="flex-1">
              <textarea value={text} onChange={(e) => { setText(e.target.value); setFormError(''); }} rows={1} maxLength={MAX + 50}
                placeholder="Write a comment…" aria-label="Write a comment"
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e as any); }}
                className="w-full text-sm rounded-xl border border-plmun-green/15 bg-white px-3 py-2 outline-none focus:border-plmun-gold resize-none" />
              {formError && <p className="text-xs text-red-600 mt-1">{formError}</p>}
            </div>
            <button type="submit" disabled={sending || !text.trim()}
              className="bg-plmun-green hover:bg-plmun-green-light text-white text-sm font-semibold px-4 py-2 rounded-xl disabled:opacity-50 transition-colors whitespace-nowrap">
              {sending ? 'Posting…' : 'Post'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default CommentSection;
