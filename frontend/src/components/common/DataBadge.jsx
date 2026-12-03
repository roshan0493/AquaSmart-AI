import React from 'react';

export function DataSourceTag({ isDemo, label }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded font-mono text-[10px] tracking-[0.12em] uppercase ${
        isDemo
          ? 'bg-amber-100 text-amber-900 border border-amber-300'
          : 'bg-[#e5eee6] text-[#123d2a] border border-[#087f5b]/25'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          isDemo ? 'bg-amber-500' : 'bg-[#087f5b]'
        }`}
      />
      {label || (isDemo ? 'DEMO SIMULATED' : 'LIVE BACKEND')}
    </span>
  );
}

export function LoadingCard({ label = 'Loading agricultural telemetry...' }) {
  return (
    <div className="rounded-2xl bg-white border border-[#10291a]/10 p-8 flex flex-col items-center justify-center gap-3 min-h-[180px]">
      <div className="w-7 h-7 rounded-full border-2 border-[#e5eee6] border-t-[#087f5b] animate-spin" />
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a897f]">
        {label}
      </span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="rounded-2xl bg-white border border-dashed border-[#10291a]/20 p-10 text-center flex flex-col items-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#e5eee6] text-[#123d2a] flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h4 className="text-base font-semibold text-[#10291a]">{title}</h4>
      <p className="text-sm text-[#7a897f] mt-1 max-w-md">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
