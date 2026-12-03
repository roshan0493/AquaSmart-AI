import { apiClient } from './client';
import {
  classifyCondition,
  demoStore,
  getDemoKrishiMitraReply,
  getDemoRecommendation,
  getDemoWeather,
} from './demoData';

async function withFallback(forceDemo, apiCall, demoCall) {
  if (forceDemo) {
    return { ...(await demoCall()), isDemo: true };
  }
  try {
    const data = await apiCall();
    return { ...data, isDemo: false };
  } catch (err) {
    if (err.isNetworkError || err.code === 'ECONNABORTED' || !err.response) {
      return { ...(await demoCall()), isDemo: true, fallbackReason: err.friendlyMessage };
    }
    throw err;
  }
}

export const healthService = {
  check: async () => {
    const res = await apiClient.get('/health', { timeout: 3000 });
    return res.data;
  },
};

export const dashboardService = {
  getOverview: (farmId = null, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => {
        const res = await apiClient.get('/dashboard/overview', {
          params: farmId ? { farm_id: farmId } : {},
        });
        return res.data;
      },
      () => {
        const farms = demoStore.farms;
        const target = farms.find((f) => f.id === Number(farmId)) || farms[0];
        const scopedLogs = demoStore.waterLogs.filter(
          (w) => !farmId || w.farm_id === Number(farmId)
        );
        const used = scopedLogs.reduce((s, x) => s + x.smart_liters, 0);
        const trad = scopedLogs.reduce((s, x) => s + x.traditional_liters, 0);
        const saved = Math.max(0, trad - used);
        const latestPerFarm = farms.map((f) => {
          const rs = demoStore.soilReadings.filter((r) => r.farm_id === f.id);
          return rs[rs.length - 1];
        });
        const scopedLatest = latestPerFarm.filter((r) => !farmId || r.farm_id === Number(farmId));
        const avgMoisture = Number(
          (
            scopedLatest.reduce((s, r) => s + (r?.moisture_pct || 40), 0) /
            Math.max(1, scopedLatest.length)
          ).toFixed(1)
        );
        const weather = getDemoWeather(target?.id);
        const upcoming = demoStore.schedules.filter(
          (s) => s.status === 'Upcoming' && (!farmId || s.farm_id === Number(farmId))
        );
        const nextSched = upcoming[0] || null;
        const trends = demoStore.soilReadings
          .filter((r) => r.farm_id === (target?.id || 1))
          .slice(-24)
          .map((r) => ({
            time: r.recorded_at.slice(11, 16),
            recorded_at: r.recorded_at,
            moisture_pct: r.moisture_pct,
            temperature_c: r.temperature_c,
          }));

        return {
          data_source: 'demo_simulated',
          kpis: {
            total_farms: farms.length,
            total_acres: Number(farms.reduce((s, f) => s + f.size_acres, 0).toFixed(1)),
            avg_soil_moisture_pct: avgMoisture,
            temperature_c: weather.current.temperature_c,
            water_used_liters: used,
            water_saved_liters: saved,
            water_efficiency_pct: trad > 0 ? Number(((saved / trad) * 100).toFixed(1)) : 0,
            next_irrigation: nextSched
              ? {
                  datetime: `${nextSched.scheduled_date} ${nextSched.scheduled_time}`,
                  farm_name: nextSched.farm_name,
                  crop_name: nextSched.crop_name,
                  duration_minutes: nextSched.duration_minutes,
                }
              : null,
          },
          soil_trends: trends,
          recent_activity: demoStore.schedules
            .filter((s) => !farmId || s.farm_id === Number(farmId))
            .slice(0, 6),
          upcoming_schedules: upcoming.slice(0, 5),
          weather_summary: weather,
          recommendation: getDemoRecommendation(target?.id),
          farm_performance: farms.map((f) => {
            const rs = demoStore.soilReadings.filter((r) => r.farm_id === f.id);
            const last = rs[rs.length - 1];
            const logs = demoStore.waterLogs.filter((w) => w.farm_id === f.id);
            const u = logs.reduce((s, x) => s + x.smart_liters, 0);
            const tr = logs.reduce((s, x) => s + x.traditional_liters, 0);
            return {
              id: f.id,
              name: f.name,
              location: f.location,
              crop_name: f.crop_name,
              size_acres: f.size_acres,
              moisture_pct: last?.moisture_pct || 42,
              condition: last?.condition || 'normal',
              water_saved_liters: Math.max(0, tr - u),
              efficiency_pct: tr > 0 ? Number((((tr - u) / tr) * 100).toFixed(1)) : 0,
            };
          }),
        };
      }
    ),
};

export const farmService = {
  list: (forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/farms')).data,
      () => ({
        farms: demoStore.farms.map((f) => {
          const rs = demoStore.soilReadings.filter((r) => r.farm_id === f.id);
          return { ...f, latest_reading: rs[rs.length - 1] || null };
        }),
      })
    ),
  create: (payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post('/farms', payload)).data,
      () => {
        const id = demoStore.nextId++;
        const farm = {
          id,
          name: payload.name,
          location: payload.location,
          size_acres: Number(payload.size_acres),
          soil_type: payload.soil_type,
          crop_name: payload.crop_name,
          description: payload.description || '',
          latitude: 30.901,
          longitude: 75.8573,
          created_at: new Date().toISOString(),
        };
        demoStore.farms.unshift(farm);
        demoStore.soilReadings.push({
          id: demoStore.nextId++,
          sensor_id: `DEMO-SNS-${100 + id}`,
          farm_id: id,
          farm_name: farm.name,
          crop_name: farm.crop_name,
          moisture_pct: 41.5,
          temperature_c: 25.4,
          humidity_pct: 59,
          condition: classifyCondition(41.5, farm.crop_name),
          connection_status: 'online',
          recorded_at: new Date().toISOString().slice(0, 16),
        });
        return { farm };
      }
    ),
  update: (id, payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.put(`/farms/${id}`, payload)).data,
      () => {
        const idx = demoStore.farms.findIndex((f) => f.id === Number(id));
        if (idx >= 0) {
          demoStore.farms[idx] = { ...demoStore.farms[idx], ...payload, size_acres: Number(payload.size_acres) };
          return { farm: demoStore.farms[idx] };
        }
        return { farm: null };
      }
    ),
  remove: (id, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.delete(`/farms/${id}`)).data,
      () => {
        demoStore.farms = demoStore.farms.filter((f) => f.id !== Number(id));
        return { deleted: true, id };
      }
    ),
  syncTelemetry: (id, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post(`/farms/${id}/sync-telemetry`)).data,
      () => ({ farm: demoStore.farms.find((f) => f.id === Number(id)) || null })
    ),
};

export const geoService = {
  suggest: (q, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/geo/suggest', { params: { q } })).data,
      () => ({ suggestions: [] })
    ),
  lookup: (location, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () =>
        (await apiClient.get('/geo/lookup', { params: { location } })).data,
      () => ({
        location: {
          resolved_location: location,
          latitude: 30.901,
          longitude: 75.8573,
          geocode_source: 'Demo Fallback',
        },
        soil: {
          soil_type: 'Alluvial Loam',
          soil_source: 'Demo Fallback',
        },
        drought_monitor: null,
        live_soil: null,
      })
    ),
};

export const cropService = {
  list: (forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/crops')).data,
      () => ({ crops: [...demoStore.crops] })
    ),
  create: (payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post('/crops', payload)).data,
      () => {
        const farm = demoStore.farms.find((f) => f.id === Number(payload.farm_id));
        const crop = {
          id: demoStore.nextId++,
          ...payload,
          farm_id: payload.farm_id ? Number(payload.farm_id) : null,
          farm_name: farm ? farm.name : null,
          water_requirement_mm: Number(payload.water_requirement_mm || 450),
          optimal_moisture_min: Number(payload.optimal_moisture_min || 36),
          optimal_moisture_max: Number(payload.optimal_moisture_max || 64),
          is_custom: ['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'].includes(payload.name) ? 0 : 1,
        };
        demoStore.crops.unshift(crop);
        return { crop };
      }
    ),
  update: (id, payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.put(`/crops/${id}`, payload)).data,
      () => {
        const idx = demoStore.crops.findIndex((c) => c.id === Number(id));
        const farm = demoStore.farms.find((f) => f.id === Number(payload.farm_id));
        if (idx >= 0) {
          demoStore.crops[idx] = {
            ...demoStore.crops[idx],
            ...payload,
            farm_name: farm ? farm.name : demoStore.crops[idx].farm_name,
          };
          return { crop: demoStore.crops[idx] };
        }
        return { crop: null };
      }
    ),
  remove: (id, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.delete(`/crops/${id}`)).data,
      () => {
        demoStore.crops = demoStore.crops.filter((c) => c.id !== Number(id));
        return { deleted: true, id };
      }
    ),
};

export const soilService = {
  getReadings: (farmIdOrOpts = null, forceDemo = false) => {
    const opts =
      farmIdOrOpts && typeof farmIdOrOpts === 'object'
        ? farmIdOrOpts
        : { farmId: farmIdOrOpts };
    const params = {};
    if (opts.location) params.location = opts.location;
    else if (opts.farmId) params.farm_id = opts.farmId;

    return withFallback(
      forceDemo,
      async () => (await apiClient.get('/soil/readings', { params })).data,
      () => {
        const filtered = demoStore.soilReadings.filter(
          (r) => !opts.farmId || r.farm_id === Number(opts.farmId)
        );
        const sliced = filtered.slice(-24);
        return { latest: sliced[sliced.length - 1] || null, readings: sliced };
      }
    );
  },
  simulateReading: (farmId, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post('/soil/readings', { farm_id: farmId, simulate: true })).data,
      () => {
        const farm = demoStore.farms.find((f) => f.id === Number(farmId)) || demoStore.farms[0];
        const prevList = demoStore.soilReadings.filter((r) => r.farm_id === farm.id);
        const prev = prevList[prevList.length - 1];
        const m = Number(
          Math.max(18, Math.min(86, (prev?.moisture_pct || 42) + (Math.random() * 6 - 3))).toFixed(1)
        );
        const t = Number(
          Math.max(14, Math.min(40, (prev?.temperature_c || 25) + (Math.random() * 2 - 1))).toFixed(1)
        );
        const h = Number(
          Math.max(30, Math.min(92, (prev?.humidity_pct || 60) + (Math.random() * 4 - 2))).toFixed(1)
        );
        const reading = {
          id: demoStore.nextId++,
          sensor_id: prev?.sensor_id || `DEMO-SNS-${100 + farm.id}`,
          farm_id: farm.id,
          farm_name: farm.name,
          crop_name: farm.crop_name,
          moisture_pct: m,
          temperature_c: t,
          humidity_pct: h,
          condition: classifyCondition(m, farm.crop_name),
          connection_status: 'online',
          recorded_at: new Date().toISOString().slice(0, 16),
        };
        demoStore.soilReadings.push(reading);
        return { reading };
      }
    ),
};

export const irrigationService = {
  getRecommendation: (farmId = null, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () =>
        (
          await apiClient.get('/irrigation/recommendation', {
            params: farmId ? { farm_id: farmId } : {},
          })
        ).data,
      () => ({ recommendation: getDemoRecommendation(farmId) })
    ),
  listSchedules: (filters = {}, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/irrigation/schedules', { params: filters })).data,
      () => ({
        schedules: demoStore.schedules.filter((s) => {
          if (filters.farm_id && s.farm_id !== Number(filters.farm_id)) return false;
          if (filters.status && filters.status !== 'All' && s.status !== filters.status) return false;
          return true;
        }),
      })
    ),
  createSchedule: (payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post('/irrigation/schedules', payload)).data,
      () => {
        const farm = demoStore.farms.find((f) => f.id === Number(payload.farm_id));
        const schedule = {
          id: demoStore.nextId++,
          ...payload,
          farm_id: Number(payload.farm_id),
          farm_name: farm?.name || 'Demo Farm',
          duration_minutes: Number(payload.duration_minutes),
          water_quantity_liters: Number(
            payload.water_quantity_liters || Number(payload.duration_minutes) * 160
          ),
          status: payload.status || 'Upcoming',
          source: payload.source || 'Manual',
        };
        demoStore.schedules.unshift(schedule);
        return { schedule };
      }
    ),
  updateSchedule: (id, payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.put(`/irrigation/schedules/${id}`, payload)).data,
      () => {
        const idx = demoStore.schedules.findIndex((s) => s.id === Number(id));
        const farm = demoStore.farms.find((f) => f.id === Number(payload.farm_id));
        if (idx >= 0) {
          demoStore.schedules[idx] = {
            ...demoStore.schedules[idx],
            ...payload,
            farm_name: farm?.name || demoStore.schedules[idx].farm_name,
          };
          return { schedule: demoStore.schedules[idx] };
        }
        return { schedule: null };
      }
    ),
  deleteSchedule: (id, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.delete(`/irrigation/schedules/${id}`)).data,
      () => {
        demoStore.schedules = demoStore.schedules.filter((s) => s.id !== Number(id));
        return { deleted: true, id };
      }
    ),
};

export const weatherService = {
  getWeather: (farmIdOrOpts = null, forceDemo = false) => {
    const opts =
      farmIdOrOpts && typeof farmIdOrOpts === 'object'
        ? farmIdOrOpts
        : { farmId: farmIdOrOpts };
    const params = {};
    if (opts.location) params.location = opts.location;
    else if (opts.farmId) params.farm_id = opts.farmId;

    return withFallback(
      forceDemo,
      async () => (await apiClient.get('/weather', { params })).data,
      () => ({ weather: getDemoWeather(opts.farmId) })
    );
  },
};

export const analyticsService = {
  getWaterAnalytics: (params = {}, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/analytics/water', { params })).data,
      () => {
        const days = params.range === '7d' ? 7 : params.range === '90d' ? 90 : 30;
        const byDate = {};
        demoStore.waterLogs
          .filter((l) => !params.farm_id || l.farm_id === Number(params.farm_id))
          .forEach((l) => {
            if (!byDate[l.log_date]) {
              byDate[l.log_date] = {
                log_date: l.log_date,
                smart_liters: 0,
                traditional_liters: 0,
                duration_minutes: 0,
              };
            }
            byDate[l.log_date].smart_liters += l.smart_liters;
            byDate[l.log_date].traditional_liters += l.traditional_liters;
            byDate[l.log_date].duration_minutes += l.duration_minutes;
          });
        const daily = Object.values(byDate)
          .sort((a, b) => a.log_date.localeCompare(b.log_date))
          .slice(-days);
        const totalSmart = daily.reduce((s, d) => s + d.smart_liters, 0);
        const totalTrad = daily.reduce((s, d) => s + d.traditional_liters, 0);
        const saved = Math.max(0, totalTrad - totalSmart);
        const weekly = [];
        for (let i = 0; i < daily.length; i += 7) {
          const chunk = daily.slice(i, i + 7);
          weekly.push({
            week: `W${Math.floor(i / 7) + 1}`,
            smart_liters: chunk.reduce((s, c) => s + c.smart_liters, 0),
            traditional_liters: chunk.reduce((s, c) => s + c.traditional_liters, 0),
          });
        }
        return {
          summary: {
            smart_liters: totalSmart,
            traditional_liters: totalTrad,
            saved_liters: saved,
            efficiency_pct: totalTrad > 0 ? Number(((saved / totalTrad) * 100).toFixed(1)) : 0,
            daily_avg_liters: Math.round(totalSmart / Math.max(1, daily.length)),
          },
          daily,
          weekly,
          history: demoStore.schedules.slice(0, 8),
        };
      }
    ),
};

export const settingsService = {
  get: (forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.get('/settings')).data,
      () => ({ settings: { ...demoStore.settings } })
    ),
  update: (payload, forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.put('/settings', payload)).data,
      () => {
        demoStore.settings = { ...demoStore.settings, ...payload };
        return { settings: { ...demoStore.settings } };
      }
    ),
};

export const aiService = {
  chat: (message, language = 'auto', forceDemo = false) =>
    withFallback(
      forceDemo,
      async () => (await apiClient.post('/ai/chat', { message, language })).data,
      () => getDemoKrishiMitraReply(message, language)
    ),
};
