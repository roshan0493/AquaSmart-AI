import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  Plus,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
} from 'lucide-react';
import { irrigationService } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { DataSourceTag, EmptyState, LoadingCard } from '../../components/common/DataBadge';
import RecommendationPanel from '../../components/dashboard/RecommendationPanel';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export default function IrrigationSchedulerPage() {
  const { forceDemo, farms, t, formatVolume, addToast } = useApp();
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [calendarView, setCalendarView] = useState('month'); // month | week
  const [cursorDate, setCursorDate] = useState(() => new Date());

  const [schedules, setSchedules] = useState([]);
  const [recommendation, setRecommendation] = useState(null);
  const [isDemoRes, setIsDemoRes] = useState(false);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    farm_id: '',
    crop_name: 'Wheat',
    scheduled_date: fmtDate(new Date()),
    scheduled_time: '05:30',
    duration_minutes: 45,
    water_quantity_liters: 7200,
    status: 'Upcoming',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const filters = {};
      if (selectedFarmId) filters.farm_id = Number(selectedFarmId);
      if (statusFilter !== 'All') filters.status = statusFilter;
      const [schedRes, recRes] = await Promise.all([
        irrigationService.listSchedules(filters, forceDemo),
        irrigationService.getRecommendation(
          selectedFarmId ? Number(selectedFarmId) : farms[0]?.id || null,
          forceDemo
        ),
      ]);
      setSchedules(schedRes.schedules || []);
      setRecommendation(recRes.recommendation || null);
      setIsDemoRes(Boolean(schedRes.isDemo || recRes.isDemo));
    } finally {
      setLoading(false);
    }
  }, [selectedFarmId, statusFilter, forceDemo, farms]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = (prefillDate = null, rec = null) => {
    const defaultFarm =
      farms.find((f) => f.id === Number(rec?.farm_id || selectedFarmId)) || farms[0];
    const recParts = rec?.recommended_datetime ? rec.recommended_datetime.split(' ') : [];
    setEditingSchedule(null);
    setFormError('');
    setForm({
      farm_id: defaultFarm ? String(defaultFarm.id) : '',
      crop_name: rec?.crop_name || defaultFarm?.crop_name || 'Wheat',
      scheduled_date: prefillDate || recParts[0] || fmtDate(new Date()),
      scheduled_time: recParts[1] || '05:30',
      duration_minutes: rec?.suggested_duration_min || 45,
      water_quantity_liters: rec?.recommended_water_liters || 7200,
      status: 'Upcoming',
      notes: rec ? 'Created from Rule-Based Agronomy Recommendation' : '',
    });
    setModalOpen(true);
  };

  const openEditModal = (s) => {
    setEditingSchedule(s);
    setFormError('');
    setForm({
      farm_id: String(s.farm_id),
      crop_name: s.crop_name,
      scheduled_date: s.scheduled_date,
      scheduled_time: s.scheduled_time,
      duration_minutes: s.duration_minutes,
      water_quantity_liters: s.water_quantity_liters,
      status: s.status,
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.farm_id || !form.crop_name || !form.scheduled_date || !form.scheduled_time) {
      setFormError('Please select a farm, crop, date, and time.');
      return;
    }
    if (Number(form.duration_minutes) < 5 || Number(form.duration_minutes) > 360) {
      setFormError('Duration must be between 5 and 360 minutes.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        farm_id: Number(form.farm_id),
        duration_minutes: Number(form.duration_minutes),
        water_quantity_liters: Number(form.water_quantity_liters || 0),
      };
      if (editingSchedule) {
        await irrigationService.updateSchedule(editingSchedule.id, payload, forceDemo);
        addToast('Irrigation schedule updated.');
      } else {
        await irrigationService.createSchedule(payload, forceDemo);
        addToast('New irrigation schedule created.');
      }
      setModalOpen(false);
      await loadData();
    } catch {
      setFormError('Failed to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await irrigationService.deleteSchedule(deleteTarget.id, forceDemo);
      addToast('Schedule deleted.', 'info');
      setDeleteTarget(null);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  // Calendar grid generation (Monthly or Weekly)
  const calendarDays = useMemo(() => {
    const base = new Date(cursorDate);
    if (calendarView === 'week') {
      const dayOfWeek = base.getDay();
      const start = new Date(base);
      start.setDate(base.getDate() - dayOfWeek);
      return Array.from({ length: 7 }).map((_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, str: fmtDate(d), inMonth: true };
      });
    }
    const year = base.getFullYear();
    const month = base.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const start = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 35 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { date: d, str: fmtDate(d), inMonth: d.getMonth() === month };
    });
  }, [cursorDate, calendarView]);

  const shiftCalendar = (dir) => {
    const next = new Date(cursorDate);
    if (calendarView === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setMonth(next.getMonth() + dir);
    setCursorDate(next);
  };

  const schedulesByDate = useMemo(() => {
    const map = {};
    schedules.forEach((s) => {
      if (!map[s.scheduled_date]) map[s.scheduled_date] = [];
      map[s.scheduled_date].push(s);
    });
    return map;
  }, [schedules]);

  if (loading && schedules.length === 0) {
    return <LoadingCard label="Loading irrigation schedules..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="chip">Scheduler</span>
            <DataSourceTag isDemo={isDemoRes || forceDemo} />
          </div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
            {t('pages.irrigationTitle')}
          </h1>
          <p className="text-sm text-[#7a897f] mt-1">{t('pages.irrigationSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedFarmId}
            onChange={(e) => setSelectedFarmId(e.target.value)}
            aria-label="Filter schedules by farm"
            className="px-3.5 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
          >
            <option value="">{t('actions.filterAllFarms')}</option>
            {farms.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t('actions.addSchedule')}</span>
          </button>
        </div>
      </div>

      {/* Prominent AI / Rule-Based Recommendation Panel */}
      <RecommendationPanel
        recommendation={recommendation}
        onApplySchedule={(rec) => openCreateModal(null, rec)}
      />

      {/* Calendar Interface */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#087f5b]" />
            <h3 className="text-base font-semibold text-[#10291a]">
              {cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex items-center gap-1 ml-2">
              <button
                type="button"
                onClick={() => shiftCalendar(-1)}
                aria-label="Previous period"
                className="p-1.5 rounded-lg border border-[#10291a]/12 hover:bg-[#e5eee6] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date())}
                className="px-2.5 py-1 rounded-lg border border-[#10291a]/12 text-xs font-medium hover:bg-[#e5eee6] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftCalendar(1)}
                aria-label="Next period"
                className="p-1.5 rounded-lg border border-[#10291a]/12 hover:bg-[#e5eee6] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#f6f8f4] p-1 rounded-xl border border-[#10291a]/10">
            {['month', 'week'].map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => setCalendarView(view)}
                className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                  calendarView === view
                    ? 'bg-[#123d2a] text-[#c6f35c]'
                    : 'text-[#2c4434] hover:bg-[#e5eee6]'
                }`}
              >
                {view}ly
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center font-mono text-[10px] uppercase tracking-wider text-[#7a897f] mb-1.5">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((cell) => {
            const items = schedulesByDate[cell.str] || [];
            const isToday = cell.str === fmtDate(new Date());
            return (
              <div
                key={cell.str}
                onClick={() => openCreateModal(cell.str)}
                className={`min-h-[88px] rounded-xl border p-2 transition-colors cursor-pointer ${
                  isToday
                    ? 'border-[#087f5b] bg-[#e5eee6]/45'
                    : cell.inMonth
                    ? 'border-[#10291a]/10 bg-[#f6f8f4]/70 hover:bg-[#e5eee6]/35'
                    : 'border-[#10291a]/5 bg-white opacity-45'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#10291a]">
                  <span>{cell.date.getDate()}</span>
                  {items.length > 0 && (
                    <span className="w-2 h-2 rounded-full bg-[#087f5b]" />
                  )}
                </div>
                <div className="mt-1 space-y-1">
                  {items.slice(0, 2).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(s);
                      }}
                      className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate cursor-pointer ${
                        s.status === 'Completed'
                          ? 'bg-[#e5eee6] text-[#123d2a]'
                          : s.status === 'Cancelled'
                          ? 'bg-red-100 text-red-800 line-through'
                          : 'bg-[#c6f35c] text-[#10291a]'
                      }`}
                    >
                      {s.scheduled_time} {s.crop_name}
                    </button>
                  ))}
                  {items.length > 2 && (
                    <div className="text-[10px] text-[#7a897f] pl-1">+{items.length - 2} more</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Schedules List with Status Filter Tabs */}
      <div className="rounded-2xl bg-white border border-[#10291a]/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-semibold text-[#10291a]">Irrigation Schedules</h3>
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Upcoming', 'Completed', 'Cancelled'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-[#123d2a] text-[#c6f35c]'
                    : 'bg-[#f6f8f4] text-[#2c4434] hover:bg-[#e5eee6]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {schedules.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title="No irrigation schedules match this filter"
            description="Create a new schedule manually or apply the Rule Engine recommendation above."
            action={
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="px-4 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-xs font-medium cursor-pointer"
              >
                {t('actions.addSchedule')}
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#10291a]/10 font-mono text-[10px] uppercase tracking-wider text-[#7a897f]">
                  <th className="py-2.5 pr-4">Farm & Crop</th>
                  <th className="py-2.5 pr-4">Date & Time</th>
                  <th className="py-2.5 pr-4">Duration</th>
                  <th className="py-2.5 pr-4">Water</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#10291a]/8">
                {schedules.map((s) => (
                  <tr key={s.id} className="hover:bg-[#f6f8f4]">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-[#10291a]">{s.farm_name}</div>
                      <div className="text-xs text-[#7a897f]">
                        {s.crop_name} · {s.notes || s.source}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{s.scheduled_date}</div>
                      <div className="text-xs text-[#7a897f] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {s.scheduled_time}
                      </div>
                    </td>
                    <td className="py-3 pr-4">{s.duration_minutes} min</td>
                    <td className="py-3 pr-4 inline-flex items-center gap-1 text-[#087f5b] font-medium">
                      <Droplets className="w-3.5 h-3.5" />
                      {formatVolume(s.water_quantity_liters)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2.5 py-0.5 rounded font-mono text-[10px] uppercase ${
                          s.status === 'Completed'
                            ? 'bg-[#e5eee6] text-[#123d2a]'
                            : s.status === 'Cancelled'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-[#c6f35c]/60 text-[#10291a]'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(s)}
                        aria-label="Edit schedule"
                        className="p-1.5 rounded-lg text-[#2c4434] hover:bg-[#e5eee6] cursor-pointer mr-1"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        aria-label="Delete schedule"
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Schedule Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSchedule ? 'Edit Irrigation Schedule' : 'Schedule Irrigation Cycle'}
        subtitle="Configure plot, timing, duration, and water allocation"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Farm</label>
              <select
                value={form.farm_id}
                onChange={(e) => {
                  const f = farms.find((x) => String(x.id) === e.target.value);
                  setForm((prev) => ({
                    ...prev,
                    farm_id: e.target.value,
                    crop_name: f ? f.crop_name : prev.crop_name,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              >
                <option value="">Select farm</option>
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Crop</label>
              <select
                value={form.crop_name}
                onChange={(e) => setForm({ ...form, crop_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              >
                {['Wheat', 'Rice', 'Tomato', 'Cotton', 'Maize'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Date</label>
              <input
                type="date"
                value={form.scheduled_date}
                onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Time</label>
              <input
                type="time"
                value={form.scheduled_time}
                onChange={(e) => setForm({ ...form, scheduled_time: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Duration (minutes)
              </label>
              <input
                type="number"
                min="5"
                max="360"
                value={form.duration_minutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    duration_minutes: e.target.value,
                    water_quantity_liters: Number(e.target.value) * 165,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">
                Water Quantity (Liters)
              </label>
              <input
                type="number"
                min="0"
                value={form.water_quantity_liters}
                onChange={(e) => setForm({ ...form, water_quantity_liters: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
            >
              <option value="Upcoming">Upcoming</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#2c4434] mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional valve sector or agronomy notes..."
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Irrigation Schedule"
        message={`Remove the ${deleteTarget?.crop_name} schedule on ${deleteTarget?.scheduled_date} at ${deleteTarget?.scheduled_time}?`}
        confirmLabel={t('actions.delete')}
      />
    </div>
  );
}
