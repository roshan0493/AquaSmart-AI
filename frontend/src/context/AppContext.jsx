import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../translations';
import { farmService, healthService, settingsService } from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [forceDemo, setForceDemo] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [backendStatus, setBackendStatus] = useState('checking'); // checking | connected | offline
  const [farms, setFarms] = useState([]);
  const [settings, setSettings] = useState({
    user_name: 'Arjun Singh Gill',
    user_email: 'arjun.gill@aquasmart.ai',
    user_role: 'Lead Agronomist',
    organization: 'GreenValley Precision Farms',
    rain_alerts: 1,
    low_moisture_alerts: 1,
    schedule_reminders: 1,
    units: 'metric',
    language: 'en',
  });
  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([
    {
      id: 1,
      title: 'Low moisture alert · GreenValley North Plot',
      detail: 'Wheat root-zone moisture dropped below 35% threshold.',
      time: '12m ago',
      read: false,
      type: 'warning',
    },
    {
      id: 2,
      title: 'Rule Engine Schedule Ready',
      detail: 'Morning cycle suggested for 05:30 (45 min) on Plot 1.',
      time: '1h ago',
      read: false,
      type: 'info',
    },
    {
      id: 3,
      title: 'Rain Delay Applied · Satluj Basin',
      detail: 'Previous schedule cancelled automatically due to high rain probability.',
      time: '1d ago',
      read: true,
      type: 'success',
    },
  ]);

  const addToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const checkBackendAndLoad = useCallback(
    async (explicitForceDemo = forceDemo) => {
      if (explicitForceDemo) {
        setBackendStatus('offline');
        setIsDemo(true);
      } else {
        try {
          await healthService.check();
          setBackendStatus('connected');
          setIsDemo(false);
        } catch {
          setBackendStatus('offline');
          setIsDemo(true);
        }
      }
      try {
        const [fRes, sRes] = await Promise.all([
          farmService.list(explicitForceDemo),
          settingsService.get(explicitForceDemo),
        ]);
        setFarms(fRes.farms || []);
        if (sRes.settings) setSettings(sRes.settings);
        setIsDemo(Boolean(fRes.isDemo || explicitForceDemo));
      } catch {
        setIsDemo(true);
      }
    },
    [forceDemo]
  );

  useEffect(() => {
    checkBackendAndLoad(forceDemo);
  }, [checkBackendAndLoad, forceDemo]);

  const refreshFarms = useCallback(async () => {
    const res = await farmService.list(forceDemo);
    setFarms(res.farms || []);
    setIsDemo(Boolean(res.isDemo || forceDemo));
    return res.farms || [];
  }, [forceDemo]);

  const saveSettings = useCallback(
    async (nextSettings) => {
      const res = await settingsService.update(nextSettings, forceDemo);
      if (res.settings) setSettings(res.settings);
      setIsDemo(Boolean(res.isDemo || forceDemo));
      return res;
    },
    [forceDemo]
  );

  const toggleDemoMode = useCallback(
    (enableDemo) => {
      setForceDemo(enableDemo);
      checkBackendAndLoad(enableDemo);
      addToast(
        enableDemo
          ? 'Switched to Demo Mode (simulated agricultural telemetry).'
          : 'Reconnecting to Flask backend API...',
        'info'
      );
    },
    [addToast, checkBackendAndLoad]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const lang = settings.language || 'en';
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;

  const t = useCallback(
    (path) => {
      const parts = path.split('.');
      let cur = dict;
      for (const p of parts) {
        if (cur && Object.prototype.hasOwnProperty.call(cur, p)) {
          cur = cur[p];
        } else {
          cur = undefined;
          break;
        }
      }
      if (cur !== undefined) return cur;
      let fallback = TRANSLATIONS.en;
      for (const p of parts) {
        fallback = fallback?.[p];
      }
      return fallback ?? path;
    },
    [dict]
  );

  const formatTemp = useCallback(
    (celsius) => {
      const c = Number(celsius ?? 0);
      if (settings.units === 'imperial') {
        return `${((c * 9) / 5 + 32).toFixed(1)} °F`;
      }
      return `${c.toFixed(1)} °C`;
    },
    [settings.units]
  );

  const formatVolume = useCallback(
    (liters) => {
      const l = Number(liters ?? 0);
      if (settings.units === 'imperial') {
        const gal = l * 0.264172;
        return `${Math.round(gal).toLocaleString()} gal`;
      }
      if (l >= 10000) {
        return `${(l / 1000).toFixed(1)} kL`;
      }
      return `${Math.round(l).toLocaleString()} L`;
    },
    [settings.units]
  );

  const formatArea = useCallback(
    (acres) => {
      const a = Number(acres ?? 0);
      if (settings.units === 'metric') {
        return `${(a * 0.404686).toFixed(1)} ha (${a} ac)`;
      }
      return `${a.toFixed(1)} ac`;
    },
    [settings.units]
  );

  return (
    <AppContext.Provider
      value={{
        isDemo,
        forceDemo,
        backendStatus,
        toggleDemoMode,
        retryBackend: () => toggleDemoMode(false),
        farms,
        refreshFarms,
        settings,
        saveSettings,
        t,
        formatTemp,
        formatVolume,
        formatArea,
        toasts,
        addToast,
        removeToast,
        notifications,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
