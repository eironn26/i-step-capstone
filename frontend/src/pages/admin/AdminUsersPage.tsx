import React, { useCallback, useEffect, useState } from 'react';
import { adminAPI } from '../../services/api';
import { format } from 'date-fns';

const ROLE_LABEL: Record<string, string> = { admin: 'Dean', teacher: 'Teacher', student: 'Student' };
const ROLE_BADGE: Record<string, string> = {
  admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  teacher: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  student: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
};
const selectCls = 'px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 outline-none text-sm bg-white';

/** Dean: read-only user directory. Account actions (deactivate, delete, role, password) are Developer-only. */
const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // debounce the search box and go back to page 1 whenever any filter changes
  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [search]);
  useEffect(() => { setPage(1); }, [roleFilter, statusFilter]);

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    adminAPI.getUsers({ page, limit, search: debounced || undefined, role: roleFilter || undefined, status: statusFilter || undefined })
      .then(res => { setUsers(res.data.data); setTotal(res.data.total); })
      .catch(() => setError('Failed to load users. Please try again.'))
      .finally(() => setLoading(false));
  }, [page, debounced, roleFilter, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-gray-900 dark:text-white">Users</h1>
        <p className="text-gray-500 text-sm mt-0.5">{total.toLocaleString()} user{total === 1 ? '' : 's'} · read-only directory</p>
      </div>

      <div className="rounded-xl border border-plmun-gold/30 bg-plmun-gold/10 px-4 py-3 text-sm text-plmun-green">
        Account actions such as deactivating, deleting, changing roles or resetting passwords are handled by the developers.
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, email, or username..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none text-sm"
          />
        </div>
        <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)} className={selectCls}>
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="teacher">Teachers</option>
          <option value="admin">Deans</option>
        </select>
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={selectCls}>
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">User</th>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">Email</th>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">Role</th>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">Status</th>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">Joined</th>
                <th className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">Last login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-4 py-3">
                      <div className="animate-pulse h-8 bg-gray-100 dark:bg-gray-800 rounded-lg" />
                    </td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <p className="text-red-600 text-sm mb-3">{error}</p>
                    <button onClick={load} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-green text-white hover:bg-plmun-green-light">Retry</button>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-gray-400 text-sm">No users match your filters.</td>
                </tr>
              ) : users.map((u: any) => (
                <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-xs font-bold text-primary-700 dark:text-primary-400 flex-shrink-0">
                        {(u.first_name?.[0] || '')}{(u.last_name?.[0] || '')}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{u.first_name} {u.last_name}</p>
                        <p className="text-xs text-gray-400">@{u.username}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[u.role] || 'bg-gray-100 text-gray-600'}`}>
                      {ROLE_LABEL[u.role] || u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      u.is_active ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                                  : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-500'
                    }`}>
                      {u.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{u.last_login ? format(new Date(u.last_login), 'MMM d, yyyy') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs text-gray-500">
            Showing {from}–{to} of {total.toLocaleString()}
          </p>
          <div className="flex gap-1">
            <button disabled={page === 1 || loading} onClick={() => setPage(p => p - 1)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
              ← Prev
            </button>
            <button disabled={page * limit >= total || loading} onClick={() => setPage(p => p + 1)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminUsersPage;
