/**
 * Client-side mirror of backend/src/services/gradeCalculator.js so totals update
 * in real time while typing. The server is still the source of truth for saved grades.
 */
export type ComponentKey = 'attendance' | 'quiz' | 'participation' | 'exam';
export interface Weights { attendance: number; quiz: number; participation: number; exam: number; }
export interface OverallFormula { midterm: number; finals: number; }

export const COMPONENTS: { key: ComponentKey; label: string }[] = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'quiz', label: 'Quiz Grade' },
  { key: 'participation', label: 'Class Participation' },
  { key: 'exam', label: 'Exam Grade' },
];

export const DEFAULT_WEIGHTS: Weights = { attendance: 10, quiz: 30, participation: 20, exam: 40 };

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** '' / null -> null; invalid -> {error}; valid -> number in [0,100] */
export const parseScore = (v: string | number | null | undefined): { value: number | null; error?: string } => {
  if (v === null || v === undefined || String(v).trim() === '') return { value: null };
  const n = Number(String(v).trim());
  if (!Number.isFinite(n)) return { value: null, error: 'Enter a number' };
  if (n < 0 || n > 100) return { value: null, error: 'Must be between 0 and 100' };
  return { value: round2(n) };
};

export const weightsTotal = (w: Weights) =>
  COMPONENTS.reduce((n, c) => n + Math.round((Number(w[c.key]) || 0) * 100), 0) / 100;

export interface PeriodResult {
  components: { key: ComponentKey; label: string; weight: number; score: number | null; weighted: number | null }[];
  total: number; complete: boolean; missing: ComponentKey[];
}

export const computePeriod = (scores: Partial<Record<ComponentKey, number | null>>, weights: Weights): PeriodResult => {
  let cents = 0;
  const missing: ComponentKey[] = [];
  const components = COMPONENTS.map(({ key, label }) => {
    const score = scores[key] ?? null;
    const weight = Number(weights[key]);
    let weighted: number | null = null;
    if (score === null) missing.push(key);
    else { const c = Math.round(score * weight); weighted = c / 100; cents += c; }
    return { key, label, weight, score, weighted };
  });
  return { components, total: round2(cents / 100), complete: missing.length === 0, missing };
};

export const computeOverall = (m: PeriodResult, f: PeriodResult, formula: OverallFormula) => {
  const complete = m.complete && f.complete;
  return {
    midtermWeighted: m.complete ? round2((m.total * formula.midterm) / 100) : null,
    finalsWeighted: f.complete ? round2((f.total * formula.finals) / 100) : null,
    overall: complete ? round2((m.total * formula.midterm + f.total * formula.finals) / 100) : null,
    complete,
  };
};

export const performanceLabel = (p: number | null | undefined) => {
  if (p === null || p === undefined) return 'No data';
  if (p >= 90) return 'Excellent';
  if (p >= 80) return 'Good';
  if (p >= 75) return 'Satisfactory';
  return 'Needs Improvement';
};

export const labelColor = (p: number | null | undefined) => {
  if (p === null || p === undefined) return 'bg-gray-100 text-gray-500';
  if (p >= 90) return 'bg-emerald-100 text-emerald-700';
  if (p >= 80) return 'bg-green-100 text-green-700';
  if (p >= 75) return 'bg-amber-100 text-amber-700';
  return 'bg-red-100 text-red-700';
};

export const barColor = (p: number | null | undefined) => {
  if (p === null || p === undefined) return '#d1d5db';
  if (p >= 90) return '#059669';
  if (p >= 80) return '#16a34a';
  if (p >= 75) return '#d97706';
  return '#dc2626';
};
