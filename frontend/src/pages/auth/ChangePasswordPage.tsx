import React, { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/authStore';
import ChangePasswordForm from '../../components/auth/ChangePasswordForm';

const ChangePasswordPage: React.FC = () => {
  const { isAuthenticated, user, fetchMe, logout } = useAuthStore();
  const navigate = useNavigate();

  // Sync the latest must_change_password flag from the server (the stored copy may be stale)
  useEffect(() => { fetchMe(); }, []);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  const forced = !!user?.mustChangePassword;

  return (
    <div className="min-h-screen bg-plmun-green-pale flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8">
        <h1 className="font-black text-3xl text-plmun-green tracking-widest mb-2">
          {forced ? 'SET NEW PASSWORD' : 'CHANGE PASSWORD'}
        </h1>
        {forced ? (
          <p className="text-sm text-plmun-green/60 mb-6 leading-relaxed">
            You signed in with a <strong>temporary password</strong>. For your security, please choose a
            new password before continuing.
          </p>
        ) : (
          <p className="text-sm text-plmun-green/60 mb-6">Enter your current password and choose a new one.</p>
        )}

        <ChangePasswordForm
          forced={forced}
          onSuccess={() => navigate('/dashboard', { replace: true })}
          onCancel={() => navigate(-1)}
        />

        {forced && (
          <button type="button" onClick={() => { logout(); navigate('/login', { replace: true }); }}
            className="mt-5 w-full text-center text-sm text-plmun-green/50 hover:text-plmun-green underline underline-offset-2">
            Sign out
          </button>
        )}
      </div>
    </div>
  );
};

export default ChangePasswordPage;