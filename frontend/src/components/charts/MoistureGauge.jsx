import React from 'react';

export default function MoistureGauge({ value = 0, condition = 'normal', cropName = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 degree gauge
  const arcLength = circumference * arcFraction;
  const filled = arcLength * (clamped / 100);

  const strokeColor =
    condition === 'critical'
      ? '#dc2626'
      : condition === 'warning'
      ? '#d97706'
      : '#087f5b';

  const statusBadge =
    condition === 'critical'
      ? 'bg-red-100 text-red-800 border-red-300'
      : condition === 'warning'
      ? 'bg-amber-100 text-amber-800 border-amber-300'
      : 'bg-[#e5eee6] text-[#123d2a] border-[#087f5b]/30';

  return (
    <div className="flex flex-col items-center justify-center py-2">
      <div className="relative w-52 h-52 flex items-center justify-center">
        <svg viewBox="0 0 210 210" className="w-full h-full -rotate-[225deg]">
          <circle
            cx="105"
            cy="105"
            r={radius}
            fill="none"
            stroke="#e5eee6"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
          />
          <circle
            cx="105"
            cy="105"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
            style={{ transition: 'stroke-dasharray 0.7s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.4s ease' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pt-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7a897f]">
            Volumetric
          </span>
          <span className="text-4xl font-semibold tracking-tight text-[#10291a] mt-0.5">
            {clamped.toFixed(1)}%
          </span>
          <span className={`mt-2 px-2.5 py-0.5 rounded-full border font-mono text-[10px] uppercase tracking-wider ${statusBadge}`}>
            {condition}
          </span>
          {cropName && (
            <span className="text-xs text-[#7a897f] mt-1.5">{cropName}</span>
          )}
        </div>
      </div>
    </div>
  );
}
