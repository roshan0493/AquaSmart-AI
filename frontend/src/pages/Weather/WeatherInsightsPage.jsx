import React, { useCallback, useEffect, useState } from 'react';
import {
  CloudRain,
  Thermometer,
  Droplets,
  Wind,
  AlertTriangle,
  Sun,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { weatherService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, LoadingCard } from '../../components/common/DataBadge';
import IndiaLocationSearch from '../../components/common/IndiaLocationSearch';

export default function WeatherInsightsPage() {
  const { forceDemo, farms, t, formatTemp, addToast } = useApp();
  const [farmId, setFarmId] = useState(() => (farms.length > 0 ? String(farms[0].id) : ''));
  const [customLocation, setCustomLocation] = useState('');
  const [weather, setWeather] = useState(null);
  const [isDemoRes, setIsDemoRes] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!farmId && !customLocation && farms.length > 0) setFarmId(String(farms[0].id));
  }, [farms, farmId, customLocation]);

  const loadWeather = useCallback(async () => {
    if (!customLocation && !farmId && farms.length > 0) return;
    setLoading(true);
    try {
      const opts = customLocation
        ? { location: customLocation }
        : { farmId: farmId ? Number(farmId) : null };
      const res = await weatherService.getWeather(opts, forceDemo);
      setWeather(res.weather || null);
      setIsDemoRes(Boolean(res.isDemo));
    } catch {
      addToast(`Could not find weather for "${customLocation}".`, 'error');
    } finally {
      setLoading(false);
    }
  }, [customLocation, farmId, farms.length, forceDemo, addToast]);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  if (loading && !weather) {
    return <LoadingCard label="Loading local weather insights..." />;
  }

  const isLiveApi = weather?.source_type === 'live_api';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="chip">Weather intelligence</span>
            <DataSourceTag
              isDemo={!isLiveApi || isDemoRes}
              label={weather?.source_label}
            />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.weatherTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.weatherSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <IndiaLocationSearch
            activeLocation={customLocation}
            onSelectLocation={(loc) => setCustomLocation(loc)}
            onClear={() => setCustomLocation('')}
          />

          <select
            value={customLocation ? '' : farmId}
            onChange={(e) => {
              setCustomLocation('');
              setFarmId(e.target.value);
            }}
            aria-label="Select farm location"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
          >
            {customLocation && <option value="">Viewing: {customLocation}</option>}
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} · {f.location}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Current Weather Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-[#123d2a] text-white p-5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#c6f35c]">
            Condition
          </div>
          <div className="mt-2 text-xl font-semibold flex items-center gap-2">
            <Sun className="w-5 h-5 text-[#c6f35c]" />
            <span>{weather?.current?.condition}</span>
          </div>
          <div className="text-xs text-[#c5d4ca] mt-2">{weather?.location}</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Temperature</span>
            <Thermometer className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#10291a]">
            {formatTemp(weather?.current?.temperature_c ?? 25)}
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Ambient canopy air</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Humidity</span>
            <Droplets className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#10291a]">
            {weather?.current?.humidity_pct}%
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Relative humidity</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Rain Probability</span>
            <CloudRain className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#087f5b]">
            {weather?.current?.rain_probability_pct}%
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Next 24h precipitation</div>
        </div>

        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <div className="flex items-center justify-between text-[#7a897f]">
            <span className="font-mono text-[10px] uppercase tracking-wider">Wind Speed</span>
            <Wind className="w-4 h-4 text-[#087f5b]" />
          </div>
          <div className="mt-2 text-2xl font-semibold text-[#10291a]">
            {weather?.current?.wind_speed_kmh} km/h
          </div>
          <div className="text-xs text-[#7a897f] mt-1">Evaporation factor</div>
        </div>
      </div>

      {/* Weather-Based Irrigation Advisory + Rain Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#10291a]/10 p-5">
          <h3 className="text-base font-semibold text-[#10291a] mb-1">
            7-Day Rainfall Probability & High Temperature Forecast
          </h3>
          <p className="text-xs text-[#7a897f] mb-4">
            Cycles automatically hold when precipitation probability reaches 60% or higher
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weather?.forecast || []} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis yAxisId="left" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis yAxisId="right" orientation="right" unit="°C" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(16,41,26,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="rain_probability_pct"
                  name="Rain Probability (%)"
                  fill="#087f5b"
                  radius={[6, 6, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="temp_max_c"
                  name="Max Temp (°C)"
                  stroke="#123d2a"
                  strokeWidth={2.2}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl bg-[#e5eee6] border border-[#087f5b]/25 p-5">
            <div className="flex items-center gap-2 text-[#123d2a] font-semibold text-sm">
              <Info className="w-4 h-4 text-[#087f5b]" />
              <span>Weather-Based Irrigation Guidance</span>
            </div>
            <p className="mt-2 text-sm text-[#2c4434] leading-relaxed">
              {weather?.irrigation_advisory}
            </p>
            {(weather?.drought_monitor || weather?.satellite_soil) && (
              <div className="mt-3 pt-3 border-t border-[#10291a]/10 text-xs text-[#123d2a] space-y-1">
                {weather?.drought_monitor && (
                  <div>
                    <strong>India Drought Monitor:</strong>{' '}
                    {weather.drought_monitor.drought_category} (CDI{' '}
                    {weather.drought_monitor.cdi_value} · {weather.drought_monitor.dataset_date})
                  </div>
                )}
                {weather?.satellite_soil && (
                  <div>
                    <strong>NASA POWER Satellite Wetness:</strong> Root{' '}
                    {weather.satellite_soil.root_zone_wetness_pct}% · Surface{' '}
                    {weather.satellite_soil.surface_wetness_pct}%
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
            <h4 className="text-sm font-semibold text-[#10291a] mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Rain Alerts</span>
            </h4>
            {(weather?.rain_alerts || []).length === 0 ? (
              <p className="text-xs text-[#7a897f]">
                No significant rainfall alerts in the next 96 hours.
              </p>
            ) : (
              <div className="space-y-2.5">
                {weather.rain_alerts.map((al) => (
                  <div
                    key={al.date}
                    className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950"
                  >
                    <div className="font-semibold">
                      {al.day} ({al.date}) · {al.probability_pct}% chance
                    </div>
                    <div className="mt-1">{al.message}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7-Day Table */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <h3 className="text-base font-semibold text-[#10291a] mb-3">7-Day Daily Breakdown</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {(weather?.forecast || []).map((day) => (
            <div
              key={day.date}
              className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3.5 text-center"
            >
              <div className="font-mono text-xs font-semibold text-[#10291a]">{day.day}</div>
              <div className="text-[11px] text-[#7a897f]">{day.date.slice(5)}</div>
              <div className="mt-2 text-sm font-semibold text-[#123d2a]">
                {formatTemp(day.temp_max_c)}
              </div>
              <div className="text-xs text-[#7a897f]">Min {formatTemp(day.temp_min_c)}</div>
              <div className="mt-2 inline-block px-2 py-0.5 rounded bg-[#c6f35c]/50 font-mono text-[10px] text-[#10291a]">
                {day.rain_probability_pct}% rain
              </div>
              <div className="text-[11px] text-[#2c4434] mt-1">{day.condition}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
