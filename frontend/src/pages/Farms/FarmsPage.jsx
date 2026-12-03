import React, { useState } from 'react';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Sprout,
  Layers,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { farmService, geoService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, EmptyState } from '../../components/common/DataBadge';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const CROPS = ['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'];

export default function FarmsPage() {
  const { forceDemo, isDemo, farms, refreshFarms, t, formatArea, addToast } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [detailFarm, setDetailFarm] = useState(null);
  const [editingFarm, setEditingFarm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoPreview, setGeoPreview] = useState(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    location: '',
    size_acres: '',
    crop_name: CROPS[0],
    description: '',
  });

  const openCreate = () => {
    setEditingFarm(null);
    setError('');
    setGeoPreview(null);
    setForm({
      name: '',
      location: '',
      size_acres: '10',
      crop_name: CROPS[0],
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (f) => {
    setEditingFarm(f);
    setError('');
    setGeoPreview({
      location: {
        resolved_location: f.location,
        latitude: f.latitude,
        longitude: f.longitude,
        geocode_source: f.geocode_source,
      },
      soil: {
        soil_type: f.soil_type,
        soil_source: f.soil_source,
        clay_pct: f.clay_pct,
        sand_pct: f.sand_pct,
        silt_pct: f.silt_pct,
      },
      drought_monitor: f.drought_status
        ? { drought_category: f.drought_status, cdi_value: f.drought_index }
        : null,
    });
    setForm({
      name: f.name,
      location: f.location,
      size_acres: String(f.size_acres),
      crop_name: f.crop_name,
      description: f.description || '',
    });
    setModalOpen(true);
  };

  const handleLookupLocation = async (locOverride = null) => {
    const loc = (locOverride ?? form.location).trim();
    if (loc.length < 3) return;
    setGeoLoading(true);
    try {
      const res = await geoService.lookup(loc, forceDemo);
      setGeoPreview(res);
    } catch {
      // Backend will still resolve location on save if preview fails
    } finally {
      setGeoLoading(false);
    }
  };

  const handleSyncFarm = async (farm) => {
    setSyncingId(farm.id);
    try {
      await farmService.syncTelemetry(farm.id, forceDemo);
      await refreshFarms();
      addToast(`Synced live soil & weather data for ${farm.location}.`);
    } catch {
      addToast('Failed to sync live location data.', 'error');
    } finally {
      setSyncingId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location.trim() || Number(form.size_acres) <= 0) {
      setError('Farm name, location, and positive size are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        location: form.location.trim(),
        size_acres: Number(form.size_acres),
        crop_name: form.crop_name,
        description: form.description,
      };
      if (editingFarm) {
        await farmService.update(editingFarm.id, payload, forceDemo);
        addToast(`Updated farm "${form.name}" with location-based soil & telemetry.`);
      } else {
        await farmService.create(payload, forceDemo);
        addToast(`Added farm "${form.name}" — soil type & telemetry auto-fetched for ${form.location}.`);
      }
      setModalOpen(false);
      await refreshFarms();
    } catch {
      setError('Could not save farm details.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await farmService.remove(deleteTarget.id, forceDemo);
      addToast(`Deleted farm "${deleteTarget.name}".`, 'info');
      setDeleteTarget(null);
      await refreshFarms();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="chip">Farm registry</span>
            <DataSourceTag isDemo={isDemo} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.farmsTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.farmsSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('actions.addFarm')}</span>
        </button>
      </div>

      {farms.length === 0 ? (
        <EmptyState
          icon={MapPin}
          title="No farms registered yet"
          description="Add your first agricultural plot to auto-detect soil type, drought status, and live telemetry."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium cursor-pointer"
            >
              {t('actions.addFarm')}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {farms.map((farm) => (
            <div
              key={farm.id}
              className="rounded-2xl bg-white border border-[#10291a]/10 p-5 hover:border-[#087f5b]/35 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-[#10291a]">{farm.name}</h3>
                    <p className="text-xs text-[#7a897f] inline-flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-[#087f5b]" />
                      {farm.location}
                      {farm.latitude && farm.longitude ? (
                        <span className="font-mono text-[10px] ml-1">
                          ({Number(farm.latitude).toFixed(2)}°, {Number(farm.longitude).toFixed(2)}°)
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#e5eee6] text-[#123d2a] font-mono text-[10px] uppercase">
                    {farm.crop_name}
                  </span>
                </div>

                <p className="text-sm text-[#2c4434] mt-3 line-clamp-2">
                  {farm.description || 'Managed agricultural irrigation block.'}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-xl bg-[#f6f8f4] p-2.5">
                    <div className="font-mono text-[9px] uppercase text-[#7a897f]">Area</div>
                    <div className="font-semibold text-[#10291a] mt-0.5">
                      {formatArea(farm.size_acres)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#f6f8f4] p-2.5">
                    <div className="font-mono text-[9px] uppercase text-[#7a897f]">
                      Auto Soil Type
                    </div>
                    <div
                      className="font-semibold text-[#10291a] mt-0.5 truncate"
                      title={farm.soil_source || farm.soil_type}
                    >
                      {farm.soil_type}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#f6f8f4] p-2.5">
                    <div className="font-mono text-[9px] uppercase text-[#7a897f]">Moisture</div>
                    <div className="font-semibold text-[#087f5b] mt-0.5">
                      {farm.latest_reading ? `${farm.latest_reading.moisture_pct}%` : '--'}
                    </div>
                  </div>
                </div>

                {(farm.drought_status || farm.soil_source) && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {farm.soil_source && (
                      <span className="px-2 py-0.5 rounded bg-[#f6f8f4] text-[#2c4434] border border-[#10291a]/10">
                        {farm.soil_source}
                      </span>
                    )}
                    {farm.drought_status && (
                      <span className="px-2 py-0.5 rounded bg-[#c6f35c]/40 text-[#10291a]">
                        IDM: {farm.drought_status}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[#10291a]/8 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={syncingId === farm.id}
                  onClick={() => handleSyncFarm(farm)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#087f5b] hover:bg-[#e5eee6] cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingId === farm.id ? 'animate-spin' : ''}`} />
                  <span>Sync Live</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailFarm(farm)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#123d2a] hover:bg-[#e5eee6] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Details</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(farm)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#2c4434] hover:bg-[#e5eee6] cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{t('actions.edit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(farm)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('actions.delete')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Farm Add/Edit Modal — Soil Type is auto-fetched from location */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFarm ? 'Edit Farm Details' : 'Register New Farm'}
        subtitle="Soil type, coordinates, and drought/moisture telemetry are automatically fetched from your location"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">Farm Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Sahyadri Grape & Wheat Plot"
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">
              Location (City / District, State)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                onBlur={() => handleLookupLocation()}
                placeholder="e.g. Pune, Maharashtra or Karnal, Haryana"
                className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
              <button
                type="button"
                disabled={geoLoading || form.location.trim().length < 3}
                onClick={() => handleLookupLocation()}
                className="px-3 py-2 rounded-xl bg-[#e5eee6] text-[#123d2a] text-xs font-medium hover:bg-[#c6f35c] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <Globe className={`w-3.5 h-3.5 ${geoLoading ? 'animate-spin' : ''}`} />
                <span>{geoLoading ? 'Fetching...' : 'Detect Soil'}</span>
              </button>
            </div>
          </div>

          {/* Auto-detected Soil & Satellite Preview Box */}
          <div className="rounded-xl bg-[#e5eee6]/65 border border-[#087f5b]/20 p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between font-semibold text-[#123d2a]">
              <span className="inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#087f5b]" />
                <span>Location-Detected Soil & Geospatial Telemetry</span>
              </span>
              {geoLoading && <span className="font-mono text-[10px] text-[#087f5b]">QUERYING...</span>}
            </div>
            {geoPreview ? (
              <div className="space-y-1 text-[#2c4434]">
                <div>
                  <strong>Detected Soil Type:</strong> {geoPreview.soil?.soil_type}{' '}
                  <span className="text-[11px] text-[#7a897f]">
                    ({geoPreview.soil?.soil_source})
                  </span>
                </div>
                {geoPreview.location?.latitude && (
                  <div>
                    <strong>Coordinates:</strong> {geoPreview.location.latitude}°,{' '}
                    {geoPreview.location.longitude}°{' '}
                    {geoPreview.location.resolved_location
                      ? `(${geoPreview.location.resolved_location})`
                      : ''}
                  </div>
                )}
                {geoPreview.live_soil?.moisture_pct !== undefined &&
                  geoPreview.live_soil?.moisture_pct !== null && (
                    <div>
                      <strong>Live Root-Zone Soil Moisture:</strong>{' '}
                      {geoPreview.live_soil.moisture_pct}% ({geoPreview.live_soil.source})
                    </div>
                  )}
                {geoPreview.drought_monitor && (
                  <div>
                    <strong>India Drought Monitor:</strong>{' '}
                    {geoPreview.drought_monitor.drought_category} (CDI:{' '}
                    {geoPreview.drought_monitor.cdi_value})
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[#2c4434]">
                Enter your village, city, or district above — Soil Type will be fetched automatically
                from ISRIC SoilGrids &amp; ICAR regional datasets without manual input.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Farm Size (Acres)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={form.size_acres}
                onChange={(e) => setForm({ ...form, size_acres: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Selected Crop
              </label>
              <select
                value={form.crop_name}
                onChange={(e) => setForm({ ...form, crop_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              >
                {CROPS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Irrigation manifold, sensor depth, or plot notes..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-[#10291a]/15 text-sm font-medium text-[#2c4434] cursor-pointer"
            >
              {t('actions.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Fetching & Saving...' : t('actions.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Farm Details Modal */}
      <Modal
        open={Boolean(detailFarm)}
        onClose={() => setDetailFarm(null)}
        title={detailFarm?.name || 'Farm Details'}
        subtitle={
          detailFarm
            ? `${detailFarm.location} (${Number(detailFarm.latitude).toFixed(3)}°, ${Number(
                detailFarm.longitude
              ).toFixed(3)}°)`
            : ''
        }
      >
        {detailFarm && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white border border-[#10291a]/10 p-3">
                <div className="font-mono text-[10px] uppercase text-[#7a897f] flex items-center gap-1">
                  <Layers className="w-3 h-3" /> Auto-Detected Soil Type
                </div>
                <div className="font-semibold mt-1">{detailFarm.soil_type}</div>
                {detailFarm.soil_source && (
                  <div className="text-[11px] text-[#7a897f] mt-0.5">{detailFarm.soil_source}</div>
                )}
              </div>
              <div className="rounded-xl bg-white border border-[#10291a]/10 p-3">
                <div className="font-mono text-[10px] uppercase text-[#7a897f] flex items-center gap-1">
                  <Sprout className="w-3 h-3" /> Active Crop
                </div>
                <div className="font-semibold mt-1">{detailFarm.crop_name}</div>
              </div>
              <div className="rounded-xl bg-white border border-[#10291a]/10 p-3">
                <div className="font-mono text-[10px] uppercase text-[#7a897f]">Plot Area</div>
                <div className="font-semibold mt-1">{formatArea(detailFarm.size_acres)}</div>
              </div>
              <div className="rounded-xl bg-white border border-[#10291a]/10 p-3">
                <div className="font-mono text-[10px] uppercase text-[#7a897f]">Latest Moisture</div>
                <div className="font-semibold mt-1 text-[#087f5b]">
                  {detailFarm.latest_reading
                    ? `${detailFarm.latest_reading.moisture_pct}% (${detailFarm.latest_reading.condition})`
                    : 'No reading yet'}
                </div>
              </div>
            </div>

            {(detailFarm.clay_pct !== null || detailFarm.drought_status) && (
              <div className="rounded-xl bg-[#f6f8f4] border border-[#10291a]/10 p-3.5 text-xs space-y-1">
                {detailFarm.clay_pct !== null && detailFarm.clay_pct !== undefined && (
                  <div>
                    <strong>ISRIC SoilGrids Texture (0–5 cm):</strong> Clay {detailFarm.clay_pct}% ·
                    Sand {detailFarm.sand_pct}% · Silt {detailFarm.silt_pct}%
                    {detailFarm.soc_g_kg ? ` · SOC ${detailFarm.soc_g_kg} g/kg` : ''}
                  </div>
                )}
                {detailFarm.drought_status && (
                  <div>
                    <strong>India Drought Monitor:</strong> {detailFarm.drought_status} (CDI{' '}
                    {detailFarm.drought_index})
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl bg-white border border-[#10291a]/10 p-4">
              <div className="font-mono text-[10px] uppercase text-[#7a897f] mb-1">
                Agronomy Notes
              </div>
              <p className="text-[#2c4434]">
                {detailFarm.description || 'No description provided for this farm.'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Farm"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? Associated soil readings and schedules will also be removed.`}
        confirmLabel={t('actions.delete')}
      />
    </div>
  );
}
