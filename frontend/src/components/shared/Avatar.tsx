import React from 'react';

const Avatar: React.FC<{ first?: string; last?: string; url?: string | null; size?: number; color?: string }> = ({ first, last, url, size = 36, color }) => (
  <div className="rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center font-bold text-white"
    style={{ width: size, height: size, backgroundColor: color || '#1a4a2e', fontSize: Math.max(10, size * 0.36) }}>
    {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <>{first?.[0]}{last?.[0]}</>}
  </div>
);
export default Avatar;
