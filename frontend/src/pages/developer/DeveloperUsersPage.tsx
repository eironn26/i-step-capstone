import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { developerAPI } from '../../services/api';

type Confirm =
  | { kind: 'reset' | 'delete' | 'purge'; user: any }
  | null;

const roleBadge: Record<string, string> = {
  developer: 'bg-purple-100 text-purple-700',
  admin: 'bg-red-100 text-red-700',
  teacher: 'bg-blue-100 text-blue-700',
  student: 'bg-green-100 text-green-700',
};

const DeveloperUsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string } | null>(null);
  const limit = 20;

  const load = () => {
    setLoading(true);
    developerAPI
      .getUsers({ page, limit, search: search || undefined, role: roleFilter || undefined })
      .then(res => { setUsers(res.data.data); setTotal(res.data.total); })
      .catch(() => toast.error('Failed to load users'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, roleFilter]);
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load(); }, 400);
    return () => clearTimeout(t);
  }, [search]);

  const run = async () => {
    if (!confirm) return;
    const { kind, user } = confirm;
    try {
      if (kind === 'reset') {
        const res = await developerAPI.resetPassword(user.id);
        setTempPassword({ email: user.email, password: res.data.data.tempPassword });
      } else {
        await developerAPI.deleteUser(user.id, kind === 'purge');
        toast.success(kind === 'purge' ? 'User permanently deleted' : 'User deactivated');
        load();
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Action failed');
    } finally {
      setConfirm(null);
    }
  };

  const toggleStatus = async (u: any) => {
    try {
      await developerAPI.setStatus(u.id, !u.is_active);
      setUsers(users.map(x => (x.id === u.id ? { ...x, is_active: !u.is_active } : x)));
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to update status');
    }
  };

  const changeRole = async (u: any, role: string) => {
    try {
      await developerAPI.setRole(u.id, role);
      setUsers(users.map(x => (x.id === u.id ? { ...x, role } : x)));
      toast.success('Role updated');
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to update role');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-gray-900 dark:text-white">Developer Console</h1>
        <p className="text-gray-500 text-sm mt-0.5">{total.toLocaleString()} total accounts</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, email, or username..."
          className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white outline-none text-sm"
        />
        <select
          value={roleFilter}
          onChange={e => { setRoleFilter(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white text-sm bg-white"
        >
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="teacher">Teachers</option>
          <option value="admin">Admins</option>
          <option value="developer">Developers</option>
        </select>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                {['User', 'Email', 'Role', 'Status', 'Joined', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
              ) : users.map(u => {
                const locked = u.role === 'developer';
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900 dark:text-white">{u.first_name} {u.last_name}</p>
                      <p className="text-xs text-gray-400">@{u.username}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-500">{u.email}</td>
                    <td className="px-4 py-3">
                      {locked ? (
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${roleBadge.developer}`}>developer</span>
                      ) : (
                        <select
                          value={u.role}
                          onChange={e => changeRole(u, e.target.value)}
                          className={`text-xs font-semibold px-2 py-1 rounded-full border-0 ${roleBadge[u.role]}`}
                        >
                          <option value="student">student</option>
                          <option value="teacher">teacher</option>
                          <option value="admin">admin</option>
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                    <td className="px-4 py-3">
                      {locked ? (
                        <span className="text-xs text-gray-400">Protected</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button onClick={() => toggleStatus(u)} className="text-xs px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200">
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button onClick={() => setConfirm({ kind: 'reset', user: u })} className="text-xs px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100">
                            Reset password
                          </button>
                          <button onClick={() => setConfirm({ kind: 'purge', user: u })} className="text-xs px-2.5 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100">
                            Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs text-gray-500">Page {page} of {Math.max(1, Math.ceil(total / limit))}</p>
          <div className="flex gap-1">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 rounded-lg text-xs disabled:opacity-40">← Prev</button>
            <button disabled={page * limit >= total} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 rounded-lg text-xs disabled:opacity-40">Next →</button>
          </div>
        </div>
      </div>

      {/* Confirm modal */}
      {confirm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h2 className="font-bold text-lg text-gray-900 dark:text-white">
              {confirm.kind === 'reset' ? 'Reset password?' : 'Permanently delete account?'}
            </h2>
            <p className="text-sm text-gray-500">
              {confirm.kind === 'reset'
                ? `A temporary password will be generated for ${confirm.user.email}. They will be required to set a new password the next time they sign in.`
                : `This removes ${confirm.user.email} and ALL their data (classrooms, quizzes, scores). This cannot be undone. To keep their data, use Deactivate instead.`}
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setConfirm(null)} className="px-4 py-2 rounded-lg text-sm bg-gray-100">Cancel</button>
              <button onClick={run} className="px-4 py-2 rounded-lg text-sm bg-red-600 text-white">Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Temp password modal (shown once) */}
      {tempPassword && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h2 className="font-bold text-lg text-gray-900 dark:text-white">Temporary password</h2>
            <p className="text-sm text-gray-500">For {tempPassword.email}. It will not be shown again. The user must change it on first login.</p>
            <code className="block p-3 rounded-lg bg-gray-100 dark:bg-gray-800 text-center text-lg select-all">{tempPassword.password}</code>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { navigator.clipboard.writeText(tempPassword.password); toast.success('Copied'); }}
                className="px-4 py-2 rounded-lg text-sm bg-gray-100"
              >Copy</button>
              <button onClick={() => setTempPassword(null)} className="px-4 py-2 rounded-lg text-sm bg-primary-600 text-white">Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DeveloperUsersPage;