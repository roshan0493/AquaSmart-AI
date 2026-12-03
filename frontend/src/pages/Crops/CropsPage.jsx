import React, { useCallback, useEffect, useState } from 'react';
import { Sprout, Plus, Edit2, Trash2, Droplets } from 'lucide-react';
import { cropService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, EmptyState, LoadingCard } from '../../components/common/DataBadge';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const PRESET_CROPS = ['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize', 'Custom'];

export default function CropsPage() {
  const { forceDemo, farms, t, addToast } = useApp();
  const [crops, setCrops] = useState([]);
  const [isDemoRes, setIsDemoRes] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filterPreset, setFilterPreset] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    preset: 'Wheat',
    name: 'Wheat',
    crop_type: 'Cereal',
    growth_stage: 'Vegetative',
    water_requirement_mm: 450,
    optimal_moisture_min: 35,
    optimal_moisture_max: 60,
    farm_id: '',
    irrigation_status: 'Optimal',
  });

  const loadCrops = useCallback(async () => {
    setLoading(true);
    try {
      const res = await cropService.list(forceDemo);
      setCrops(res.crops || []);
      setIsDemoRes(Boolean(res.isDemo));
    } finally {
      setLoading(false);
    }
  }, [forceDemo]);

  useEffect(() => {
    loadCrops();
  }, [loadCrops]);

  const openCreate = () => {
    setEditingCrop(null);
    setForm({
      preset: 'Wheat',
      name: 'Wheat',
      crop_type: 'Cereal',
      growth_stage: 'Vegetative',
      water_requirement_mm: 450,
      optimal_moisture_min: 35,
      optimal_moisture_max: 60,
      farm_id: farms[0] ? String(farms[0].id) : '',
      irrigation_status: 'Optimal',
    });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    const isPreset = ['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'].includes(c.name);
    setEditingCrop(c);
    setForm({
      preset: isPreset ? c.name : 'Custom',
      name: c.name,
      crop_type: c.crop_type,
      growth_stage: c.growth_stage,
      water_requirement_mm: c.water_requirement_mm,
      optimal_moisture_min: c.optimal_moisture_min,
      optimal_moisture_max: c.optimal_moisture_max,
      farm_id: c.farm_id ? String(c.farm_id) : '',
      irrigation_status: c.irrigation_status,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.crop_type.trim() || !form.growth_stage.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        crop_type: form.crop_type.trim(),
        growth_stage: form.growth_stage.trim(),
        water_requirement_mm: Number(form.water_requirement_mm),
        optimal_moisture_min: Number(form.optimal_moisture_min),
        optimal_moisture_max: Number(form.optimal_moisture_max),
        farm_id: form.farm_id ? Number(form.farm_id) : null,
        irrigation_status: form.irrigation_status,
      };
      if (editingCrop) {
        await cropService.update(editingCrop.id, payload, forceDemo);
        addToast(`Updated crop "${payload.name}".`);
      } else {
        await cropService.create(payload, forceDemo);
        addToast(`Added crop "${payload.name}".`);
      }
      setModalOpen(false);
      await loadCrops();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await cropService.remove(deleteTarget.id, forceDemo);
      addToast(`Deleted crop "${deleteTarget.name}".`, 'info');
      setDeleteTarget(null);
      await loadCrops();
    } finally {
      setSaving(false);
    }
  };

  const visibleCrops = crops.filter((c) => {
    if (filterPreset === 'All') return true;
    if (filterPreset === 'Custom') return Boolean(c.is_custom);
    return c.name === filterPreset;
  });

  if (loading && crops.length === 0) {
    return <LoadingCard label="Loading crop catalog..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="chip">Crop intelligence</span>
            <DataSourceTag isDemo={isDemoRes || forceDemo} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.cropsTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.cropsSubtitle')}</p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t('actions.addCrop')}</span>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {['All', ...PRESET_CROPS].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilterPreset(item)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
              filterPreset === item
                ? 'bg-[#123d2a] text-[#c6f35c]'
                : 'bg-white border border-[#10291a]/10 text-[#2c4434] hover:bg-[#e5eee6]'
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {visibleCrops.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="No crops found"
          description="Add Wheat, Rice, Tomato, Cotton, Maize, or a custom crop to track water needs."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium cursor-pointer"
            >
              {t('actions.addCrop')}
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleCrops.map((crop) => (
            <div
              key={crop.id}
              className="rounded-2xl bg-white border border-[#10291a]/10 p-5 flex flex-col justify-between hover:border-[#087f5b]/35 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-[#10291a]">{crop.name}</h3>
                      {Boolean(crop.is_custom) && (
                        <span className="px-2 py-0.5 rounded bg-[#c6f35c]/60 font-mono text-[9px] uppercase text-[#10291a]">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#7a897f] mt-0.5">
                      {crop.crop_type} · {crop.growth_stage}
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-[10px] uppercase ${
                      crop.irrigation_status === 'Irrigation Due'
                        ? 'bg-amber-100 text-amber-900'
                        : crop.irrigation_status === 'Watch'
                        ? 'bg-sky-100 text-sky-900'
                        : 'bg-[#e5eee6] text-[#123d2a]'
                    }`}
                  >
                    {crop.irrigation_status}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between py-1.5 border-b border-[#10291a]/8">
                    <span className="text-[#7a897f]">Associated Farm</span>
                    <span className="font-medium text-[#10291a]">
                      {crop.farm_name || 'Unassigned'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5 border-b border-[#10291a]/8">
                    <span className="text-[#7a897f]">Seasonal Water Demand</span>
                    <span className="font-medium text-[#087f5b] inline-flex items-center gap-1">
                      <Droplets className="w-3.5 h-3.5" />
                      {crop.water_requirement_mm} mm
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-[#7a897f]">Optimal Moisture Band</span>
                    <span className="font-semibold text-[#10291a]">
                      {crop.optimal_moisture_min}% – {crop.optimal_moisture_max}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#10291a]/8 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => openEdit(crop)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-[#2c4434] hover:bg-[#e5eee6] cursor-pointer"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{t('actions.edit')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(crop)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('actions.delete')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Crop Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCrop ? 'Edit Crop Profile' : 'Add Crop Profile'}
        subtitle="Supports Wheat, Rice, Tomato, Cotton, Maize, and custom crops"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Crop Preset</label>
              <select
                value={form.preset}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((prev) => ({
                    ...prev,
                    preset: val,
                    name: val === 'Custom' ? '' : val,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              >
                {PRESET_CROPS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Crop Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter crop name"
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Crop Type</label>
              <input
                type="text"
                value={form.crop_type}
                onChange={(e) => setForm({ ...form, crop_type: e.target.value })}
                placeholder="Cereal, Horticulture..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Growth Stage</label>
              <input
                type="text"
                value={form.growth_stage}
                onChange={(e) => setForm({ ...form, growth_stage: e.target.value })}
                placeholder="Tillering, Flowering..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Water Requirement (mm)
              </label>
              <input
                type="number"
                value={form.water_requirement_mm}
                onChange={(e) => setForm({ ...form, water_requirement_mm: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Associated Farm
              </label>
              <select
                value={form.farm_id}
                onChange={(e) => setForm({ ...form, farm_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              >
                <option value="">Unassigned</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Min Optimal Moisture (%)
              </label>
              <input
                type="number"
                value={form.optimal_moisture_min}
                onChange={(e) => setForm({ ...form, optimal_moisture_min: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Max Optimal Moisture (%)
              </label>
              <input
                type="number"
                value={form.optimal_moisture_max}
                onChange={(e) => setForm({ ...form, optimal_moisture_max: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">
              Irrigation Status
            </label>
            <select
              value={form.irrigation_status}
              onChange={(e) => setForm({ ...form, irrigation_status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
            >
              <option value="Optimal">Optimal</option>
              <option value="Irrigation Due">Irrigation Due</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Watch">Watch</option>
            </select>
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Crop"
        message={`Remove "${deleteTarget?.name}" from crop management?`}
        confirmLabel={t('actions.delete')}
      />
    </div>
  );
}
