import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { developerAPI } from '../../services/api';

const DeveloperAuditPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    developerAPI
      .getAuditLogs()
      .then(res => setLogs(res.data.data))
      .catch(e => toast.error(e?.response?.data?.message || 'Failed to load audit logs', { id: 'load-audit' }))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-gray-500 text-sm mt-0.5">Latest 100 developer actions</p>
      </div>

      <div className="bg-white rounded-2xl shadow-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {['When', 'Developer', 'Action', 'Target', 'Details'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs text-gray-500 uppercase font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">Loading…</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">No actions yet</td></tr>
              ) : logs.map(l => (
                <tr key={l.id}>
                  <td className="px-4 py-3 text-xs text-gray-500">{format(new Date(l.created_at), 'MMM d, yyyy h:mm a')}</td>
                  <td className="px-4 py-3 text-gray-700">{l.actor_email || '—'}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{l.action}</td>
                  <td className="px-4 py-3 text-gray-700">{l.target_email || '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">{l.details ? JSON.stringify(l.details) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DeveloperAuditPage;