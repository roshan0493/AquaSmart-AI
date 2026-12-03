import React, { useEffect, useState } from 'react';
import { Save, User, Bell, Ruler, Globe } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DataSourceTag } from '../../components/common/DataBadge';

export default function SettingsPage() {
  const { settings, saveSettings, isDemo, t, addToast } = useApp();
  const [form, setForm] = useState(settings);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(form);
      addToast(t('settings.savedSuccess'));
    } catch {
      addToast('Failed to update settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <div className="flex items-center gap-2 mb-2">
          <span className="chip">Preferences</span>
          <DataSourceTag isDemo={isDemo} />
        </div>
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight text-[#10291a]">
          {t('pages.settingsTitle')}
        </h1>
        <p className="text-sm text-[#7a897f] mt-1">{t('pages.settingsSubtitle')}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* User Profile */}
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-6 space-y-4">
          <div className="flex items-center gap-2 text-base font-semibold text-[#10291a]">
            <User className="w-4 h-4 text-[#087f5b]" />
            <span>{t('settings.profileSection')}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Full Name</label>
              <input
                type="text"
                value={form.user_name || ''}
                onChange={(e) => setForm({ ...form, user_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Email</label>
              <input
                type="email"
                value={form.user_email || ''}
                onChange={(e) => setForm({ ...form, user_email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Role</label>
              <input
                type="text"
                value={form.user_role || ''}
                onChange={(e) => setForm({ ...form, user_role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#2c4434] mb-1">Organization</label>
              <input
                type="text"
                value={form.organization || ''}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Notification Preferences */}
        <div className="rounded-2xl bg-white border border-[#10291a]/10 p-6 space-y-3">
          <div className="flex items-center gap-2 text-base font-semibold text-[#10291a] mb-2">
            <Bell className="w-4 h-4 text-[#087f5b]" />
            <span>{t('settings.notificationsSection')}</span>
          </div>

          {[
            {
              key: 'rain_alerts',
              title: 'Rainfall Override Alerts',
              desc: 'Notify when forecasted rainfall probability reaches 60% or higher.',
            },
            {
              key: 'low_moisture_alerts',
              title: 'Low Soil Moisture Warnings',
              desc: 'Alert immediately when volumetric moisture drops below crop threshold.',
            },
            {
              key: 'schedule_reminders',
              title: 'Upcoming Irrigation Reminders',
              desc: 'Send pre-cycle notifications 1 hour before scheduled watering.',
            },
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-[#f6f8f4] border border-[#10291a]/8 cursor-pointer"
            >
              <div>
                <div className="text-sm font-medium text-[#10291a]">{item.title}</div>
                <div className="text-xs text-[#7a897f]">{item.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(form[item.key])}
                onChange={(e) => setForm({ ...form, [item.key]: e.target.checked ? 1 : 0 })}
                className="w-4 h-4 accent-[#087f5b] cursor-pointer"
              />
            </label>
          ))}
        </div>

        {/* Measurement Units + Language */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-white border border-[#10291a]/10 p-6">
            <div className="flex items-center gap-2 text-base font-semibold text-[#10291a] mb-3">
              <Ruler className="w-4 h-4 text-[#087f5b]" />
              <span>{t('settings.unitsSection')}</span>
            </div>
            <div className="space-y-2">
              {[
                { id: 'metric', label: 'Metric (°C, Liters / kL, Hectares)' },
                { id: 'imperial', label: 'Imperial (°F, Gallons, Acres)' },
              ].map((u) => (
                <label
                  key={u.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                    form.units === u.id
                      ? 'bg-[#e5eee6] border-[#087f5b]'
                      : 'bg-[#f6f8f4] border-[#10291a]/10'
                  }`}
                >
                  <input
                    type="radio"
                    name="units"
                    value={u.id}
                    checked={form.units === u.id}
                    onChange={(e) => setForm({ ...form, units: e.target.value })}
                    className="accent-[#087f5b]"
                  />
                  <span className="text-sm font-medium text-[#10291a]">{u.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#10291a]/10 p-6">
            <div className="flex items-center gap-2 text-base font-semibold text-[#10291a] mb-3">
              <Globe className="w-4 h-4 text-[#087f5b]" />
              <span>{t('settings.languageSection')}</span>
            </div>
            <div className="space-y-2">
              {[
                { id: 'en', label: 'English (EN)' },
                { id: 'hi', label: 'हिन्दी (Hindi)' },
                { id: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
              ].map((l) => (
                <label
                  key={l.id}
                  className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer ${
                    form.language === l.id
                      ? 'bg-[#e5eee6] border-[#087f5b]'
                      : 'bg-[#f6f8f4] border-[#10291a]/10'
                  }`}
                >
                  <input
                    type="radio"
                    name="language"
                    value={l.id}
                    checked={form.language === l.id}
                    onChange={(e) => {
                      const next = { ...form, language: e.target.value };
                      setForm(next);
                      saveSettings(next);
                    }}
                    className="accent-[#087f5b]"
                  />
                  <span className="text-sm font-medium text-[#10291a]">{l.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#123d2a] text-[#c6f35c] text-sm font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : t('actions.saveSettings')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
