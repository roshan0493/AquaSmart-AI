import React, { useState } from 'react';
import { MapPin, Plus, Edit2, Trash2, Eye, Sprout, Layers } from 'lucide-react';
import { farmService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, EmptyState } from '../../components/common/DataBadge';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const SOIL_TYPES = [
  'Alluvial Loam',
  'Clay Loam',
  'Red Sandy Loam',
  'Black Cotton Soil',
  'Silty Loam',
];

const CROPS = ['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'];

export default function FarmsPage() {
  const { forceDemo, isDemo, farms, refreshFarms, t, formatArea, addToast } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [detailFarm, setDetailFarm] = useState(null);
  const [editingFarm, setEditingFarm] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    location: '',
    size_acres: '',
    soil_type: SOIL_TYPES[0],
    crop_name: CROPS[0],
    description: '',
  });

  const openCreate = () => {
    setEditingFarm(null);
    setError('');
    setForm({
      name: '',
      location: '',
      size_acres: '10',
      soil_type: SOIL_TYPES[0],
      crop_name: CROPS[0],
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (f) => {
    setEditingFarm(f);
    setError('');
    setForm({
      name: f.name,
      location: f.location,
      size_acres: String(f.size_acres),
      soil_type: f.soil_type,
      crop_name: f.crop_name,
      description: f.description || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.location.trim() || Number(form.size_acres) <= 0) {
      setError('Farm name, location, and positive size are required.');
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, size_acres: Number(form.size_acres) };
      if (editingFarm) {
        await farmService.update(editingFarm.id, payload, forceDemo);
        addToast(`Updated farm "${form.name}".`);
      } else {
        await farmService.create(payload, forceDemo);
        addToast(`Added farm "${form.name}".`);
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
          description="Add your first agricultural plot to attach soil sensors and schedule irrigation."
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
                    <div className="font-mono text-[9px] uppercase text-[#7a897f]">Soil Type</div>
                    <div className="font-semibold text-[#10291a] mt-0.5 truncate">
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
              </div>

              <div className="mt-4 pt-3 border-t border-[#10291a]/8 flex items-center justify-end gap-2">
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

      {/* Farm Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingFarm ? 'Edit Farm Details' : 'Register New Farm'}
        subtitle="Enter plot dimensions, soil classification, and primary crop"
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
              placeholder="e.g. GreenValley East Block"
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="City, Region"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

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
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Soil Type</label>
              <select
                value={form.soil_type}
                onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              >
                {SOIL_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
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
              placeholder="Irrigation manifold, sensor depth, or soil notes..."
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
              {saving ? 'Saving...' : t('actions.save')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Farm Details Modal */}
      <Modal
        open={Boolean(detailFarm)}
        onClose={() => setDetailFarm(null)}
        title={detailFarm?.name || 'Farm Details'}
        subtitle={detailFarm?.location}
      >
        {detailFarm && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-white border border-[#10291a]/10 p-3">
                <div className="font-mono text-[10px] uppercase text-[#7a897f] flex items-center gap-1">
                  <Layers className="w-3 h-3" /> Soil Type
                </div>
                <div className="font-semibold mt-1">{detailFarm.soil_type}</div>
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
