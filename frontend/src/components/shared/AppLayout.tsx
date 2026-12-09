import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/authStore';
import toast from 'react-hot-toast';

const icons = {
  dashboard: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
    </svg>
  ),
  classroom: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
  ),
  quiz: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
    </svg>
  ),
  trophy: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
    </svg>
  ),
  badge: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  ),
  users: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  logout: (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  ),
  menu: (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  ),
};

const AppLayout: React.FC = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Read saved avatar from localStorage (same key as ProfilePage)
  const avatarKey = `istep_avatar_${(user as any)?.id ?? user?.username ?? 'default'}`;
  const savedAvatar = localStorage.getItem(avatarKey) || user?.avatarUrl || null;

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: icons.dashboard, roles: ['all'] },
    { to: '/classrooms', label: 'Classrooms', icon: icons.classroom, roles: ['teacher', 'student'] },
    { to: '/quizzes', label: 'Quizzes', icon: icons.quiz, roles: ['teacher', 'student'] },
    { to: '/admin/teachers', label: 'Teachers', icon: icons.users, roles: ['admin'] },
    { to: '/students', label: user?.role === 'admin' ? 'Students' : 'My Students', icon: icons.users, roles: ['teacher', 'admin'] },
    { to: '/grades', label: 'Grades', icon: icons.trophy, roles: ['student', 'teacher', 'admin'] },
    { to: '/admin/monitoring', label: 'Academic Monitoring', icon: icons.quiz, roles: ['admin'] },
    { to: '/my-progress', label: 'My Progress', icon: icons.badge, roles: ['student'] },
    { to: '/leaderboard', label: 'Leaderboard', icon: icons.trophy, roles: ['all'] },
    { to: '/badges', label: 'My Badges', icon: icons.badge, roles: ['student'] },
    { to: '/admin/users', label: 'Users', icon: icons.users, roles: ['admin'] },
  ].filter(item => item.roles.includes('all') || (user && item.roles.includes(user.role)));

  // Database role "admin" is shown as "Dean" everywhere in the UI
  const roleLabels: Record<string, string> = { admin: 'Dean', teacher: 'Teacher', student: 'Student', developer: 'Developer' };

  const roleColors: Record<string, string> = {
    admin: 'bg-red-500/20 text-red-300',
    teacher: 'bg-plmun-gold/20 text-plmun-gold',
    student: 'bg-emerald-500/20 text-emerald-300',
  };

  const Sidebar = ({ mobile = false }: { mobile?: boolean }) => (
    <div className={`flex flex-col h-full ${mobile ? '' : 'w-64'} bg-plmun-green`}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 py-5 border-b border-white/10">
        <img
          src={process.env.PUBLIC_URL + '/i-step.png'}
          alt="I-STEP Logo"
          className="w-9 h-9 object-contain"
        />
        <div>
          <span className="font-bold text-white text-lg tracking-wide">I-STEP</span>
          <p className="text-[10px] text-white/40 -mt-0.5 uppercase tracking-widest">Learning Platform</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                isActive
                  ? 'bg-plmun-gold/20 text-plmun-gold border border-plmun-gold/30'
                  : 'text-white/60 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <span className="transition-transform group-hover:scale-110">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* User card */}
      <div className="px-3 pb-4 border-t border-white/10 pt-4 space-y-1">
        <NavLink
          to="/profile"
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-full border border-plmun-gold/50 flex-shrink-0 overflow-hidden">
            {savedAvatar ? (
              <img src={savedAvatar} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-plmun-gold/30 flex items-center justify-center text-plmun-gold font-bold text-sm">
                {user?.firstName?.[0]}{user?.lastName?.[0]}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-white truncate">{user?.firstName} {user?.lastName}</p>
            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${roleColors[user?.role || 'student']}`}>
              {roleLabels[user?.role || 'student'] || user?.role}
            </span>
          </div>
        </NavLink>
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors w-full"
        >
          {icons.logout}
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-plmun-green-pale flex font-sans">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 fixed h-full z-20 shadow-xl">
        <Sidebar />
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 shadow-2xl flex flex-col animate-slide-in-right">
            <Sidebar mobile />
          </aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-10 bg-plmun-green/90 backdrop-blur-md border-b border-white/10 px-4 lg:px-8 py-4 flex items-center gap-4">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-white/10 text-white/60"
          >
            {icons.menu}
          </button>

          <div className="flex-1" />

          {/* XP Badge */}
          {user?.gamification && (
            <div className="hidden sm:flex items-center gap-2 bg-plmun-gold/15 border border-plmun-gold/30 text-plmun-gold px-3 py-1.5 rounded-full text-sm font-semibold">
              <span>⚡</span>
              <span>Lv.{user.gamification.currentLevel}</span>
              <span className="text-plmun-gold/40">•</span>
              <span>{user.gamification.totalXp.toLocaleString()} XP</span>
            </div>
          )}

          {/* Streak */}
          {user?.gamification?.currentStreak && user.gamification.currentStreak > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 bg-orange-500/15 border border-orange-500/20 text-orange-400 px-3 py-1.5 rounded-full text-sm font-semibold">
              <span>🔥</span>
              <span>{user.gamification.currentStreak}</span>
            </div>
          )}

          {/* Welcome */}
          <div className="hidden sm:flex items-center gap-2 bg-white/5 border border-white/10 text-white/70 px-3 py-1.5 rounded-full text-sm">
            <div className="w-5 h-5 rounded-full bg-plmun-gold/30 flex items-center justify-center text-plmun-gold text-xs font-bold">
              {user?.firstName?.[0]}
            </div>
            Welcome back!
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 lg:px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
