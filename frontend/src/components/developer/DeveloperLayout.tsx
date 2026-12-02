import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../context/authStore';

const DeveloperLayout: React.FC = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  const links = [
    { to: '/developer/users', label: 'User Management' },
    { to: '/developer/audit', label: 'Audit Logs' },
  ];

  return (
    <div className="min-h-screen bg-plmun-green-pale flex font-sans">
      <aside className="hidden lg:flex flex-col w-64 fixed h-full z-20 shadow-xl bg-plmun-green">
        <div className="px-6 py-5 border-b border-white/10">
          <span className="font-bold text-white text-lg tracking-wide">I-STEP</span>
          <p className="text-[10px] text-purple-300 -mt-0.5 uppercase tracking-widest">Developer Console</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {links.map(l => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-purple-500/20 text-purple-200 border border-purple-400/30'
                    : 'text-white/60 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="px-3 pb-4 border-t border-white/10 pt-4 space-y-2">
          <div className="px-3">
            <p className="text-sm font-semibold text-white truncate">{user?.firstName} {user?.lastName}</p>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300">developer</span>
          </div>
          <button
            onClick={handleLogout}
            className="px-3 py-2 rounded-xl text-sm text-white/40 hover:text-red-400 hover:bg-red-500/10 transition-colors w-full text-left"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-10 bg-plmun-green px-4 py-3 flex items-center justify-between">
          <span className="font-bold text-white">Developer Console</span>
          <div className="flex gap-3 text-sm">
            {links.map(l => (
              <NavLink key={l.to} to={l.to} className="text-white/70">{l.label}</NavLink>
            ))}
            <button onClick={handleLogout} className="text-red-300">Sign out</button>
          </div>
        </header>

        <main className="flex-1 px-4 lg:px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DeveloperLayout;