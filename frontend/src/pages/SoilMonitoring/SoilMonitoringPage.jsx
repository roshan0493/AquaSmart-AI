import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Thermometer,
  Droplets,
  Wifi,
  RefreshCw,
  Clock,
  Cpu,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { soilService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, LoadingCard } from '../../components/common/DataBadge';
import MoistureGauge from '../../components/charts/MoistureGauge';
import IndiaLocationSearch from '../../components/common/IndiaLocationSearch';

export default function SoilMonitoringPage() {
  const { forceDemo, farms, t, formatTemp, addToast } = useApp();
  const [farmId, setFarmId] = useState(() => (farms.length > 0 ? String(farms[0].id) : ''));
  const [customLocation, setCustomLocation] = useState('');
  const [selectedCrop, setSelectedCrop] = useState('All');
  const [latest, setLatest] = useState(null);
  const [readings, setReadings] = useState([]);
  const [farmContext, setFarmContext] = useState(null);
  const [isDemoRes, setIsDemoRes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    if (!farmId && !customLocation && farms.length > 0) {
      setFarmId(String(farms[0].id));
    }
  }, [farms, farmId, customLocation]);

  const loadReadings = useCallback(async () => {
    if (!customLocation && !farmId) return;
    setLoading(true);
    try {
      const opts = customLocation
        ? { location: customLocation }
        : { farmId: Number(farmId) };
      const res = await soilService.getReadings(opts, forceDemo);
      setLatest(res.latest || null);
      setReadings(res.readings || []);
      setFarmContext(res.farm_context || null);
      setIsDemoRes(Boolean(res.isDemo));
    } catch {
      addToast(`Could not load soil data for "${customLocation}".`, 'error');
    } finally {
      setLoading(false);
    }
  }, [customLocation, farmId, forceDemo, addToast]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  const handleSimulate = async () => {
    if (!farmId) return;
    setSimulating(true);
    try {
      const res = await soilService.simulateReading(Number(farmId), forceDemo);
      if (res.reading) {
        setLatest(res.reading);
        setReadings((prev) => [...prev.slice(-23), res.reading]);
        addToast(
          `Recorded sensor sample: ${res.reading.moisture_pct}% moisture (${res.reading.condition})`,
          'info'
        );
      }
    } catch {
      addToast('Failed to record sensor reading.', 'error');
    } finally {
      setSimulating(false);
    }
  };

  const filteredReadings =
    selectedCrop === 'All'
      ? readings
      : readings.filter((r) => r.crop_name === selectedCrop);

  const chartData = filteredReadings.map((r) => ({
    ...r,
    timeLabel: r.recorded_at?.slice(11, 16) || r.recorded_at,
  }));

  if (loading && !latest) {
    return <LoadingCard label="Loading soil telemetry..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="chip">Soil telemetry</span>
            <DataSourceTag isDemo={isDemoRes || forceDemo} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.soilTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.soilSubtitle')}</p>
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
            aria-label="Select farm"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
          >
            {customLocation && <option value="">Viewing: {customLocation}</option>}
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.crop_name})
              </option>
            ))}
          </select>

          <select
            value={selectedCrop}
            onChange={(e) => setSelectedCrop(e.target.value)}
            aria-label="Filter by crop"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
          >
            <option value="All">All Crops</option>
            {['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={simulating || Boolean(customLocation)}
            onClick={handleSimulate}
            title={customLocation ? 'Select a saved farm to simulate a sensor sample' : undefined}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${simulating ? 'animate-spin' : ''}`} />
            <span>{t('actions.simulateReading')}</span>
          </button>
        </div>
      </div>

      {/* Location-Grounded Satellite & Soil Intelligence Bar */}
      {farmContext && (
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-[#10291a]">
              {farmContext.location} ({Number(farmContext.latitude).toFixed(3)}°,{' '}
              {Number(farmContext.longitude).toFixed(3)}°)
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#e5eee6] text-[#123d2a] font-medium">
              Soil: {farmContext.soil_type}
              {farmContext.soil_source ? ` · ${farmContext.soil_source}` : ''}
            </span>
            {farmContext.satellite_soil && (
              <span className="px-2.5 py-1 rounded-lg bg-[#f6f8f4] border border-[#10291a]/10 text-[#2c4434]">
                NASA Satellite Root Wetness: {farmContext.satellite_soil.root_zone_wetness_pct}%
              </span>
            )}
            {farmContext.drought_monitor && (
              <span className="px-2.5 py-1 rounded-lg bg-[#c6f35c]/45 text-[#10291a] font-medium">
                India Drought Monitor: {farmContext.drought_monitor.drought_category} (CDI{' '}
                {farmContext.drought_monitor.cdi_value})
              </span>
            )}
          </div>
          {latest?.reading_source && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
              Feed: {latest.reading_source}
            </span>
          )}
        </div>
      )}

      {/* Gauge + Live Sensor Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-6 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between mb-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
              Root-Zone Gauge
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#087f5b]">
              <Wifi className="w-3.5 h-3.5" />
              {latest?.connection_status || 'online'}
            </span>
          </div>

          <MoistureGauge
            value={latest?.moisture_pct ?? 0}
            condition={latest?.condition || 'normal'}
            cropName={latest?.crop_name}
          />

          <div className="w-full pt-3 border-t border-[#10291a]/10 flex items-center justify-between text-xs text-[#7a897f]">
            <span className="inline-flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-[#087f5b]" />
              {latest?.sensor_id || 'AQ-SNS-101'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {latest?.recorded_at?.replace('T', ' ') || '--'}
            </span>
          </div>
        </div>

        {/* Historical Soil Moisture Chart */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#10291a]/10 p-6 flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
            <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#e5eee6] text-[#087f5b] flex items-center justify-center">
                <Thermometer className="w-4 h-4" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-[#7a897f]">Soil Temp</div>
                <div className="text-lg font-semibold text-[#10291a]">
                  {formatTemp(latest?.temperature_c ?? 25)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#e5eee6] text-[#123d2a] flex items-center justify-center">
                <Droplets className="w-4 h-4" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-[#7a897f]">Humidity</div>
                <div className="text-lg font-semibold text-[#10291a]">
                  {latest?.humidity_pct ?? 60}% RH
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 p-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#c6f35c]/50 text-[#10291a] flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </div>
              <div>
                <div className="font-mono text-[10px] uppercase text-[#7a897f]">Condition</div>
                <div className="text-lg font-semibold capitalize text-[#10291a]">
                  {latest?.condition || 'normal'}
                </div>
              </div>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-[#10291a] mb-3">
            Historical Soil Moisture & Temperature Curve
          </h3>
          <div className="flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5eee6" />
                <XAxis dataKey="timeLabel" tick={{ fontSize: 11, fill: '#7a897f' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#7a897f' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid rgba(16,41,26,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="moisture_pct"
                  name="Moisture (%)"
                  stroke="#087f5b"
                  strokeWidth={2.4}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="temperature_c"
                  name="Temp (°C)"
                  stroke="#38a169"
                  strokeDasharray="4 4"
                  strokeWidth={1.8}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Latest Sensor Readings Table */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <h3 className="text-base font-semibold text-[#10291a] mb-3">Latest Sensor Readings</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#10291a]/10 font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
                <th className="py-2.5 pr-4">Sensor ID</th>
                <th className="py-2.5 pr-4">Farm</th>
                <th className="py-2.5 pr-4">Crop</th>
                <th className="py-2.5 pr-4">Moisture</th>
                <th className="py-2.5 pr-4">Temp</th>
                <th className="py-2.5 pr-4">Humidity</th>
                <th className="py-2.5 pr-4">Condition</th>
                <th className="py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#10291a]/8">
              {[...filteredReadings]
                .reverse()
                .slice(0, 10)
                .map((r) => (
                  <tr key={r.id} className="hover:bg-[#f6f8f4]">
                    <td className="py-2.5 pr-4 font-mono text-xs">{r.sensor_id}</td>
                    <td className="py-2.5 pr-4 font-medium">{r.farm_name}</td>
                    <td className="py-2.5 pr-4">{r.crop_name}</td>
                    <td className="py-2.5 pr-4 font-semibold">{r.moisture_pct}%</td>
                    <td className="py-2.5 pr-4">{formatTemp(r.temperature_c)}</td>
                    <td className="py-2.5 pr-4">{r.humidity_pct}%</td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                          r.condition === 'critical'
                            ? 'bg-red-100 text-red-800'
                            : r.condition === 'warning'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-[#e5eee6] text-[#123d2a]'
                        }`}
                      >
                        {r.condition}
                      </span>
                    </td>
                    <td className="py-2.5 text-xs text-[#7a897f]">{r.recorded_at?.replace('T', ' ')}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
