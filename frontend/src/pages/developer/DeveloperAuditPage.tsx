import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { developerAPI } from '../../services/api';

const ACTION_LABEL: Record<string, string> = {
  set_status: 'Status change',
  reset_password: 'Password reset',
  delete_user: 'Delete user',
  set_role: 'Role change',
};

const ROLE_BADGE: Record<string, string> = {
  developer: 'bg-purple-100 text-purple-700',
  admin: 'bg-red-100 text-red-700',
  teacher: 'bg-blue-100 text-blue-700',
};

const describe = (l: any): string => {
  const d = l.details || {};
  if (l.action === 'set_status') return d.isActive ? 'Activated' : 'Deactivated';
  if (l.action === 'set_role') return `${d.from} → ${d.to}`;
  if (l.action === 'delete_user') return d.permanent ? 'Permanent delete' : 'Deactivated';
  return d.label || '';
};

const DeveloperAuditPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [who, setWho] = useState<'all' | 'developer' | 'admin' | 'teacher'>('all');

  useEffect(() => {
    setLoading(true);
    developerAPI
      .getAuditLogs(who === 'teacher' ? { role: 'teacher' } : undefined)
      .then(res => setLogs(res.data.data))
      .catch(e => toast.error(e?.response?.data?.message || 'Failed to load audit logs', { id: 'load-audit' }))
      .finally(() => setLoading(false));
  }, [who === 'teacher']);

  const shown = who === 'all' ? logs : logs.filter(l => (l.actor_role || 'developer') === who);
  const chip = (v: 'all' | 'developer' | 'admin' | 'teacher', label: string) => (
    <button
      key={v}
      onClick={() => setWho(v)}
      className={`px-3 py-1.5 rounded-lg text-xs font-medium ${who === v ? 'bg-plmun-green text-white' : 'bg-white text-gray-600 border border-gray-200'}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-gray-500 text-sm mt-0.5">Latest 100 actions by developers and deans (teacher academic actions under “Teachers”)</p>
      </div>

      <div className="flex gap-2">
        {chip('all', 'All')}
        {chip('developer', 'Developers')}
        {chip('admin', 'Deans')}
        {chip('teacher', 'Teachers')}
      </div>

      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['When', 'By', 'Role', 'Action', 'Target', 'Details'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No actions yet</td></tr>
              ) : shown.map(l => {
                const role = l.actor_role || 'developer';
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{format(new Date(l.created_at), 'MMM d, yyyy h:mm a')}</td>
                    <td className="px-4 py-3 text-gray-700">{l.actor_email || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_BADGE[role] || 'bg-gray-100 text-gray-600'}`}>{role === 'admin' ? 'dean' : role}</span>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">{ACTION_LABEL[l.action] || l.details?.label || l.action}</td>
                    <td className="px-4 py-3 text-gray-700">{l.target_email || '—'}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">{describe(l)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DeveloperAuditPage;
