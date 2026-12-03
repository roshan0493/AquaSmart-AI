import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Droplets,
  Sparkles,
  TrendingDown,
  Gauge,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, LoadingCard } from '../../components/common/DataBadge';

export default function WaterAnalyticsPage() {
  const { forceDemo, farms, t, formatVolume } = useApp();
  const [farmId, setFarmId] = useState('');
  const [range, setRange] = useState('30d');
  const [analytics, setAnalytics] = useState(null);
  const [isDemoRes, setIsDemoRes] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const params = { range };
      if (farmId) params.farm_id = Number(farmId);
      const res = await analyticsService.getWaterAnalytics(params, forceDemo);
      setAnalytics(res);
      setIsDemoRes(Boolean(res.isDemo));
    } finally {
      setLoading(false);
    }
  }, [farmId, range, forceDemo]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !analytics) {
    return <LoadingCard label="Computing water analytics..." />;
  }

  const summary = analytics?.summary || {};
  const dailyData = (analytics?.daily || []).map((d) => ({
    ...d,
    shortDate: d.log_date.slice(5),
    saved_liters: Math.max(0, d.traditional_liters - d.smart_liters),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="chip">Water analytics</span>
            <DataSourceTag isDemo={isDemoRes || forceDemo} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.analyticsTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.analyticsSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={farmId}
            onChange={(e) => setFarmId(e.target.value)}
            aria-label="Filter analytics by farm"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
          >
            <option value="">{t('actions.filterAllFarms')}</option>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <div className="flex items-center bg-white rounded-xl border border-[#10291a]/15 p-1">
            {[
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRange(r.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  range === r.id
                    ? 'bg-[#123d2a] text-[#c6f35c]'
                    : 'text-[#2c4434] hover:bg-[#e5eee6]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Smart Water Used</span>
            <Droplets className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#10291a]">
            {formatVolume(summary.smart_liters)}
          </div>
          <div className="text-xs text-[#7a897f] mt-1">
            Daily avg: {formatVolume(summary.daily_avg_liters)}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Traditional Baseline</span>
            <TrendingDown className="w-4 h-4 text-[#7a897f]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#10291a]">
            {formatVolume(summary.traditional_liters)}
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Fixed-timer flood estimate</div>
        </div>

        <div className="rounded-2xl bg-[#123d2a] text-white p-5">
          <div className="flex items-center justify-between text-[#c6f35c]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Estimated Water Saved</span>
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="mt-2 text-2xl font-semibold">
            {formatVolume(summary.saved_liters)}
          </div>
          <div className="text-xs text-[#c5d4ca] mt-1">Conserved over selected range</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Water Efficiency</span>
            <Gauge className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#087f5b]">
            {summary.efficiency_pct}%
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Reduction vs fixed schedule</div>
        </div>
      </div>

      {/* Area Chart: Daily Smart vs Traditional Comparison */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <h3 className="text-base font-semibold text-[#10291a] mb-1">
          Daily Water Consumption: Traditional vs Smart Irrigation
        </h3>
        <p className="text-xs text-[#7a897f] mb-4">
          Daily water allocation curve (Liters) comparing sensor-guided cycles against fixed-timer baseline
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={dailyData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="tradGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7a897f" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#7a897f" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="smartGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#087f5b" stopOpacity={0.38} />
                  <stop offset="95%" stopColor="#c6f35c" stopOpacity={0.08} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
              <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#7a897f' }} />
              <YAxis tick={{ fontSize: 11, fill: '#7a897f' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid rgba(16,41,26,0.12)',
                  fontSize: '12px',
                }}
              />
              <Legend />
              <Area
                type="monotone"
                dataKey="traditional_liters"
                name="Traditional (L)"
                stroke="#7a897f"
                strokeWidth={1.8}
                fill="url(#tradGrad)"
              />
              <Area
                type="monotone"
                dataKey="smart_liters"
                name="AquaSmart AI (L)"
                stroke="#087f5b"
                strokeWidth={2.2}
                fill="url(#smartGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bar Chart (Weekly) + Line Chart (Daily Savings Trend) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <h3 className="text-base font-semibold text-[#10291a] mb-1">
            Weekly Comparative Volume
          </h3>
          <p className="text-xs text-[#7a897f] mb-4">Weekly water totals by irrigation mode</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.weekly || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
                <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis tick={{ fontSize: 11, fill: '#7a897f' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="traditional_liters" name="Traditional (L)" fill="#a8b5ad" radius={[6, 6, 0, 0]} />
                <Bar dataKey="smart_liters" name="Smart (L)" fill="#123d2a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <h3 className="text-base font-semibold text-[#10291a] mb-1">
            Daily Water Saved Trend
          </h3>
          <p className="text-xs text-[#7a897f] mb-4">Daily liters conserved across selected plots</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
                <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis tick={{ fontSize: 11, fill: '#7a897f' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="saved_liters"
                  name="Saved (L)"
                  stroke="#38a169"
                  strokeWidth={2.4}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Irrigation History */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="w-4 h-4 text-[#087f5b]" />
          <h3 className="text-base font-semibold text-[#10291a]">Irrigation History Log</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#10291a]/10 font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Farm</th>
                <th className="py-2.5 pr-4">Crop</th>
                <th className="py-2.5 pr-4">Duration</th>
                <th className="py-2.5 pr-4">Volume</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#10291a]/8">
              {(analytics?.history || []).map((h) => (
                <tr key={h.id} className="hover:bg-[#f6f8f4]">
                  <td className="py-2.5 pr-4">{h.scheduled_date} {h.scheduled_time}</td>
                  <td className="py-2.5 pr-4 font-medium">{h.farm_name}</td>
                  <td className="py-2.5 pr-4">{h.crop_name}</td>
                  <td className="py-2.5 pr-4">{h.duration_minutes} min</td>
                  <td className="py-2.5 pr-4 font-medium text-[#087f5b]">
                    {formatVolume(h.water_quantity_liters)}
                  </td>
                  <td className="py-2.5">
                    <span className="px-2 py-0.5 rounded bg-[#e5eee6] text-[#123d2a] font-mono text-[10px] uppercase">
                      {h.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
