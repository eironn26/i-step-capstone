import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color?: 'primary' | 'green' | 'orange' | 'red' | 'purple';
  trend?: { value: number; label: string };
  loading?: boolean;
}

const gradientMap: Record<string, string> = {
  primary: 'from-plmun-green to-plmun-green-light',
  green:   'from-emerald-700 to-emerald-500',
  orange:  'from-plmun-gold to-plmun-gold-dark',
  red:     'from-red-700 to-red-500',
  purple:  'from-plmun-green-light to-plmun-green',
};

const StatCard: React.FC<StatCardProps> = ({ label, value, icon, color = 'primary', trend, loading }) => {
  if (loading) return (
    <div className="bg-white rounded-2xl p-5 shadow-card border border-plmun-green/10">
      <div className="animate-pulse space-y-3">
        <div className="flex items-center justify-between">
          <div className="w-11 h-11 bg-plmun-green/10 rounded-xl" />
          <div className="w-16 h-4 bg-plmun-green/10 rounded-full" />
        </div>
        <div className="w-20 h-7 bg-plmun-green/10 rounded-lg" />
        <div className="w-24 h-3 bg-plmun-green/10 rounded-full" />
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-2xl p-5 shadow-card hover:shadow-card-hover border border-plmun-green/10 hover:border-plmun-gold/30 transition-all duration-300 animate-slide-up">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${gradientMap[color]} flex items-center justify-center text-white`}>
          {icon}
        </div>
        {trend && (
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
            trend.value >= 0
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-red-50 text-red-700'
          }`}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
          </span>
        )}
      </div>
      <p className="text-2xl font-bold text-plmun-green mb-0.5">{value}</p>
      <p className="text-sm text-plmun-green/50">{label}</p>
      {trend && <p className="text-xs text-plmun-green/30 mt-1">{trend.label}</p>}
    </div>
  );
};

export default StatCard;
