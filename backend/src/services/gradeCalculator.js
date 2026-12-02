/**
 * Grade calculator — pure functions, no DB access.
 * Midterm and Finals are ALWAYS computed separately with the component weights.
 * The overall grade uses its own configurable formula (midterm_weight / finals_weight).
 *
 * Money-style integer maths (hundredths) is used so 91.6 x 30% is exactly 27.48.
 */
const COMPONENTS = [
  { key: 'attendance', label: 'Attendance' },
  { key: 'quiz', label: 'Quiz Grade' },
  { key: 'participation', label: 'Class Participation' },
  { key: 'exam', label: 'Exam Grade' }
];

const DEFAULT_CONFIG = {
  attendance: 10, quiz: 30, participation: 20, exam: 40,
  midterm: 50, finals: 50, passing: 75
};

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/** Returns a number in [0,100] or null (blank). Throws on invalid input. */
const parseScore = (value, label = 'Score') => {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(n)) throw new Error(`${label} must be a number`);
  if (n < 0 || n > 100) throw new Error(`${label} must be between 0 and 100`);
  return round2(n);
};

/** weights: { attendance, quiz, participation, exam } — must total 100 */
const validateWeights = (w) => {
  let total = 0;
  for (const c of COMPONENTS) {
    const n = Number(w[c.key]);
    if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error(`${c.label} weight must be between 0 and 100`);
    total += Math.round(n * 100);
  }
  if (total !== 10000) throw new Error(`Grading weights must total 100% (currently ${total / 100}%)`);
  return true;
};

const validateOverallWeights = (midterm, finals) => {
  const m = Number(midterm), f = Number(finals);
  if (!Number.isFinite(m) || !Number.isFinite(f) || m < 0 || f < 0) throw new Error('Midterm and Finals weights must be numbers ≥ 0');
  if (Math.round(m * 100) + Math.round(f * 100) !== 10000) throw new Error('Midterm and Finals weights must total 100%');
  return true;
};

/**
 * scores: { attendance, quiz, participation, exam } (number | null)
 * weights: { attendance, quiz, participation, exam }
 */
const computePeriod = (scores = {}, weights = DEFAULT_CONFIG) => {
  let totalCents = 0;
  const missing = [];
  const components = COMPONENTS.map(({ key, label }) => {
    const score = scores[key] === undefined ? null : scores[key];
    const weight = Number(weights[key]);
    let weighted = null;
    if (score === null || score === undefined) {
      missing.push(key);
    } else {
      const cents = Math.round(Number(score) * weight); // (score * weight / 100) in hundredths
      weighted = cents / 100;
      totalCents += cents;
    }
    return { key, label, weight, score, weighted };
  });
  return {
    components,
    total: round2(totalCents / 100),
    complete: missing.length === 0,
    missing
  };
};

const computeOverall = (midtermResult, finalsResult, formula = DEFAULT_CONFIG) => {
  const mw = Number(formula.midterm), fw = Number(formula.finals);
  const have = (r) => r && r.complete;
  const complete = have(midtermResult) && have(finalsResult);
  const partial = round2(
    ((have(midtermResult) ? midtermResult.total * mw : 0) + (have(finalsResult) ? finalsResult.total * fw : 0)) / 100
  );
  return {
    midtermWeight: mw,
    finalsWeight: fw,
    midtermWeighted: have(midtermResult) ? round2(midtermResult.total * mw / 100) : null,
    finalsWeighted: have(finalsResult) ? round2(finalsResult.total * fw / 100) : null,
    overall: complete ? round2((midtermResult.total * mw + finalsResult.total * fw) / 100) : null,
    partial,
    complete
  };
};

/** Single consistent scale used everywhere (dashboards, reports, recommendations). */
const performanceLabel = (percent) => {
  if (percent === null || percent === undefined || Number.isNaN(Number(percent))) return 'No data';
  const p = Number(percent);
  if (p >= 90) return 'Excellent';
  if (p >= 80) return 'Good';
  if (p >= 75) return 'Satisfactory';
  return 'Needs Improvement';
};

const standing = (grade, passing = 75) => {
  if (grade === null || grade === undefined) return 'Incomplete';
  if (grade >= 90) return 'Excellent';
  if (grade >= 85) return 'Very Good';
  if (grade >= passing) return 'Passing';
  if (grade >= passing - 10) return 'Needs Improvement';
  return 'At Risk';
};

module.exports = {
  COMPONENTS, DEFAULT_CONFIG, round2, parseScore,
  validateWeights, validateOverallWeights,
  computePeriod, computeOverall, performanceLabel, standing
};
