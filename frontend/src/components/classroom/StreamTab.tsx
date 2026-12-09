import React, { useState } from 'react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { classroomAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';
import { Linkified } from '../../utils/linkify';
import { errMsg } from '../../utils/http';
import Avatar from '../shared/Avatar';
import CommentSection from '../shared/CommentSection';

const StreamTab: React.FC<{ classroom: any; announcements: any[]; setAnnouncements: (a: any[]) => void; isTeacher: boolean; readOnly?: boolean }> = ({ classroom, announcements, setAnnouncements, isTeacher, readOnly = false }) => {
  const { user } = useAuthStore();
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [postType, setPostType] = useState<'announcement' | 'discussion'>('announcement');
  const [posting, setPosting] = useState(false);

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setPosting(true);
    try {
      const res = await classroomAPI.createAnnouncement(classroom.id, { content, title: title.trim() || undefined, postType });
      setAnnouncements([res.data.data, ...announcements]);
      setContent(''); setTitle('');
      toast.success('Posted!');
    } catch (err: any) {
      toast.error(errMsg(err, 'Failed to post'));
    } finally { setPosting(false); }
  };

  const setCount = (id: string, n: number) =>
    setAnnouncements(announcements.map((a) => (a.id === id ? { ...a, comment_count: n } : a)));

  return (
    <div className="space-y-4">
      {!readOnly && (isTeacher || classroom.allow_student_posts) && (
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <form onSubmit={handlePost}>
            <div className="flex gap-3">
              <Avatar first={user?.firstName} last={user?.lastName} url={user?.avatarUrl} />
              <div className="flex-1 space-y-2">
                {isTeacher && (
                  <div className="flex gap-2">
                    <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" maxLength={200}
                      className="flex-1 text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none focus:border-plmun-gold" />
                    <select value={postType} onChange={(e) => setPostType(e.target.value as any)}
                      className="text-sm rounded-xl px-3 py-2 border border-plmun-green/15 outline-none bg-white">
                      <option value="announcement">📢 Announcement</option>
                      <option value="discussion">💬 Discussion</option>
                    </select>
                  </div>
                )}
                <textarea value={content} onChange={(e) => setContent(e.target.value)} maxLength={5000}
                  placeholder={isTeacher ? 'Post an announcement or start a discussion… (links are clickable)' : 'Share something with the class…'}
                  rows={3}
                  className="w-full text-sm text-plmun-green bg-plmun-green-pale/60 rounded-xl px-4 py-3 border border-plmun-green/10 focus:border-plmun-gold outline-none resize-none" />
                <div className="flex justify-end">
                  <button type="submit" disabled={!content.trim() || posting}
                    className="bg-plmun-green hover:bg-plmun-green-light text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 transition-colors">
                    {posting ? 'Posting…' : 'Post'}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>
      )}

      {announcements.length ? announcements.map((a) => (
        <div key={a.id} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
          <div className="flex items-start gap-3">
            <Avatar first={a.first_name} last={a.last_name} url={a.avatar_url} color={a.author_role === 'teacher' ? '#c9a84c' : classroom.color_theme} />
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-semibold text-sm text-plmun-green">{a.first_name} {a.last_name}</span>
                {a.author_role !== 'student' && <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-plmun-gold/20 text-plmun-gold-dark capitalize">{a.author_role}</span>}
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${a.post_type === 'discussion' ? 'bg-blue-50 text-blue-700' : 'bg-plmun-green/10 text-plmun-green/70'}`}>
                  {a.post_type === 'discussion' ? 'Discussion' : 'Announcement'}
                </span>
                <span className="text-xs text-plmun-green/40">{format(new Date(a.created_at), 'MMM d, h:mm a')}</span>
              </div>
              {a.title && <p className="font-semibold text-plmun-green mt-1">{a.title}</p>}
              <Linkified text={a.content} className="text-sm text-plmun-green/70 mt-1" />
              <fieldset disabled={readOnly} className="min-w-0 border-0 p-0 m-0">
                <CommentSection classroomId={classroom.id} postId={a.id} initialCount={Number(a.comment_count) || 0}
                  onCountChange={(n) => setCount(a.id, n)} />
              </fieldset>
            </div>
          </div>
        </div>
      )) : (
        <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-plmun-green/10">
          <p className="text-4xl mb-2">📢</p>
          <p className="text-plmun-green/50 text-sm">No posts yet.</p>
        </div>
      )}
    </div>
  );
};
export default StreamTab;
