import React, { useState, useRef, useCallback } from 'react';
import { useAuthStore } from '../context/authStore';
import { authAPI } from '../services/api';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import ChangePasswordForm from '../components/auth/ChangePasswordForm';

// ─── Crop Modal Component ────────────────────────────────────────────────────

interface CropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (file: File, previewUrl: string) => void;
}

const CropModal: React.FC<CropModalProps> = ({ isOpen, onClose, onSave }) => {
  const [preview, setPreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (file: File) => {
    if (file.size > 5 * 1024 * 1024) { toast.error('Image must be under 5MB'); return; }
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }, []);

  const handleClose = () => {
    setPreview(null);
    setSelectedFile(null);
    onClose();
  };

  const handleSave = () => {
    if (selectedFile && preview) {
      onSave(selectedFile, preview);
      handleClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-bold text-gray-900 dark:text-white">Change Profile Photo</h3>
          <button onClick={handleClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {!preview ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragging
                ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
                : 'border-gray-200 dark:border-gray-700 hover:border-primary-400 hover:bg-gray-50 dark:hover:bg-gray-800'
            }`}
          >
            <div className="w-12 h-12 bg-primary-50 dark:bg-primary-900/30 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Click or drag & drop</p>
            <p className="text-xs text-gray-400 mt-1">JPG, PNG, GIF — max 5MB</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden" style={{ paddingBottom: '100%' }}>
              <img src={preview} alt="Preview" className="absolute inset-0 w-full h-full object-cover" />
            </div>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 border-2 border-primary-200">
                <img src={preview} alt="Avatar preview" className="w-full h-full object-cover" />
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">Preview of your new avatar</p>
            </div>
          </div>
        )}

        <div className="flex gap-3 mt-5">
          <button onClick={handleClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
            Cancel
          </button>
          {preview && (
            <button onClick={handleSave}
              className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors">
              Save Photo
            </button>
          )}
          {!preview && (
            <button onClick={() => fileRef.current?.click()}
              className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors">
              Choose File
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── XP Progress Bar ─────────────────────────────────────────────────────────

const XP_PER_LEVEL = 100;

const XpProgressBar: React.FC<{ currentXp: number; currentLevel: number }> = ({ currentXp, currentLevel }) => {
  const xpIntoLevel = currentXp % XP_PER_LEVEL;
  const pct = Math.min((xpIntoLevel / XP_PER_LEVEL) * 100, 100);
  const xpNeeded = XP_PER_LEVEL - xpIntoLevel;

  return (
    <div className="mt-2">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-gray-500 dark:text-gray-400">Progress to Level {currentLevel + 1}</span>
        <span className="text-xs font-semibold text-primary-600 dark:text-primary-400">{xpIntoLevel} / {XP_PER_LEVEL} XP</span>
      </div>
      <div className="h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary-500 to-primary-400 rounded-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-gray-400 mt-1">
        {xpNeeded} XP needed to reach Level {currentLevel + 1}
      </p>
    </div>
  );
};

// ─── Streak Tracker ───────────────────────────────────────────────────────────

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const StreakTracker: React.FC<{ currentStreak: number; longestStreak: number }> = ({ currentStreak, longestStreak }) => {
  const today = new Date().getDay();
  const todayIdx = today === 0 ? 6 : today - 1;
  const activeDays = Array.from({ length: 7 }, (_, i) => {
    const daysAgo = todayIdx - i;
    return daysAgo >= 0 && daysAgo < currentStreak;
  }).reverse();

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
      <h3 className="font-display text-base font-bold text-gray-900 dark:text-white mb-4">Daily Streak</h3>
      <div className="flex items-center gap-4 mb-4">
        <div className="w-12 h-12 bg-orange-50 dark:bg-orange-900/20 rounded-xl flex items-center justify-center text-2xl flex-shrink-0">
          🔥
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white leading-none">{currentStreak}d</p>
          <p className="text-xs text-gray-500 mt-0.5">current streak</p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-lg font-bold text-gray-700 dark:text-gray-300 leading-none">{longestStreak}d</p>
          <p className="text-xs text-gray-500 mt-0.5">best streak</p>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {DAYS.map((day, i) => (
          <div key={day} className="text-center">
            <div className={`h-7 rounded-lg flex items-center justify-center mb-1 transition-colors ${
              activeDays[i]
                ? 'bg-primary-500 dark:bg-primary-600'
                : 'bg-gray-100 dark:bg-gray-800'
            }`}>
              {activeDays[i] && (
                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              )}
            </div>
            <p className="text-xs text-gray-400">{day[0]}</p>
          </div>
        ))}
      </div>
      {currentStreak === 0 && (
        <p className="text-xs text-center text-gray-400 mt-3">Complete a quiz today to start your streak! 🎯</p>
      )}
    </div>
  );
};

// ─── Badges Preview ───────────────────────────────────────────────────────────

interface Badge {
  id: string;
  name: string;
  icon: string;
  earned: boolean;
  description: string;
}

const DEFAULT_BADGES: Badge[] = [
  { id: 'first_login', name: 'First Login', icon: '🌟', earned: true, description: 'Joined I-STEP' },
  { id: 'quiz_master', name: 'Quiz Master', icon: '🧠', earned: false, description: 'Score 100% on a quiz' },
  { id: 'streak_7', name: '7-Day Streak', icon: '🔥', earned: false, description: 'Log in 7 days in a row' },
  { id: 'top_rank', name: 'Top Rank', icon: '👑', earned: false, description: 'Reach #1 on leaderboard' },
  { id: 'team_player', name: 'Team Player', icon: '🤝', earned: false, description: 'Join 3 classrooms' },
  { id: 'scholar', name: 'Scholar', icon: '📚', earned: false, description: 'Reach Level 5' },
];

const BadgesPreview: React.FC<{ earnedBadges?: string[] }> = ({ earnedBadges = ['first_login'] }) => {
  const badges = DEFAULT_BADGES.map(b => ({ ...b, earned: earnedBadges.includes(b.id) }));
  const earnedCount = badges.filter(b => b.earned).length;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-display text-base font-bold text-gray-900 dark:text-white">Badges</h3>
        <span className="text-xs font-semibold text-primary-600 bg-primary-50 dark:bg-primary-900/20 px-2 py-0.5 rounded-full">
          {earnedCount}/{badges.length} earned
        </span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {badges.map(badge => (
          <div key={badge.id}
            title={badge.description}
            className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all ${
              badge.earned
                ? 'border-amber-200 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-800'
                : 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800 opacity-50'
            }`}
          >
            <span className="text-2xl">{badge.icon}</span>
            <span className="text-xs font-medium text-center text-gray-700 dark:text-gray-300 leading-tight">{badge.name}</span>
            {badge.earned && (
              <span className="absolute top-1.5 right-1.5 w-3 h-3 bg-green-500 rounded-full border border-white dark:border-gray-900" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ─── Recent Activity ──────────────────────────────────────────────────────────

interface Activity {
  id: string;
  type: 'quiz' | 'badge' | 'classroom' | 'joined';
  title: string;
  subtitle: string;
  xp?: number;
  time: string;
}

const ACTIVITY_ICONS: Record<string, { icon: React.ReactNode; bg: string }> = {
  quiz:      { icon: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>, bg: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400' },
  badge:     { icon: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>, bg: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400' },
  classroom: { icon: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>, bg: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400' },
  joined:    { icon: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>, bg: 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400' },
};

const RecentActivity: React.FC<{ activities?: Activity[] }> = ({ activities }) => {
  const defaultActivities: Activity[] = [
    { id: '1', type: 'joined', title: 'Joined I-STEP', subtitle: 'Welcome to the platform!', time: format(new Date(), 'MMM d, yyyy') },
  ];
  const list = activities?.length ? activities : defaultActivities;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
      <h3 className="font-display text-base font-bold text-gray-900 dark:text-white mb-4">Recent Activity</h3>
      <div className="space-y-0 divide-y divide-gray-50 dark:divide-gray-800">
        {list.map(activity => {
          const meta = ACTIVITY_ICONS[activity.type] || ACTIVITY_ICONS.joined;
          return (
            <div key={activity.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${meta.bg}`}>
                {meta.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white">{activity.title}</p>
                <p className="text-xs text-gray-400 mt-0.5">{activity.subtitle} · {activity.time}</p>
              </div>
              {activity.xp !== undefined && (
                <span className="text-xs font-semibold text-green-600 bg-green-50 dark:bg-green-900/20 dark:text-green-400 px-2 py-0.5 rounded-full flex-shrink-0">
                  +{activity.xp} XP
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── Main ProfilePage ─────────────────────────────────────────────────────────

const ProfilePage: React.FC = () => {
  const { user, updateUser } = useAuthStore();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);

  // ── localStorage key per user so avatars don't mix between accounts ──
  const avatarKey = `istep_avatar_${user?.id ?? user?.username ?? 'default'}`;

  // ── Init avatar from localStorage first, then backend, then null ──
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    () => localStorage.getItem(avatarKey) || user?.avatarUrl || null
  );

  const [form, setForm] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    username: user?.username || '',
    bio: user?.bio || '',
  });

  const handleAvatarSave = async (file: File, previewUrl: string) => {
    // Persist to localStorage immediately — survives refresh
    localStorage.setItem(avatarKey, previewUrl);
    setAvatarPreview(previewUrl);
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await authAPI.updateProfile(formData as any);
      updateUser({ avatarUrl: res.data.data?.avatarUrl });
      toast.success('Avatar updated! 🎉');
    } catch {
      // Rollback on failure
      localStorage.removeItem(avatarKey);
      setAvatarPreview(user?.avatarUrl || null);
      toast.error('Failed to upload avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateProfile(form);
      updateUser({ firstName: form.firstName, lastName: form.lastName, username: form.username, bio: form.bio });
      toast.success('Profile updated!');
      setEditing(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const roleBadge: Record<string, string> = {
    admin: 'bg-red-100 text-red-700',
    teacher: 'bg-blue-100 text-blue-700',
    student: 'bg-green-100 text-green-700',
  };

  const gamification = user?.gamification;

  return (
    <>
      <CropModal
        isOpen={cropModalOpen}
        onClose={() => setCropModalOpen(false)}
        onSave={handleAvatarSave}
      />

      <div className="max-w-2xl space-y-4 animate-fade-in">
        <h1 className="font-display text-2xl font-bold text-gray-900 dark:text-white">My Profile</h1>

        {/* ── Main Profile Card ── */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
          <div className="flex items-start justify-between mb-5">
            <div className="flex items-center gap-4">

              {/* Avatar */}
              <div className="relative group cursor-pointer" onClick={() => setCropModalOpen(true)}>
                {avatarPreview ? (
                  <img src={avatarPreview} alt="Avatar" className="w-20 h-20 rounded-2xl object-cover shadow-glow-primary" />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-700 flex items-center justify-center text-white font-bold text-2xl shadow-glow-primary">
                    {user?.firstName?.[0]}{user?.lastName?.[0]}
                  </div>
                )}
                <div className="absolute inset-0 rounded-2xl bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  {uploadingAvatar ? (
                    <svg className="animate-spin w-6 h-6 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                    </svg>
                  ) : (
                    <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </div>
              </div>

              <div>
                <h2 className="font-display text-xl font-bold text-gray-900 dark:text-white">
                  {user?.firstName} {user?.lastName}
                </h2>
                <p className="text-gray-500 text-sm">@{user?.username}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${roleBadge[user?.role || 'student']}`}>
                    {user?.role}
                  </span>
                  {user?.isEmailVerified && (
                    <span className="text-xs text-green-600 dark:text-green-400 font-medium">✓ Verified</span>
                  )}
                </div>
                <p className="text-xs text-gray-400 mt-1">Click photo to change avatar</p>
              </div>
            </div>

            <button onClick={() => setEditing(!editing)}
              className="text-sm font-semibold text-primary-600 hover:text-primary-700 bg-primary-50 dark:bg-primary-900/20 px-3 py-1.5 rounded-xl transition-colors">
              {editing ? 'Cancel' : 'Edit'}
            </button>
          </div>

          {/* Stats Grid */}
          {gamification && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
              {[
                { label: 'Level', value: gamification.currentLevel, icon: '⚡' },
                { label: 'Total XP', value: gamification.totalXp.toLocaleString(), icon: '✨' },
                { label: 'Streak', value: `${gamification.currentStreak}d`, icon: '🔥' },
                { label: 'Best Streak', value: `${gamification.longestStreak}d`, icon: '🏆' },
              ].map(stat => (
                <div key={stat.label} className="bg-gray-50 dark:bg-gray-800 rounded-xl p-3 text-center">
                  <div className="text-xl mb-1">{stat.icon}</div>
                  <p className="font-bold text-gray-900 dark:text-white">{stat.value}</p>
                  <p className="text-xs text-gray-500">{stat.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* XP Progress Bar */}
          {gamification && (
            <XpProgressBar
              currentXp={gamification.totalXp}
              currentLevel={gamification.currentLevel}
            />
          )}

          {/* Edit Form / Info */}
          {editing ? (
            <form onSubmit={handleSave} className="space-y-4 border-t border-gray-100 dark:border-gray-800 pt-5 mt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">First Name</label>
                  <input type="text" value={form.firstName} onChange={e => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Last Name</label>
                  <input type="text" value={form.lastName} onChange={e => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Username</label>
                <input type="text" value={form.username} onChange={e => setForm({ ...form, username: e.target.value.toLowerCase() })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Bio</label>
                <textarea rows={3} value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm resize-none"
                  placeholder="Tell us about yourself..." />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setEditing(false)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 text-sm font-medium hover:bg-gray-50 dark:hover:bg-gray-800">
                  Cancel
                </button>
                <button type="submit" disabled={saving}
                  className="flex-1 py-2.5 rounded-xl bg-primary-600 text-white font-semibold text-sm disabled:opacity-60 hover:bg-primary-700 transition-colors">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : (
            <div className="border-t border-gray-100 dark:border-gray-800 pt-4 mt-4 space-y-3">
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Email</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">{user?.email}</p>
              </div>
              {user?.bio && (
                <div>
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Bio</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300">{user.bio}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Member Since</p>
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  {user && (user as any).createdAt ? format(new Date((user as any).createdAt), 'MMMM d, yyyy') : 'N/A'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── Security ── */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-bold text-gray-900 dark:text-white">Security</h3>
              <p className="text-xs text-gray-400 mt-0.5">Change the password you use to sign in</p>
            </div>
            {!showPwForm && (
              <button onClick={() => setShowPwForm(true)}
                className="text-sm font-semibold text-primary-600 hover:text-primary-700 bg-primary-50 dark:bg-primary-900/20 px-3 py-1.5 rounded-xl transition-colors">
                Change password
              </button>
            )}
          </div>
          {showPwForm && (
            <div className="border-t border-gray-100 dark:border-gray-800 pt-5 mt-4">
              <ChangePasswordForm onSuccess={() => setShowPwForm(false)} onCancel={() => setShowPwForm(false)} />
            </div>
          )}
        </div>

        {/* ── Role-based bottom sections ── */}
        {user?.role === 'teacher' || user?.role === 'admin' ? (
          <>
            {/* Teacher Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { icon: '🏫', label: 'Classrooms', value: (user as any)?.stats?.totalClassrooms ?? 0, color: 'bg-blue-50 dark:bg-blue-900/10' },
                { icon: '👥', label: 'Total Students', value: (user as any)?.stats?.totalStudents ?? 0, color: 'bg-emerald-50 dark:bg-emerald-900/10' },
                { icon: '📝', label: 'Quizzes Made', value: (user as any)?.stats?.totalQuizzes ?? 0, color: 'bg-violet-50 dark:bg-violet-900/10' },
                { icon: '✅', label: 'Sessions Run', value: (user as any)?.stats?.totalSessions ?? 0, color: 'bg-amber-50 dark:bg-amber-900/10' },
              ].map(stat => (
                <div key={stat.label} className={`${stat.color} rounded-2xl p-4 flex flex-col items-center text-center shadow-card`}>
                  <span className="text-2xl mb-2">{stat.icon}</span>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Quick Actions */}
            <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card p-6">
              <h3 className="font-display text-base font-bold text-gray-900 dark:text-white mb-4">Quick Actions</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <a href="/classrooms" className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group">
                  <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                    <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">My Classrooms</p>
                    <p className="text-xs text-gray-400">Manage your classes</p>
                  </div>
                </a>
                <a href="/quizzes/builder" className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group">
                  <div className="w-10 h-10 bg-violet-50 dark:bg-violet-900/20 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                    <svg className="w-5 h-5 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Create Quiz</p>
                    <p className="text-xs text-gray-400">Build a new quiz</p>
                  </div>
                </a>
                <a href="/leaderboard" className="flex items-center gap-3 p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors group">
                  <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/20 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                    <svg className="w-5 h-5 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">Leaderboard</p>
                    <p className="text-xs text-gray-400">View student rankings</p>
                  </div>
                </a>
              </div>
            </div>

            {/* Recent Activity */}
            <RecentActivity activities={(user as any)?.recentActivity} />
          </>
        ) : (
          <>
            {/* Student: Streak + Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StreakTracker
                currentStreak={gamification?.currentStreak ?? 0}
                longestStreak={gamification?.longestStreak ?? 0}
              />
              <BadgesPreview earnedBadges={(user as any)?.earnedBadges ?? ['first_login']} />
            </div>

            {/* Student: Recent Activity */}
            <RecentActivity activities={(user as any)?.recentActivity} />
          </>
        )}
      </div>
    </>
  );
};

export default ProfilePage;
