import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../../services/api';
import { useAuthStore } from '../../context/authStore';

interface Props {
  /** true when the user signed in with a temporary password and has no way to skip this */
  forced?: boolean;
  onSuccess: () => void;
  onCancel?: () => void;
}

const inputCls =
  'w-full px-4 py-2.5 rounded-xl bg-white border-2 border-plmun-green/10 focus:border-plmun-gold outline-none text-plmun-green placeholder-plmun-green/30 text-sm transition-colors';

const ChangePasswordForm: React.FC<Props> = ({ forced = false, onSuccess, onCancel }) => {
  const { updateUser } = useAuthStore();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.newPassword.length < 8) { toast.error('New password must be at least 8 characters'); return; }
    if (form.newPassword !== form.confirmPassword) { toast.error('New passwords do not match'); return; }
    if (form.newPassword === form.currentPassword) { toast.error('New password must be different from the current one'); return; }

    setSaving(true);
    try {
      await authAPI.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      updateUser({ mustChangePassword: false });
      toast.success('Password changed successfully');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onSuccess();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not change password');
    } finally {
      setSaving(false);
    }
  };

  const type = show ? 'text' : 'password';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block font-bold text-plmun-green text-sm mb-1.5">
          {forced ? 'Temporary Password' : 'Current Password'}
        </label>
        <input type={type} required autoComplete="current-password" value={form.currentPassword}
          onChange={e => setForm({ ...form, currentPassword: e.target.value })}
          placeholder={forced ? 'The password you just signed in with' : 'Current password'}
          className={inputCls} />
      </div>
      <div>
        <label className="block font-bold text-plmun-green text-sm mb-1.5">New Password</label>
        <input type={type} required minLength={8} autoComplete="new-password" value={form.newPassword}
          onChange={e => setForm({ ...form, newPassword: e.target.value })}
          placeholder="At least 8 characters" className={inputCls} />
      </div>
      <div>
        <label className="block font-bold text-plmun-green text-sm mb-1.5">Confirm New Password</label>
        <input type={type} required minLength={8} autoComplete="new-password" value={form.confirmPassword}
          onChange={e => setForm({ ...form, confirmPassword: e.target.value })}
          placeholder="Re-enter new password" className={inputCls} />
      </div>

      <label className="flex items-center gap-2 text-xs text-plmun-green/60 cursor-pointer select-none">
        <input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />
        Show passwords
      </label>

      <div className="flex gap-3 pt-1">
        {!forced && onCancel && (
          <button type="button" onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 text-sm font-medium hover:bg-gray-50">
            Cancel
          </button>
        )}
        <button type="submit" disabled={saving}
          className="flex-1 py-2.5 rounded-xl bg-plmun-green hover:bg-plmun-green-light text-white font-bold text-sm tracking-wide disabled:opacity-60 transition-colors">
          {saving ? 'Saving...' : 'Update Password'}
        </button>
      </div>
    </form>
  );
};

export default ChangePasswordForm;