export const errMsg = (e: any, fallback = 'Something went wrong') => e?.response?.data?.message || e?.message || fallback;
export const fmtPct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);
