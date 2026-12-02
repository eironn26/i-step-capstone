import React from 'react';
import { COMPONENTS, ComponentKey, Weights, computePeriod, parseScore, labelColor, performanceLabel } from '../../utils/grading';

export type ScoreForm = Record<ComponentKey, string>;
const SEG_COLORS: Record<ComponentKey, string> = { attendance: '#1a4a2e', quiz: '#c9a84c', participation: '#3b82f6', exam: '#a855f7' };

interface Props {
  title: string;
  weights: Weights;
  form: ScoreForm;
  auto: Partial<Record<ComponentKey, number | null>>;
  source?: Partial<Record<ComponentKey, 'teacher' | 'auto' | null>>;
  editable: boolean;
  onChange?: (key: ComponentKey, value: string) => void;
  onSave?: () => void;
  saving?: boolean;
  dirty?: boolean;
  passing?: number;
}

/** One grading period (Midterm or Finals). Recomputes live on every keystroke. */
const PeriodCard: React.FC<Props> = ({ title, weights, form, auto, source, editable, onChange, onSave, saving, dirty, passing = 75 }) => {
  const parsed = COMPONENTS.map((c) => ({ key: c.key, ...parseScore(form[c.key]) }));
  const effective: Partial<Record<ComponentKey, number | null>> = {};
  parsed.forEach((p) => { effective[p.key] = p.error ? null : (p.value !== null ? p.value : (auto[p.key] ?? null)); });
  const result = computePeriod(effective, weights);
  const hasError = parsed.some((p) => p.error);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-plmun-green/10 p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-plmun-green text-lg">{title}</h3>
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${result.complete ? labelColor(result.total) : 'bg-gray-100 text-gray-500'}`}>
          {result.complete ? performanceLabel(result.total) : 'Incomplete'}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase text-plmun-green/40"><th className="pb-2">Component</th><th className="pb-2 text-right">Weight</th><th className="pb-2 text-right">Score</th><th className="pb-2 text-right">Weighted</th></tr></thead>
          <tbody>
            {result.components.map((c) => {
              const p = parsed.find((x) => x.key === c.key)!;
              const src = source?.[c.key];
              return (
                <tr key={c.key} className="border-t border-plmun-green/5">
                  <td className="py-2 text-plmun-green font-medium"><span className="inline-block w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: SEG_COLORS[c.key] }} />{c.label}</td>
                  <td className="py-2 text-right text-plmun-green/60">{c.weight}%</td>
                  <td className="py-2 text-right">
                    {editable ? (
                      <div className="inline-flex flex-col items-end">
                        <input type="number" inputMode="decimal" min={0} max={100} step="0.01" value={form[c.key]} onChange={(e) => onChange?.(c.key, e.target.value)}
                          placeholder={auto[c.key] !== null && auto[c.key] !== undefined ? `auto ${auto[c.key]}` : '0–100'} aria-label={`${title} ${c.label} score`}
                          className={`w-28 text-right rounded-lg px-2 py-1 border-2 outline-none text-sm ${p.error ? 'border-red-400 bg-red-50' : 'border-plmun-green/15 focus:border-plmun-gold'}`} />
                        {p.error && <span className="text-[10px] text-red-600 mt-0.5">{p.error}</span>}
                      </div>
                    ) : (
                      <span className="font-semibold text-plmun-green">{c.score === null ? '—' : c.score}{src === 'auto' && <span className="ml-1 text-[10px] text-plmun-green/40" title="Computed from your records">auto</span>}</span>
                    )}
                  </td>
                  <td className="py-2 text-right font-semibold text-plmun-green">{c.weighted === null ? '—' : c.weighted.toFixed(2)}</td>
                </tr>
              );
            })}
            <tr className="border-t-2 border-plmun-green/20">
              <td className="pt-3 font-bold text-plmun-green" colSpan={3}>{title} Total</td>
              <td className="pt-3 text-right text-xl font-extrabold" style={{ color: result.complete ? (result.total >= passing ? '#047857' : '#dc2626') : '#9ca3af' }}>{result.complete ? result.total.toFixed(2) : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* breakdown bar: how each component contributes to the total */}
      <div className="mt-3">
        <div className="flex h-3 rounded-full overflow-hidden bg-gray-100">
          {result.components.map((c) => c.weighted ? <div key={c.key} style={{ width: `${c.weighted}%`, backgroundColor: SEG_COLORS[c.key] }} title={`${c.label}: ${c.weighted.toFixed(2)}`} /> : null)}
        </div>
        <p className="text-[11px] text-plmun-green/40 mt-1">
          {result.complete ? `${result.components.map((c) => c.weighted?.toFixed(2)).join(' + ')} = ${result.total.toFixed(2)}` : `Missing: ${result.missing.map((m) => COMPONENTS.find((c) => c.key === m)?.label).join(', ')}`}
        </p>
      </div>

      {editable && onSave && (
        <button onClick={onSave} disabled={saving || hasError || !dirty} className="mt-3 w-full bg-plmun-green text-white font-semibold py-2 rounded-xl disabled:opacity-40">
          {saving ? 'Saving…' : dirty ? `Save ${title} grade` : 'Saved'}
        </button>
      )}
    </div>
  );
};
export default PeriodCard;
