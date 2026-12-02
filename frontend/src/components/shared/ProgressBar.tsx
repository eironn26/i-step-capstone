import React from 'react';
import { barColor } from '../../utils/grading';

const ProgressBar: React.FC<{ value: number | null | undefined; height?: number; showLabel?: boolean; color?: string }> = ({ value, height = 8, showLabel, color }) => (
  <div className="flex items-center gap-2 w-full">
    <div className="flex-1 bg-gray-100 rounded-full overflow-hidden" style={{ height }}>
      <div className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%`, backgroundColor: color || barColor(value) }} />
    </div>
    {showLabel && <span className="text-xs font-semibold text-plmun-green w-12 text-right">{value === null || value === undefined ? '—' : `${value}%`}</span>}
  </div>
);
export default ProgressBar;
