import React, { useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MapPin,
  Sprout,
  Activity,
  CalendarClock,
  CloudRain,
  BarChart3,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Compass,
  User,
  CheckCheck,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ToastContainer from '../components/common/ToastContainer';
import DashboardLiveWallpaper from '../components/dashboard/DashboardLiveWallpaper';
import { useDashboardMotion } from '../hooks/useDashboardMotion';

export default function DashboardLayout() {
  const {
    isDemo,
    toggleDemoMode,
    retryBackend,
    farms,
    settings,
    t,
    notifications,
    markAllNotificationsRead,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const mainRef = useRef(null);

  useDashboardMotion(mainRef, location.pathname);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = useMemo(
    () => [
      { to: '/dashboard', label: t('nav.dashboard'), icon: LayoutDashboard, end: true },
      { to: '/dashboard/farms', label: t('nav.farms'), icon: MapPin },
      { to: '/dashboard/crops', label: t('nav.crops'), icon: Sprout },
      { to: '/dashboard/soil', label: t('nav.soil'), icon: Activity },
      { to: '/dashboard/irrigation', label: t('nav.irrigation'), icon: CalendarClock },
      { to: '/dashboard/weather', label: t('nav.weather'), icon: CloudRain },
      { to: '/dashboard/analytics', label: t('nav.analytics'), icon: BarChart3 },
      { to: '/dashboard/settings', label: t('nav.settings'), icon: Settings },
    ],
    [t]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    farms.forEach((f) => {
      if (
        f.name.toLowerCase().includes(q) ||
        f.location.toLowerCase().includes(q) ||
        f.crop_name.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'Farm',
          title: f.name,
          subtitle: `${f.location} · ${f.crop_name}`,
          to: '/dashboard/farms',
        });
      }
    });
    navItems.forEach((item) => {
      if (item.label.toLowerCase().includes(q)) {
        results.push({
          type: 'Page',
          title: item.label,
          subtitle: item.to,
          to: item.to,
        });
      }
    });
    return results.slice(0, 6);
  }, [searchQuery, farms, navItems]);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const primaryLocation = farms[0]?.location || 'Ludhiana, Punjab';

  return (
    <div className="min-h-screen bg-[#e7ebe8] text-[#10291a] flex relative">
      {/* Section-specific live animated botanical/telemetry wallpaper */}
      <DashboardLiveWallpaper pathname={location.pathname} />
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#10291a]/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Persistent / Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen bg-[#10291a] text-white flex flex-col justify-between transition-all duration-300 border-r border-white/10 ${
          collapsed ? 'w-[76px]' : 'w-[260px]'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div>
          {/* Brand Header */}
          <div className="flex items-center justify-between px-4 h-16 border-b border-white/10">
            <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
              <svg width="26" height="26" viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
                <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="#e7ebe8" />
                <path
                  d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z"
                  fill="#c6f35c"
                />
              </svg>
              {!collapsed && (
                <div className="leading-tight">
                  <div className="font-semibold text-base tracking-tight text-white">
                    {t('appName')}
                  </div>
                  <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#c6f35c]">
                    Precision Suite
                  </div>
                </div>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden p-1.5 rounded-lg text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1" aria-label="Dashboard Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-[#c6f35c] text-[#10291a] shadow-sm'
                        : 'text-white/75 hover:text-white hover:bg-white/8'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom link back to Experience A */}
        <div className="p-3 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-mono uppercase tracking-[0.12em] text-[#c6f35c] hover:bg-white/10 transition-colors"
          >
            <Compass className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{t('nav.backToStory')}</span>}
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[#f6f8f4]/80 backdrop-blur-md border-b border-[#10291a]/10 px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl border border-[#10291a]/15 bg-white text-[#10291a] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Global Search */}
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-[#7a897f] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                placeholder={t('topbar.searchPlaceholder')}
                aria-label={t('topbar.searchPlaceholder')}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#10291a]/12 text-sm text-[#10291a] placeholder:text-[#7a897f] focus:outline-none focus:ring-2 focus:ring-[#087f5b]/30"
              />
              {searchFocused && searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white border border-[#10291a]/12 shadow-xl overflow-hidden z-40">
                  {searchResults.map((res, i) => (
                    <button
                      key={`${res.title}-${i}`}
                      type="button"
                      onMouseDown={() => {
                        navigate(res.to);
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[#e5eee6] flex items-center justify-between text-sm cursor-pointer"
                    >
                      <div>
                        <div className="font-medium text-[#10291a]">{res.title}</div>
                        <div className="text-xs text-[#7a897f]">{res.subtitle}</div>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#e7ebe8] text-[#2c4434]">
                        {res.type}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Status & Controls */}
          <div className="flex items-center gap-2.5">
            {/* Explicit Demo vs Backend Badge */}
            <div className="hidden md:flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-[10px] tracking-[0.12em] uppercase border ${
                  isDemo
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-[#c6f35c]/45 text-[#10291a] border-[#087f5b]/30'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isDemo ? 'bg-amber-500 animate-pulse' : 'bg-[#087f5b]'
                  }`}
                />
                {isDemo ? t('topbar.demoBadge') : t('topbar.liveBadge')}
              </span>
              <button
                type="button"
                onClick={() => (isDemo ? retryBackend() : toggleDemoMode(true))}
                title={isDemo ? t('topbar.retryBackend') : t('topbar.switchToDemo')}
                className="p-1.5 rounded-lg border border-[#10291a]/12 bg-white hover:bg-[#e5eee6] text-[#2c4434] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Weather & Location Pill */}
            <Link
              to="/dashboard/weather"
              className="hidden xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-[#10291a]/10 text-xs text-[#2c4434] hover:border-[#087f5b]/40 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-[#087f5b]" />
              <span className="font-medium truncate max-w-[140px]">{primaryLocation}</span>
            </Link>

            {/* Current Date */}
            <span className="hidden sm:inline-block font-mono text-[11px] uppercase tracking-[0.1em] text-[#7a897f] px-2">
              {todayFormatted}
            </span>

            {/* Notification Centre */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label={t('topbar.notifications')}
                className="relative p-2 rounded-xl bg-white border border-[#10291a]/12 hover:bg-[#e5eee6] transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#10291a]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#087f5b] text-white text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white border border-[#10291a]/12 shadow-xl overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-[#10291a]/10 bg-[#f6f8f4]">
                    <span className="text-xs font-mono uppercase tracking-[0.12em] font-semibold">
                      {t('topbar.notifications')}
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs text-[#087f5b] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      {t('topbar.markAllRead')}
                    </button>
                  </div>
                  <div className="divide-y divide-[#10291a]/8 max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-3 text-xs ${n.read ? 'opacity-65' : 'bg-[#e5eee6]/35'}`}
                      >
                        <div className="font-semibold text-[#10291a]">{n.title}</div>
                        <div className="text-[#2c4434] mt-0.5">{n.detail}</div>
                        <div className="font-mono text-[10px] text-[#7a897f] mt-1">{n.time}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                aria-label={t('topbar.profile')}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-xl bg-white border border-[#10291a]/12 hover:bg-[#e5eee6] transition-colors cursor-pointer"
              >
                <div className="w-7 h-7 rounded-lg bg-[#123d2a] text-[#c6f35c] flex items-center justify-center text-xs font-semibold">
                  {(settings.user_name || 'A').slice(0, 1).toUpperCase()}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-semibold text-[#10291a] truncate max-w-[110px]">
                    {settings.user_name}
                  </div>
                  <div className="text-[10px] text-[#7a897f]">{settings.user_role}</div>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-[#10291a]/12 shadow-xl overflow-hidden z-50 p-2">
                  <div className="px-3 py-2 border-b border-[#10291a]/10 mb-1">
                    <div className="text-sm font-semibold text-[#10291a]">{settings.user_name}</div>
                    <div className="text-xs text-[#7a897f] truncate">{settings.user_email}</div>
                    <div className="text-[11px] text-[#087f5b] mt-0.5">{settings.organization}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/dashboard/settings');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-[#10291a] hover:bg-[#e5eee6] cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[#087f5b]" />
                    <span>{t('nav.settings')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      toggleDemoMode(!isDemo);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-[#10291a] hover:bg-[#e5eee6] cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-[#087f5b]" />
                    <span>{isDemo ? t('topbar.retryBackend') : t('topbar.switchToDemo')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Obvious Demo Mode Banner on mobile/small screens or whenever demo active */}
        {isDemo && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-7 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
            <span>
              <strong>DEMO MODE ACTIVE:</strong> Displaying clearly labelled simulated agricultural
              data because the Flask API is offline or Demo Mode was selected.
            </span>
            <button
              type="button"
              onClick={retryBackend}
              className="px-2.5 py-1 rounded-md bg-amber-200/80 hover:bg-amber-300 font-mono text-[10px] uppercase tracking-wider cursor-pointer"
            >
              {t('topbar.retryBackend')}
            </button>
          </div>
        )}

        {/* Active Page Outlet with route transition + scroll-reveal stage */}
        <main ref={mainRef} className="flex-1 p-4 lg:p-7 max-w-[1440px] w-full mx-auto">
          <div key={location.pathname} className="dash-page-stage">
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
