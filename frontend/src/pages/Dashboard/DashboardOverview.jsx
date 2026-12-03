import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Droplets,
  Thermometer,
  Waves,
  Sparkles,
  CalendarClock,
  ArrowUpRight,
  CloudRain,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { dashboardService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, LoadingCard } from '../../components/common/DataBadge';
import RecommendationPanel from '../../components/dashboard/RecommendationPanel';

export default function DashboardOverview() {
  const { forceDemo, farms, t, formatTemp, formatVolume } = useApp();
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await dashboardService.getOverview(
        selectedFarmId ? Number(selectedFarmId) : null,
        forceDemo
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [selectedFarmId, forceDemo]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (loading && !data) {
    return <LoadingCard label="Fetching farm irrigation overview..." />;
  }

  const kpis = data?.kpis || {};
  const weather = data?.weather_summary;

  const statCards = [
    {
      label: t('kpis.totalFarms'),
      value: kpis.total_farms ?? 0,
      sub: `${kpis.total_acres ?? 0} total acres`,
      trend: 'Active plots',
      icon: MapPin,
      accent: 'bg-[#e5eee6] text-[#123d2a]',
    },
    {
      label: t('kpis.soilMoisture'),
      value: `${kpis.avg_soil_moisture_pct ?? 0}%`,
      sub: 'Volumetric root-zone avg',
      trend: kpis.avg_soil_moisture_pct < 38 ? 'Needs attention' : 'In target range',
      icon: Droplets,
      accent: 'bg-[#c6f35c]/45 text-[#10291a]',
    },
    {
      label: t('kpis.temperature'),
      value: formatTemp(kpis.temperature_c ?? 25),
      sub: weather?.current?.condition || 'Ambient field temp',
      trend: weather?.source_type === 'live_api' ? 'Live weather' : 'Simulated',
      icon: Thermometer,
      accent: 'bg-[#e5eee6] text-[#087f5b]',
    },
    {
      label: t('kpis.waterUsed'),
      value: formatVolume(kpis.water_used_liters ?? 0),
      sub: '30-day smart consumption',
      trend: 'Metered cycles',
      icon: Waves,
      accent: 'bg-[#e5eee6] text-[#123d2a]',
    },
    {
      label: t('kpis.waterSaved'),
      value: formatVolume(kpis.water_saved_liters ?? 0),
      sub: `${kpis.water_efficiency_pct ?? 0}% vs traditional`,
      trend: `+${kpis.water_efficiency_pct ?? 0}% efficient`,
      icon: Sparkles,
      accent: 'bg-[#123d2a] text-[#c6f35c]',
    },
    {
      label: t('kpis.nextIrrigation'),
      value: kpis.next_irrigation ? kpis.next_irrigation.datetime : 'None queued',
      sub: kpis.next_irrigation
        ? `${kpis.next_irrigation.farm_name} · ${kpis.next_irrigation.duration_minutes}m`
        : 'All plots optimal',
      trend: kpis.next_irrigation ? kpis.next_irrigation.crop_name : 'Standby',
      icon: CalendarClock,
      accent: 'bg-[#e5eee6] text-[#123d2a]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header + Farm Filter */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <span className="chip">Overview</span>
            <DataSourceTag isDemo={Boolean(data?.isDemo)} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.dashboardTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.dashboardSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedFarmId}
            onChange={(e) => setSelectedFarmId(e.target.value)}
            aria-label="Filter dashboard by farm"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm text-[#10291a] focus:outline-none focus:ring-2 focus:ring-[#087f5b]/30"
          >
            <option value="">{t('actions.filterAllFarms')}</option>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.crop_name})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Six Primary Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="group rounded-2xl bg-white border border-[#10291a]/10 p-5 hover:border-[#087f5b]/35 hover:-translate-y-0.5 transition-all duration-200 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.13em] text-[#7a897f]">
                    {card.label}
                  </span>
                  <div className="mt-2 text-2xl font-semibold tracking-tight text-[#10291a]">
                    {card.value}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4 pt-3 border-t border-[#10291a]/8 flex items-center justify-between text-xs">
                <span className="text-[#2c4434]">{card.sub}</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#087f5b]">
                  <TrendingUp className="w-3 h-3" />
                  {card.trend}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* AI / Rule-Based Recommendation Panel */}
      <RecommendationPanel recommendation={data?.recommendation} />

      {/* Soil Trends Chart + Weather Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#10291a]">Soil Moisture Trends (24h)</h3>
              <p className="text-xs text-[#7a897f]">Root-zone volumetric moisture % over recent sensor intervals</p>
            </div>
            <Link
              to="/dashboard/soil"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#087f5b] hover:underline"
            >
              <span>Inspect Sensors</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data?.soil_trends || []} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="soilGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#087f5b" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#c6f35c" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
                <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#7a897f' }} unit="%" />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(16,41,26,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="moisture_pct"
                  name="Soil Moisture (%)"
                  stroke="#087f5b"
                  strokeWidth={2.2}
                  fill="url(#soilGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weather Summary Card */}
        <div className="rounded-2xl bg-[#123d2a] text-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="chip">Weather summary</span>
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#c6f35c]">
                {weather?.source_type === 'live_api' ? 'Open-Meteo Live' : 'Simulated'}
              </span>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <div className="text-4xl font-semibold tracking-tight">
                  {formatTemp(weather?.current?.temperature_c ?? 25)}
                </div>
                <div className="text-sm text-[#c5d4ca] mt-1">
                  {weather?.current?.condition} · {weather?.location}
                </div>
              </div>
              <CloudRain className="w-10 h-10 text-[#c6f35c]" />
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/8 p-2.5">
                <div className="font-mono text-[9px] uppercase text-[#a5b8ac]">Humidity</div>
                <div className="text-sm font-semibold mt-0.5">{weather?.current?.humidity_pct}%</div>
              </div>
              <div className="rounded-xl bg-white/8 p-2.5">
                <div className="font-mono text-[9px] uppercase text-[#a5b8ac]">Rain Prob</div>
                <div className="text-sm font-semibold mt-0.5 text-[#c6f35c]">
                  {weather?.current?.rain_probability_pct}%
                </div>
              </div>
              <div className="rounded-xl bg-white/8 p-2.5">
                <div className="font-mono text-[9px] uppercase text-[#a5b8ac]">Wind</div>
                <div className="text-sm font-semibold mt-0.5">
                  {weather?.current?.wind_speed_kmh} km/h
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/dashboard/weather"
            className="mt-5 inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[#c6f35c] text-[#10291a] text-xs font-semibold hover:bg-[#a9dd3a] transition-colors"
          >
            <span>Open 7-Day Weather Insights</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* Upcoming Schedules + Recent Activity + Farm Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#10291a]">Upcoming Irrigation Schedules</h3>
            <Link
              to="/dashboard/irrigation"
              className="text-xs font-medium text-[#087f5b] hover:underline"
            >
              Manage Calendar →
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.upcoming_schedules || []).length === 0 ? (
              <p className="text-sm text-[#7a897f] py-4">No upcoming irrigation schedules queued.</p>
            ) : (
              data.upcoming_schedules.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#f6f8f4] border border-[#10291a]/8"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#10291a]">
                      {s.farm_name} · {s.crop_name}
                    </div>
                    <div className="text-xs text-[#7a897f]">
                      {s.scheduled_date} at {s.scheduled_time} · {s.duration_minutes} min ({formatVolume(s.water_quantity_liters)})
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#c6f35c]/45 text-[#10291a] font-mono text-[10px] uppercase">
                    {s.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#10291a]">Recent Irrigation Activity</h3>
            <Link
              to="/dashboard/analytics"
              className="text-xs font-medium text-[#087f5b] hover:underline"
            >
              Water Analytics →
            </Link>
          </div>
          <div className="space-y-2.5">
            {(data?.recent_activity || []).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between p-3 rounded-xl bg-[#f6f8f4] border border-[#10291a]/8"
              >
                <div>
                  <div className="text-sm font-medium text-[#10291a]">
                    {act.farm_name} ({act.crop_name})
                  </div>
                  <div className="text-xs text-[#7a897f]">
                    {act.scheduled_date} · {act.notes || act.source}
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md font-mono text-[10px] uppercase ${
                    act.status === 'Completed'
                      ? 'bg-[#e5eee6] text-[#123d2a]'
                      : act.status === 'Cancelled'
                      ? 'bg-red-100 text-red-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {act.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Farm Performance Overview Table */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-semibold text-[#10291a]">Farm Performance Overview</h3>
            <p className="text-xs text-[#7a897f]">Comparison across all managed agricultural plots</p>
          </div>
          <Link to="/dashboard/farms" className="text-xs font-medium text-[#087f5b] hover:underline">
            Manage Farms →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#10291a]/10 font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
                <th className="py-2.5 pr-4">Farm</th>
                <th className="py-2.5 pr-4">Crop</th>
                <th className="py-2.5 pr-4">Moisture</th>
                <th className="py-2.5 pr-4">Condition</th>
                <th className="py-2.5 pr-4">Water Saved</th>
                <th className="py-2.5">Efficiency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#10291a]/8">
              {(data?.farm_performance || []).map((fp) => (
                <tr key={fp.id} className="hover:bg-[#f6f8f4]">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-[#10291a]">{fp.name}</div>
                    <div className="text-xs text-[#7a897f]">{fp.location}</div>
                  </td>
                  <td className="py-3 pr-4 text-[#2c4434]">{fp.crop_name}</td>
                  <td className="py-3 pr-4 font-semibold">{fp.moisture_pct}%</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                        fp.condition === 'critical'
                          ? 'bg-red-100 text-red-800'
                          : fp.condition === 'warning'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-[#e5eee6] text-[#123d2a]'
                      }`}
                    >
                      {fp.condition}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-[#087f5b] font-medium">
                    {formatVolume(fp.water_saved_liters)}
                  </td>
                  <td className="py-3 font-semibold">{fp.efficiency_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
