import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { studentAPI } from '../../services/api';
import { errMsg } from '../../utils/http';
import ProgressReportView from '../../components/reports/ProgressReportView';

const MyProgressPage: React.FC = () => {
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => studentAPI.myReport().then((r) => setReport(r.data.data)).catch((e) => setError(errMsg(e, 'Could not load your report'))), []);
  useEffect(() => { load(); }, [load]);

  if (error) return <div className="max-w-xl mx-auto mt-16 bg-white rounded-2xl p-8 text-center text-plmun-green">{error}</div>;
  if (!report) return <div className="max-w-5xl mx-auto animate-pulse space-y-3"><div className="h-24 bg-white rounded-2xl" /><div className="h-64 bg-white rounded-2xl" /></div>;
  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-plmun-green">📈 My Progress Report</h1><p className="text-sm text-plmun-green/50">Read-only view of your official records. It updates automatically as grades, submissions and results change.</p></div>
        <button onClick={() => { toast('Choose “Save as PDF” in the print dialog.', { icon: '🖨️' }); setTimeout(() => window.print(), 300); }} className="text-sm font-semibold px-4 py-2 rounded-xl bg-plmun-gold text-plmun-green hover:bg-plmun-gold-dark">🖨️ Print / Export PDF</button>
      </div>
      <div className="print-area"><ProgressReportView report={report} mode="student" onChanged={load} /></div>
    </div>
  );
};
export default MyProgressPage;
