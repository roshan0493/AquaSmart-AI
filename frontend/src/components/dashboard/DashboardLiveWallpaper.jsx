import React, { useEffect, useRef } from 'react';
import { FOG_F1_SVG, FOG_F2_SVG, MOSSLINE_ASSETS } from '../../config/assets';

const WALLPAPER_THEMES = {
  '/dashboard': {
    id: 'overview',
    image: MOSSLINE_ASSETS.heroStill,
    bgPos: '50% 42%',
    tint: 'radial-gradient(65% 55% at 75% 20%, rgba(198,243,92,0.16), transparent 70%), radial-gradient(55% 50% at 15% 85%, rgba(8,127,91,0.14), transparent 70%)',
    effect: 'pollen',
  },
  '/dashboard/farms': {
    id: 'farms',
    image: MOSSLINE_ASSETS.floatingIslandStill,
    bgPos: '50% 50%',
    tint: 'radial-gradient(60% 50% at 80% 25%, rgba(56,161,105,0.16), transparent 70%), radial-gradient(50% 50% at 20% 80%, rgba(198,243,92,0.14), transparent 70%)',
    effect: 'contours',
  },
  '/dashboard/crops': {
    id: 'crops',
    image: MOSSLINE_ASSETS.sensorMastStill,
    bgPos: '25% 65%',
    tint: 'radial-gradient(60% 55% at 70% 30%, rgba(198,243,92,0.20), transparent 70%), radial-gradient(50% 45% at 25% 80%, rgba(18,61,42,0.12), transparent 70%)',
    effect: 'leaves',
  },
  '/dashboard/soil': {
    id: 'soil',
    image: MOSSLINE_ASSETS.sensorMastStill,
    bgPos: '58% 40%',
    tint: 'radial-gradient(60% 55% at 30% 75%, rgba(8,127,91,0.18), transparent 70%), radial-gradient(50% 45% at 85% 25%, rgba(198,243,92,0.14), transparent 70%)',
    effect: 'waves',
  },
  '/dashboard/irrigation': {
    id: 'irrigation',
    image: MOSSLINE_ASSETS.floatingIslandStill,
    bgPos: '46% 58%',
    tint: 'radial-gradient(65% 55% at 75% 25%, rgba(8,127,91,0.18), transparent 70%), radial-gradient(50% 45% at 20% 75%, rgba(198,243,92,0.16), transparent 70%)',
    effect: 'ripples',
  },
  '/dashboard/weather': {
    id: 'weather',
    image: MOSSLINE_ASSETS.heroStill,
    bgPos: '50% 22%',
    tint: 'radial-gradient(65% 55% at 50% 20%, rgba(180,210,205,0.28), transparent 70%), radial-gradient(55% 50% at 80% 80%, rgba(8,127,91,0.12), transparent 70%)',
    effect: 'rain',
  },
  '/dashboard/analytics': {
    id: 'analytics',
    image: MOSSLINE_ASSETS.sensorMastStill,
    bgPos: '62% 30%',
    tint: 'radial-gradient(60% 50% at 80% 20%, rgba(198,243,92,0.16), transparent 70%), radial-gradient(55% 50% at 20% 80%, rgba(8,127,91,0.16), transparent 70%)',
    effect: 'grid',
  },
  '/dashboard/settings': {
    id: 'settings',
    image: MOSSLINE_ASSETS.heroStill,
    bgPos: '50% 55%',
    tint: 'radial-gradient(60% 55% at 30% 30%, rgba(229,238,230,0.4), transparent 70%), radial-gradient(50% 50% at 80% 75%, rgba(8,127,91,0.12), transparent 70%)',
    effect: 'pollen',
  },
};

const PARTICLES = [
  { left: '12%', top: '78%', size: 8, dur: '11s', delay: '0s' },
  { left: '26%', top: '88%', size: 6, dur: '14s', delay: '-3s' },
  { left: '42%', top: '82%', size: 10, dur: '12s', delay: '-6s' },
  { left: '58%', top: '92%', size: 7, dur: '15s', delay: '-2s' },
  { left: '72%', top: '80%', size: 9, dur: '13s', delay: '-7s' },
  { left: '86%', top: '86%', size: 6, dur: '10s', delay: '-4s' },
  { left: '94%', top: '74%', size: 8, dur: '16s', delay: '-9s' },
];

const RAIN_STREAKS = [
  { left: '14%', dur: '2.1s', delay: '0s' },
  { left: '27%', dur: '2.4s', delay: '-0.8s' },
  { left: '41%', dur: '1.9s', delay: '-1.3s' },
  { left: '54%', dur: '2.2s', delay: '-0.4s' },
  { left: '68%', dur: '2.5s', delay: '-1.7s' },
  { left: '81%', dur: '2.0s', delay: '-1.1s' },
  { left: '92%', dur: '2.3s', delay: '-0.6s' },
];

export default function DashboardLiveWallpaper({ pathname }) {
  const theme = WALLPAPER_THEMES[pathname] || WALLPAPER_THEMES['/dashboard'];
  const parallaxRef = useRef(null);

  useEffect(() => {
    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    let sScroll = window.scrollY;
    let rafId = 0;
    let disposed = false;

    const onPointerMove = (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    };

    const tick = () => {
      if (disposed) return;
      sx += (mx - sx) * 0.05;
      sy += (my - sy) * 0.05;
      sScroll += (window.scrollY - sScroll) * 0.08;
      if (parallaxRef.current) {
        const py = Math.max(-42, -sScroll * 0.045);
        parallaxRef.current.style.transform = `translate3d(${(-sx * 14).toFixed(1)}px, ${(
          -sy * 10 + py
        ).toFixed(1)}px, 0) scale(1.06)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Cross-fading botanical landscape wallpapers per dashboard route */}
      <div ref={parallaxRef} className="absolute -inset-8 will-change-transform">
        {Object.entries(WALLPAPER_THEMES).map(([route, cfg]) => {
          const active = route === pathname || (route === '/dashboard' && !WALLPAPER_THEMES[pathname]);
          return (
            <div
              key={route}
              className={`dash-wp-layer ${active ? 'opacity-30' : 'opacity-0'}`}
              style={{
                backgroundImage: `url(${cfg.image})`,
                backgroundPosition: cfg.bgPos,
                backgroundSize: 'cover',
              }}
            />
          );
        })}
      </div>

      {/* Section-specific subtle gradient tint */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{ background: theme.tint }}
      />

      {/* Soft mist veil keeping all dashboard cards & charts razor-sharp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(150deg, rgba(231,235,232,0.78) 0%, rgba(246,248,244,0.72) 55%, rgba(229,238,230,0.80) 100%)',
        }}
      />

      {/* Experience A Mist Drift */}
      <div className="mist opacity-65" />

      {/* Section-specific lightweight GPU animated overlays */}
      {theme.effect === 'pollen' || theme.effect === 'leaves' ? (
        <div className="absolute inset-0 overflow-hidden">
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className={`dash-float-orb ${theme.effect === 'leaves' ? 'dash-float-leaf' : ''}`}
              style={{
                left: p.left,
                top: p.top,
                width: p.size,
                height: theme.effect === 'leaves' ? p.size * 1.4 : p.size,
                animationDuration: p.dur,
                animationDelay: p.delay,
              }}
            />
          ))}
        </div>
      ) : null}

      {theme.effect === 'contours' && (
        <svg
          className="dash-contour-drift absolute inset-0 w-[120%] h-[120%] -left-[10%] -top-[10%] opacity-25"
          viewBox="0 0 1200 800"
          fill="none"
        >
          <path
            d="M-50 220 C 240 120, 480 340, 760 220 C 980 125, 1100 240, 1280 180"
            stroke="#087f5b"
            strokeWidth="1.4"
          />
          <path
            d="M-50 380 C 260 280, 520 490, 820 350 C 1020 260, 1140 370, 1280 310"
            stroke="#123d2a"
            strokeWidth="1.2"
            strokeDasharray="8 8"
          />
          <path
            d="M-50 560 C 280 460, 540 650, 860 520 C 1040 445, 1160 540, 1280 490"
            stroke="#087f5b"
            strokeWidth="1.4"
          />
        </svg>
      )}

      {theme.effect === 'waves' && (
        <div className="absolute inset-x-0 bottom-0 h-56 overflow-hidden opacity-35">
          <div className="dash-soil-wave dash-soil-wave-a" />
          <div className="dash-soil-wave dash-soil-wave-b" />
        </div>
      )}

      {theme.effect === 'ripples' && (
        <div className="absolute inset-0 overflow-hidden">
          <span className="dash-ripple" style={{ left: '22%', top: '34%', animationDelay: '0s' }} />
          <span className="dash-ripple" style={{ left: '72%', top: '62%', animationDelay: '-2.2s' }} />
          <span className="dash-ripple" style={{ left: '52%', top: '26%', animationDelay: '-4.1s' }} />
        </div>
      )}

      {theme.effect === 'rain' && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute -inset-12 opacity-40"
            style={{ backgroundImage: FOG_F1_SVG, animation: 'fogA 22s ease-in-out infinite alternate' }}
          />
          <div
            className="absolute -inset-12 opacity-50"
            style={{ backgroundImage: FOG_F2_SVG, animation: 'fogB 18s ease-in-out infinite alternate' }}
          />
          {RAIN_STREAKS.map((r, i) => (
            <span
              key={i}
              className="dash-rain-streak"
              style={{
                left: r.left,
                animationDuration: r.dur,
                animationDelay: r.delay,
              }}
            />
          ))}
        </div>
      )}

      {theme.effect === 'grid' && (
        <div className="dash-hydro-grid absolute -inset-10 opacity-35" />
      )}
    </div>
  );
}
