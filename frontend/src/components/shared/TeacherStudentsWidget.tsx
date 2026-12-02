import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { studentAPI } from '../../services/api';
import ProgressBar from './ProgressBar';
import Avatar from './Avatar';

/** Dashboard card: who is doing well / who needs support (live data, links to student profiles). */
const TeacherStudentsWidget: React.FC = () => {
  const [d, setD] = useState<any>(null);
  const [err, setErr] = useState(false);
  useEffect(() => { studentAPI.list({ sort: 'support' }).then((r) => setD(r.data.data)).catch(() => setErr(true)); }, []);

  if (err) return null;
  if (!d) return <div className="animate-pulse h-40 bg-white rounded-2xl" />;
  const needs = d.students.filter((s: any) => s.band === 'needs_support').slice(0, 5);
  const top = [...d.students].filter((s: any) => s.band === 'excelling').sort((a: any, b: any) => b.performance - a.performance).slice(0, 5);

  const row = (s: any) => (
    <Link key={s.id} to={`/students/${s.id}`} className="flex items-center gap-3 py-2 hover:bg-plmun-green-pale/60 rounded-lg px-1 transition-colors">
      <Avatar first={s.firstName} last={s.lastName} url={s.avatarUrl} size={32} />
      <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-plmun-green truncate">{s.name}</p><ProgressBar value={s.performance} height={5} /></div>
      <span className="text-xs font-bold text-plmun-green">{s.performance ?? '—'}{s.performance !== null && '%'}</span>
    </Link>
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-bold text-plmun-green">👩‍🎓 My Students <span className="text-sm font-normal text-plmun-green/40">({d.stats.total} enrolled)</span></h2>
        <Link to="/students" className="text-sm font-semibold text-plmun-gold-dark hover:underline">View all →</Link>
      </div>
      {d.stats.total === 0 ? <p className="text-sm text-plmun-green/40">No students enrolled yet — share your class code.</p> : (
        <div className="grid md:grid-cols-2 gap-6">
          <div><p className="text-xs font-bold text-red-600 mb-1">⚠️ Need additional support ({d.stats.needs_support})</p>{needs.length ? needs.map(row) : <p className="text-sm text-plmun-green/40">No one is flagged right now.</p>}</div>
          <div><p className="text-xs font-bold text-emerald-600 mb-1">🌟 Performing well ({d.stats.excelling})</p>{top.length ? top.map(row) : <p className="text-sm text-plmun-green/40">No data yet.</p>}</div>
        </div>
      )}
    </div>
  );
};
export default TeacherStudentsWidget;
