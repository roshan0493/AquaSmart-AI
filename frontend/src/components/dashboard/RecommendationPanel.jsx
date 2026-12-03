import React from 'react';
import {
  Droplets,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Info,
  CalendarPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function RecommendationPanel({ recommendation, onApplySchedule }) {
  const { formatVolume } = useApp();
  if (!recommendation) return null;

  const status = recommendation.status;
  const isRequired = status === 'Irrigation Required';
  const isDelayed = status === 'Irrigation Delayed';

  const badgeStyle = isRequired
    ? 'bg-amber-100 text-amber-900 border-amber-300'
    : isDelayed
    ? 'bg-sky-100 text-sky-900 border-sky-300'
    : 'bg-[#e5eee6] text-[#123d2a] border-[#087f5b]/30';

  const StatusIcon = isRequired ? Droplets : isDelayed ? Clock : CheckCircle2;

  return (
    <div className="rounded-2xl bg-white border border-[#10291a]/12 p-5 lg:p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">Decision Engine</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#f6f8f4] border border-[#10291a]/12 font-mono text-[10px] uppercase tracking-[0.1em] text-[#2c4434]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#087f5b]" />
              {recommendation.engine_label}
            </span>
          </div>
          <h3 className="mt-3 text-xl font-semibold text-[#10291a] tracking-tight flex items-center gap-2">
            <StatusIcon className="w-5 h-5 text-[#087f5b]" />
            <span>{status}</span>
          </h3>
        </div>

        <span className={`px-3 py-1 rounded-lg border text-xs font-semibold ${badgeStyle}`}>
          {recommendation.farm_name} · {recommendation.crop_name}
        </span>
      </div>

      <p className="mt-3 text-sm text-[#2c4434] leading-relaxed">
        {recommendation.explanation}
      </p>

      {/* Metrics grid */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
            Recommended Time
          </div>
          <div className="mt-1 text-sm font-semibold text-[#10291a]">
            {recommendation.recommended_datetime}
          </div>
        </div>
        <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
            Suggested Duration
          </div>
          <div className="mt-1 text-sm font-semibold text-[#10291a]">
            {recommendation.suggested_duration_min > 0
              ? `${recommendation.suggested_duration_min} min`
              : '0 min (Hold)'}
          </div>
        </div>
        <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
            Soil / Target Band
          </div>
          <div className="mt-1 text-sm font-semibold text-[#10291a]">
            {recommendation.current_moisture_pct}%{' '}
            <span className="text-xs font-normal text-[#7a897f]">
              ({recommendation.optimal_moisture_range?.[0]}–
              {recommendation.optimal_moisture_range?.[1]}%)
            </span>
          </div>
        </div>
        <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
            Est. Water / Rain Prob
          </div>
          <div className="mt-1 text-sm font-semibold text-[#10291a]">
            {recommendation.recommended_water_liters > 0
              ? formatVolume(recommendation.recommended_water_liters)
              : '0 L'}{' '}
            · <span className="text-[#087f5b]">{recommendation.rain_probability_pct}% rain</span>
          </div>
        </div>
      </div>

      {/* Transparent Rule Breakdown */}
      {recommendation.rules_evaluated && (
        <div className="mt-4 pt-4 border-t border-[#10291a]/10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7a897f]">
              Evaluated Agronomy Rules (Transparent Threshold Logic · No ML Confidence Claimed)
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {recommendation.rules_evaluated.map((r) => (
              <div
                key={r.rule}
                className={`rounded-xl p-3 border text-xs ${
                  r.triggered
                    ? 'bg-[#c6f35c]/20 border-[#087f5b]/35'
                    : 'bg-[#f6f8f4] border-[#10291a]/8'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-semibold text-[#10291a]">
                  <span>{r.rule}</span>
                  <span
                    className={`font-mono text-[9px] uppercase px-1.5 py-0.5 rounded ${
                      r.triggered
                        ? 'bg-[#123d2a] text-[#c6f35c]'
                        : 'bg-[#e7ebe8] text-[#7a897f]'
                    }`}
                  >
                    {r.triggered ? 'Triggered' : 'Pass'}
                  </span>
                </div>
                <div className="mt-1 text-[#2c4434]">{r.measured}</div>
                <div className="text-[11px] text-[#7a897f] mt-0.5">{r.threshold}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transparency note & optional apply button */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1.5 text-xs text-[#7a897f]">
          <Info className="w-3.5 h-3.5 text-[#087f5b] shrink-0" />
          <span>
            Weather feed:{' '}
            {recommendation.weather_source_type === 'live_api'
              ? 'Live Open-Meteo API'
              : 'Simulated weather telemetry'}
            . Deterministic rule-based recommendation (no ML model active).
          </span>
        </div>

        {onApplySchedule && recommendation.suggested_duration_min > 0 && (
          <button
            type="button"
            onClick={() => onApplySchedule(recommendation)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-xs font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4" />
            <span>Create Schedule from Rule Engine</span>
          </button>
        )}
      </div>
    </div>
  );
}
