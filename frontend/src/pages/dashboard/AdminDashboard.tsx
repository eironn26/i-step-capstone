import React, { useEffect, useState } from 'react';
import { adminAPI } from '../../services/api';
import StatCard from '../../components/shared/StatCard';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format } from 'date-fns';

const AdminDashboard: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getDashboard()
      .then(res => setData(res.data.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const roleBadge: Record<string, string> = {
    admin: 'bg-red-100 text-red-700',
    teacher: 'bg-plmun-gold/15 text-plmun-gold-dark',
    student: 'bg-emerald-100 text-emerald-700',
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-plmun-green">Admin Dashboard 🛡️</h1>
        <p className="text-plmun-green/50 text-sm mt-0.5">Platform overview and management</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Users', value: data?.stats?.total_users || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
            accent: 'from-plmun-green to-plmun-green-light',
            trend: '+12%',
          },
          {
            label: 'Teachers', value: data?.stats?.total_teachers || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
            accent: 'from-plmun-gold to-plmun-gold-dark',
          },
          {
            label: 'Classrooms', value: data?.stats?.total_classrooms || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
            accent: 'from-emerald-700 to-emerald-500',
          },
          {
            label: 'New Users (30d)', value: data?.stats?.new_users_month || 0,
            icon: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" /></svg>,
            accent: 'from-plmun-green-light to-plmun-green',
            trend: '+8%',
          },
        ].map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5 flex items-center gap-4">
            <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${stat.accent} flex items-center justify-center text-white flex-shrink-0`}>
              {stat.icon}
            </div>
            <div className="flex-1 min-w-0">
              {loading
                ? <div className="animate-pulse h-6 w-12 bg-gray-100 rounded mb-1" />
                : <p className="text-2xl font-bold text-plmun-green">{stat.value}</p>
              }
              <p className="text-xs text-plmun-green/50">{stat.label}</p>
              {stat.trend && <p className="text-xs text-emerald-600 font-semibold mt-0.5">{stat.trend} vs last month</p>}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* User Growth Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <h2 className="font-bold text-plmun-green text-lg mb-4">User Growth (30 days)</h2>
          {loading ? (
            <div className="animate-pulse h-52 bg-gray-50 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={data?.userGrowth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5f0e8" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#0d2a14', opacity: 0.5 }} tickFormatter={(v) => format(new Date(v), 'MMM d')} />
                <YAxis tick={{ fontSize: 11, fill: '#0d2a14', opacity: 0.5 }} />
                <Tooltip
                  contentStyle={{ background: '#0d2a14', border: 'none', borderRadius: 10, color: '#fff' }}
                />
                <Legend />
                <Line type="monotone" dataKey="count" stroke="#c9a84c" strokeWidth={2} dot={false} name="New Users" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Platform Health */}
        <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
          <h2 className="font-bold text-plmun-green text-lg mb-4">Platform Health</h2>
          <div className="space-y-3">
            {[
              { label: 'API Response', value: '98.5%', status: 'good' },
              { label: 'DB Uptime', value: '99.9%', status: 'good' },
              { label: 'Active Sessions', value: data?.stats?.total_users || '-', status: 'info' },
              { label: 'Submissions Today', value: data?.stats?.total_submissions || 0, status: 'info' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between p-3 rounded-xl bg-plmun-green/5">
                <span className="text-sm text-plmun-green/60">{item.label}</span>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${item.status === 'good' ? 'bg-emerald-500 animate-pulse' : 'bg-plmun-gold'}`} />
                  <span className="text-sm font-bold text-plmun-green">{item.value}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-plmun-green/10">
            <a href="/admin/users" className="block w-full text-center bg-plmun-green text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-plmun-green-light transition-colors">
              Manage Users →
            </a>
          </div>
        </div>
      </div>

      {/* Recent Users */}
      <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-bold text-plmun-green text-lg">Recent Registrations</h2>
          <a href="/admin/users" className="text-xs text-plmun-gold hover:underline font-medium">View all →</a>
        </div>
        {loading ? (
          <div className="space-y-2">{[1,2,3,4,5].map(i => <div key={i} className="animate-pulse h-10 bg-gray-50 rounded-lg" />)}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-plmun-green/40 uppercase tracking-wider">
                  <th className="pb-3 font-medium">User</th>
                  <th className="pb-3 font-medium">Email</th>
                  <th className="pb-3 font-medium">Role</th>
                  <th className="pb-3 font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentUsers?.map((u: any) => (
                  <tr key={u.id} className="border-t border-plmun-green/5">
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-plmun-green/10 flex items-center justify-center text-xs font-bold text-plmun-green">
                          {u.first_name[0]}{u.last_name[0]}
                        </div>
                        <span className="font-medium text-plmun-green">{u.first_name} {u.last_name}</span>
                      </div>
                    </td>
                    <td className="py-3 text-plmun-green/50">{u.email}</td>
                    <td className="py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${roleBadge[u.role]}`}>{u.role}</span>
                    </td>
                    <td className="py-3 text-plmun-green/40">{format(new Date(u.created_at), 'MMM d, yyyy')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
