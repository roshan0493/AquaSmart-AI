import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Droplets, Sprout, CloudRain, Activity } from 'lucide-react';
import { MOSSLINE_ASSETS, FOG_F1_SVG, FOG_F2_SVG } from '../../config/assets';

const VISION_LINES = [
  ['From', 'Soil', 'Chaos', 'to'],
  ['Science-Backed,'],
  ['Smart', 'Irrigation'],
];

const ACCT_WORDS =
  'Our field-level irrigation intelligence translates soil moisture sensors, weather forecasts, and crop water demand into precision schedules — so every drop goes where roots need it most.'.split(
    ' '
  );

const HOTSPOTS = [
  { left: '12%', top: '58%', label: 'Soil moisture', value: '42.8 % VWC' },
  { left: '33%', top: '41%', label: 'Canopy humidity', value: '68 % RH' },
  { left: '70%', top: '66%', label: 'Rain probability', value: '14 % / 24h' },
  { left: '83%', top: '47%', label: 'Root zone temp', value: '21.4 °C' },
];

const STATION_FEATS = [
  { idx: '01', label: 'Multi-depth soil moisture sensing' },
  { idx: '02', label: 'Hyperlocal weather & rain forecasting' },
  { idx: '03', label: 'Crop-stage evapotranspiration modeling' },
  { idx: '04', label: 'Transparent rule-based irrigation engine' },
  { idx: '05', label: 'Automated schedule & water analytics' },
];

const SOLUTION_CARDS = [
  {
    tag: '[Soil intelligence]',
    title: 'Real-time root zone\ntelemetry',
    body: 'Continuous volumetric moisture, temperature, and humidity tracking highlights stress before crops wilt.',
    bg: MOSSLINE_ASSETS.sensorMastStill,
    bgPos: '22% 70%',
    bgSize: '260%',
    route: '/dashboard/soil',
  },
  {
    tag: '[Weather & AI]',
    title: 'Rain-aware smart\nscheduling',
    body: 'Live weather forecasts delay unnecessary cycles ahead of rainfall and explain every recommendation.',
    bg: MOSSLINE_ASSETS.floatingIslandStill,
    bgPos: '50% 50%',
    bgSize: '190%',
    route: '/dashboard/irrigation',
  },
  {
    tag: '[Water analytics]',
    title: 'Precision savings\nper acre',
    body: 'Compare traditional versus smart irrigation across wheat, rice, tomato, cotton, and maize plots.',
    bg: MOSSLINE_ASSETS.sensorMastStill,
    bgPos: '62% 30%',
    bgSize: '230%',
    route: '/dashboard/analytics',
  },
];

const STATS = [
  { target: 1240, decimals: 0, comma: true, label: 'Sensors deployed' },
  { target: 38, decimals: 0, comma: false, label: 'Farms connected' },
  { target: 2.1, decimals: 1, comma: false, label: 'ML water saved' },
  { target: 99.4, decimals: 1, comma: false, label: '% Data uptime' },
];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function LandingPage() {
  const navigate = useNavigate();
  const [activeHotspot, setActiveHotspot] = useState(0);
  const [activeFeat, setActiveFeat] = useState(0);
  const [navScrolled, setNavScrolled] = useState(false);

  const storyRef = useRef(null);
  const cvRef = useRef(null);
  const videoRef = useRef(null);
  const camRef = useRef(null);
  const camFRef = useRef(null);
  const plateRef = useRef(null);
  const fogRef = useRef(null);
  const rk1Ref = useRef(null);
  const rk3Ref = useRef(null);
  const l0Ref = useRef(null);
  const l1Ref = useRef(null);
  const l2Ref = useRef(null);
  const l3Ref = useRef(null);
  const l4Ref = useRef(null);
  const heroCopyRef = useRef(null);
  const h1Ref = useRef(null);
  const hudRef = useRef(null);
  const capRef = useRef(null);
  const hintRef = useRef(null);
  const progBarRef = useRef(null);
  const visionChipRef = useRef(null);
  const visionPRef = useRef(null);
  const visionWordRefs = useRef([]);
  const acctWordRefs = useRef([]);
  const hotspotRefs = useRef([]);
  const credRef = useRef(null);
  const cardRef = useRef(null);
  const cardNumRef = useRef(null);
  const sparkRef = useRef(null);
  const featRefs = useRef([]);
  const solRef = useRef(null);
  const statRefs = useRef([]);
  const goToBeatRef = useRef(null);

  useEffect(() => {
    const story = storyRef.current;
    const cv = cvRef.current;
    const video = videoRef.current;
    if (!story || !cv || !video) return;

    const ctx = cv.getContext('2d', { alpha: false });
    const FPS = 24;
    let NF = 121;
    let frames = new Array(NF);
    let pending = new Set();
    let cached = 0;
    let want = 0;
    let shown = -1;
    let sparkLen = 0;
    let statsStarted = false;
    let statsStartTs = 0;
    let disposed = false;

    const grab = document.createElement('canvas');
    grab.width = 1280;
    grab.height = 720;
    const gctx = grab.getContext('2d', { alpha: false });

    if (sparkRef.current) {
      sparkLen = sparkRef.current.getTotalLength();
      sparkRef.current.style.strokeDasharray = `${sparkLen}`;
      sparkRef.current.style.strokeDashoffset = `${sparkLen}`;
    }

    const sizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.round(cv.clientWidth * dpr));
      const h = Math.max(1, Math.round(cv.clientHeight * dpr));
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
        shown = -1;
        drawWant();
      }
    };

    const layoutHero = () => {
      const heroCopy = heroCopyRef.current;
      const h1 = h1Ref.current;
      if (!heroCopy || !h1) return;
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (W <= 820) {
        heroCopy.style.top = '';
        h1.style.fontSize = '';
        return;
      }
      const bw = W * 1.06;
      const bh = H * 1.12;
      const k = Math.max(bw / 1600, bh / 900);
      const fernTop = -0.09 * H + (bh - 900 * k) / 2 + 245 * k + 0.06 * H;
      let fs = Math.min(104, 72 * k);
      h1.style.fontSize = `${fs}px`;
      const span = h1.querySelector('.hero-line > span');
      if (span) {
        const w = span.getBoundingClientRect().width;
        if (w > W * 0.86) {
          fs = fs * ((W * 0.86) / w);
          h1.style.fontSize = `${fs}px`;
        }
      }
      const blockHeight = heroCopy.getBoundingClientRect().height;
      heroCopy.style.top = `${fernTop + 0.5 * fs - blockHeight}px`;
    };

    const nearestCached = (target) => {
      if (frames[target]) return target;
      for (let k = 1; k < NF; k++) {
        if (target - k >= 0 && frames[target - k]) return target - k;
        if (target + k < NF && frames[target + k]) return target + k;
      }
      return -1;
    };

    const drawWant = () => {
      if (disposed) return;
      const idx = nearestCached(want);
      if (idx < 0 || idx === shown) return;
      const bmp = frames[idx];
      if (!bmp) return;
      const cw = cv.width;
      const ch = cv.height;
      const bw = bmp.width;
      const bh = bmp.height;
      const scale = Math.max(cw / bw, ch / bh);
      const dw = bw * scale;
      const dh = bh * scale;
      ctx.drawImage(bmp, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
      shown = idx;
    };

    const captureFrame = (i) => {
      if (i < 0 || i >= NF || frames[i] || pending.has(i) || disposed) return;
      pending.add(i);
      try {
        gctx.drawImage(video, 0, 0, grab.width, grab.height);
        createImageBitmap(grab)
          .then((bmp) => {
            pending.delete(i);
            if (disposed || frames[i]) {
              bmp.close();
              return;
            }
            frames[i] = bmp;
            cached++;
            if (nearestCached(want) === i) drawWant();
          })
          .catch(() => {
            pending.delete(i);
          });
      } catch {
        pending.delete(i);
      }
    };

    const fillMissingFrames = (dur) => {
      const missing = [];
      for (let i = 0; i < NF; i++) {
        if (!frames[i]) missing.push(i);
      }
      if (!missing.length || disposed) return;
      let ptr = 0;
      const seekNext = () => {
        if (disposed || ptr >= missing.length) return;
        const idx = missing[ptr++];
        video.currentTime = Math.min(idx / FPS, dur - 0.01);
        video.addEventListener(
          'seeked',
          () => {
            if (!disposed) {
              captureFrame(idx);
              seekNext();
            }
          },
          { once: true }
        );
      };
      seekNext();
    };

    const startCaching = () => {
      const dur = video.duration && isFinite(video.duration) ? video.duration : 5.04;
      NF = Math.max(2, Math.round(dur * FPS));
      frames = new Array(NF);
      captureFrame(0);
      drawWant();

      if (typeof video.requestVideoFrameCallback === 'function') {
        try {
          video.playbackRate = 1.5;
        } catch {
          // ignore
        }
        const onFrame = (_now, meta) => {
          if (disposed) return;
          const i = Math.min(NF - 1, Math.round(meta.mediaTime * FPS));
          if (i > 0 && !frames[i]) {
            captureFrame(i);
          }
          if (!video.ended && cached < NF) {
            video.requestVideoFrameCallback(onFrame);
          } else if (video.ended && cached < NF) {
            fillMissingFrames(dur);
          }
        };
        video.requestVideoFrameCallback(onFrame);
        video.play().catch(() => {});
      } else {
        fillMissingFrames(dur);
      }
    };

    const onLoadedData = () => startCaching();
    if (video.readyState >= 2) startCaching();
    else video.addEventListener('loadeddata', onLoadedData, { once: true });

    // Beat snap points: [Hero, Vision, Landscape+Hotspots, Station07, Solutions]
    const STORY_BEAT_FRACTIONS = [0.0, 0.305, 0.59, 0.94];

    const getBeatScrollTop = (beatIdx) => {
      if (beatIdx >= STORY_BEAT_FRACTIONS.length) {
        return solRef.current
          ? Math.max(0, solRef.current.offsetTop - 16)
          : story.offsetTop + story.offsetHeight - window.innerHeight;
      }
      const denom = Math.max(1, story.offsetHeight - window.innerHeight);
      return Math.round(story.offsetTop + denom * STORY_BEAT_FRACTIONS[beatIdx]);
    };

    const getCurrentProgress = () => {
      const denom = Math.max(1, story.offsetHeight - window.innerHeight);
      return clamp((window.scrollY - story.offsetTop) / denom);
    };

    const getClosestStoryBeat = (p) => {
      let bestIdx = 0;
      let bestDist = Infinity;
      STORY_BEAT_FRACTIONS.forEach((f, idx) => {
        const d = Math.abs(p - f);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      return bestIdx;
    };

    let scrollAnimRaf = 0;
    let isTweeningScroll = false;
    let lastGestureAt = 0;
    let settleTimer = 0;
    let currentBeatIdx = 0;

    const cancelScrollTween = () => {
      if (scrollAnimRaf) {
        cancelAnimationFrame(scrollAnimRaf);
        scrollAnimRaf = 0;
      }
      isTweeningScroll = false;
    };

    const animateToBeat = (beatIdx, duration = 980) => {
      const clampedIdx = clamp(beatIdx, 0, STORY_BEAT_FRACTIONS.length);
      currentBeatIdx = clampedIdx;
      const startY = window.scrollY;
      const targetY = getBeatScrollTop(clampedIdx);
      if (Math.abs(targetY - startY) < 2) {
        window.scrollTo(0, targetY);
        return;
      }
      cancelScrollTween();
      isTweeningScroll = true;
      clearTimeout(settleTimer);
      const t0 = performance.now();
      const step = (now) => {
        if (disposed || !isTweeningScroll) return;
        const raw = clamp((now - t0) / duration);
        const eased = ease(raw);
        window.scrollTo(0, startY + (targetY - startY) * eased);
        if (raw < 1) {
          scrollAnimRaf = requestAnimationFrame(step);
        } else {
          scrollAnimRaf = 0;
          isTweeningScroll = false;
        }
      };
      scrollAnimRaf = requestAnimationFrame(step);
    };

    goToBeatRef.current = animateToBeat;

    let sp = 0;
    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const onPointerMove = (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    };

    const onWheel = (e) => {
      if (e.target && e.target.closest && e.target.closest('.km-panel')) return;
      if (Math.abs(e.deltaY) < 4) return;
      const solTop = solRef.current ? solRef.current.offsetTop : story.offsetTop + story.offsetHeight;
      const dir = e.deltaY > 0 ? 1 : -1;
      const y = window.scrollY;

      // Inside #sol below the top threshold: allow natural free scrolling
      if (y > solTop + 90 || (y >= solTop - 20 && dir > 0)) {
        return;
      }

      e.preventDefault();
      const now = performance.now();
      if (isTweeningScroll || now - lastGestureAt < 580) {
        return;
      }
      lastGestureAt = now;

      if (y >= solTop - 40 && dir < 0) {
        animateToBeat(3, 950);
        return;
      }

      const p = getCurrentProgress();
      const baseBeat = getClosestStoryBeat(p);
      // If user is already past a beat slightly in scroll direction, advance cleanly
      let nextBeat = baseBeat + dir;
      if (dir > 0 && p > STORY_BEAT_FRACTIONS[baseBeat] + 0.04) {
        nextBeat = Math.min(STORY_BEAT_FRACTIONS.length, baseBeat + 1);
      } else if (dir < 0 && p < STORY_BEAT_FRACTIONS[baseBeat] - 0.04) {
        nextBeat = Math.max(0, baseBeat - 1);
      }
      animateToBeat(nextBeat, 980);
    };

    const onKeyDown = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      const solTop = solRef.current ? solRef.current.offsetTop : story.offsetTop + story.offsetHeight;
      if (window.scrollY > solTop + 90) return;
      if (['ArrowDown', 'PageDown', ' '].includes(e.key)) {
        e.preventDefault();
        const nextBeat =
          window.scrollY >= solTop - 40
            ? 4
            : Math.min(4, getClosestStoryBeat(getCurrentProgress()) + 1);
        animateToBeat(nextBeat, 950);
      } else if (['ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        const nextBeat =
          window.scrollY >= solTop - 40
            ? 3
            : Math.max(0, getClosestStoryBeat(getCurrentProgress()) - 1);
        animateToBeat(nextBeat, 950);
      }
    };

    let touchStartY = 0;
    const onTouchStart = (e) => {
      if (e.touches && e.touches.length) touchStartY = e.touches[0].clientY;
    };
    const onTouchEnd = (e) => {
      if (!e.changedTouches || !e.changedTouches.length) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      if (Math.abs(dy) < 30) return;
      const solTop = solRef.current ? solRef.current.offsetTop : story.offsetTop + story.offsetHeight;
      if (window.scrollY > solTop + 90) return;
      const dir = dy > 0 ? 1 : -1;
      if (window.scrollY >= solTop - 40 && dir < 0) {
        animateToBeat(3, 900);
      } else if (window.scrollY < solTop - 20) {
        animateToBeat(clamp(getClosestStoryBeat(getCurrentProgress()) + dir, 0, 4), 900);
      }
    };

    const onScroll = () => {
      setNavScrolled(window.scrollY > 40);
      if (isTweeningScroll) return;
      clearTimeout(settleTimer);
      const solTop = solRef.current ? solRef.current.offsetTop : story.offsetTop + story.offsetHeight;
      if (window.scrollY < solTop - 30) {
        settleTimer = setTimeout(() => {
          if (disposed || isTweeningScroll) return;
          const p = getCurrentProgress();
          const closest = getClosestStoryBeat(p);
          if (Math.abs(p - STORY_BEAT_FRACTIONS[closest]) > 0.025) {
            animateToBeat(closest, 620);
          }
        }, 180);
      }
    };

    const onResize = () => {
      sizeCanvas();
      layoutHero();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    sizeCanvas();
    layoutHero();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(layoutHero);
    }

    const tick = (now) => {
      if (disposed) return;
      const dt = Math.min(64, Math.max(1, now - lastTs));
      lastTs = now;

      const storyRect = story.getBoundingClientRect();
      const denom = Math.max(1, story.offsetHeight - window.innerHeight);
      const p = clamp(-storyRect.top / denom);
      // Track tightly during beat tween so video & overlays glide in lockstep without double-damping lag
      if (isTweeningScroll || Math.abs(p - sp) < 0.0002) {
        sp = p;
      } else {
        sp += (p - sp) * (1 - Math.pow(0.82, dt / 16.7));
      }

      sx += (mx - sx) * 0.06;
      sy += (my - sy) * 0.06;

      const vp = ease(seg(sp, 0.05, 0.7));
      want = Math.round(vp * (NF - 1));
      drawWant();

      const camTransform = `translate3d(${-sx * 18}px, ${
        -sy * 12 + (1 - vp) * window.innerHeight * 0.06
      }px, 0) scale(${1 + 0.02 * (1 - vp)})`;
      if (camRef.current) camRef.current.style.transform = camTransform;
      if (camFRef.current) camFRef.current.style.transform = camTransform;

      const ho = shown < 0 ? 0 : shown === 0 ? seg(sp, 0.06, 0.105) : 1;
      const plateOp = 1 - ho;
      if (plateRef.current) {
        plateRef.current.style.opacity = `${plateOp}`;
        plateRef.current.style.visibility = plateOp <= 0.001 ? 'hidden' : 'visible';
      }
      if (camFRef.current) {
        camFRef.current.style.opacity = `${plateOp}`;
        camFRef.current.style.visibility = plateOp <= 0.001 ? 'hidden' : 'visible';
      }

      // Rocks fly past
      const fp = seg(sp, 0.02, 0.2);
      const fe = fp * fp;
      const updateRock = (el, x, y, d) => {
        if (!el) return;
        if (fp >= 0.999) {
          el.style.visibility = 'hidden';
          return;
        }
        el.style.visibility = 'visible';
        el.style.transform = `translate3d(${x * fp * 70 + sx * -24 * d}vw, ${
          y * fp * 60 + sy * -16 * d
        }vh, 0) scale(${1 + fe * 1.6 * d})`;
        const rBlur = fe * 5 * d;
        el.style.filter = rBlur > 0.15 ? `blur(${rBlur.toFixed(1)}px)` : 'none';
      };
      updateRock(rk1Ref.current, -0.3, -0.6, 1.3);
      updateRock(rk3Ref.current, 1, 0.55, 1.8);

      // L0 & L1 Hero
      const h = seg(sp, 0.02, 0.1);
      if (heroCopyRef.current) {
        heroCopyRef.current.style.transform = `translate3d(${-sx * 10}px, ${
          -h * 80 - sy * 6
        }px, 0) scale(${1 + h * 0.12})`;
        const hBlur = h * 14;
        heroCopyRef.current.style.filter = hBlur > 0.15 ? `blur(${hBlur.toFixed(1)}px)` : 'none';
        heroCopyRef.current.style.opacity = `${1 - h}`;
      }
      if (hudRef.current) {
        hudRef.current.style.transform = `translate3d(${sx * 26}px, ${
          sy * 18 - h * 40
        }px, 0)`;
        hudRef.current.style.opacity = `${1 - seg(sp, 0.02, 0.08)}`;
      }
      const chOp = 1 - seg(sp, 0.01, 0.05);
      if (capRef.current) capRef.current.style.opacity = `${chOp}`;
      if (hintRef.current) hintRef.current.style.opacity = `${chOp}`;
      if (l0Ref.current) l0Ref.current.style.visibility = h >= 1 ? 'hidden' : 'visible';
      if (l1Ref.current) l1Ref.current.style.visibility = h >= 1 ? 'hidden' : 'visible';

      // Fog bank
      const fg = ease(seg(sp, 0.38, 0.47));
      if (fogRef.current) {
        fogRef.current.style.visibility = fg <= 0.001 ? 'hidden' : 'visible';
        fogRef.current.style.opacity = `${fg}`;
        fogRef.current.style.transform = `translate3d(${(fg - 1) * 18 + sx * -10}vw, ${
          sy * -6
        }px, 0)`;
      }

      // L2 Vision
      const vIn = seg(sp, 0.16, 0.27);
      const vOut = seg(sp, 0.34, 0.42);
      const vVis = vIn > 0 && vOut < 1;
      if (l2Ref.current) l2Ref.current.style.visibility = vVis ? 'visible' : 'hidden';
      if (vVis) {
        visionWordRefs.current.forEach((el, i) => {
          if (!el) return;
          const k = clamp(vIn * 1.6 - i * 0.08);
          el.style.transform = `translate3d(0, ${(1 - k) * 30 - vOut * 60}px, 0)`;
          const vBlur = (1 - k) * 12 + vOut * 14;
          el.style.filter = vBlur > 0.15 ? `blur(${vBlur.toFixed(1)}px)` : 'none';
          el.style.opacity = `${k * (1 - vOut)}`;
        });
        const cpOp = clamp(vIn * 2 - 0.6) * (1 - vOut);
        const cpLift = `translate3d(0, ${-vOut * 50}px, 0)`;
        if (visionChipRef.current) {
          visionChipRef.current.style.opacity = `${cpOp}`;
          visionChipRef.current.style.transform = cpLift;
        }
        if (visionPRef.current) {
          visionPRef.current.style.opacity = `${cpOp}`;
          visionPRef.current.style.transform = cpLift;
        }
      }

      // L3 Accounting & Hotspots
      const aIn = seg(sp, 0.45, 0.55);
      const aOut = seg(sp, 0.63, 0.68);
      const aVis = aIn > 0 && aOut < 1;
      if (l3Ref.current) l3Ref.current.style.visibility = aVis ? 'visible' : 'hidden';
      if (aVis) {
        const count = ACCT_WORDS.length;
        acctWordRefs.current.forEach((el, i) => {
          if (!el) return;
          const k = clamp(aIn * 2.2 - (i / count) * 1.2);
          el.style.opacity = `${(0.15 + 0.85 * k) * (1 - aOut)}`;
          const aBlur = (1 - k) * 6 + aOut * 10;
          el.style.filter = aBlur > 0.15 ? `blur(${aBlur.toFixed(1)}px)` : 'none';
        });
        hotspotRefs.current.forEach((el, i) => {
          if (!el) return;
          const k = seg(sp, 0.49 + i * 0.02, 0.53 + i * 0.02);
          el.style.transform = `translate3d(${sx * -30}px, ${sy * -20}px, 0) scale(${
            k * (1 - aOut)
          })`;
        });
      }

      // L4 Station
      const sIn = seg(sp, 0.72, 0.82);
      if (l4Ref.current) l4Ref.current.style.visibility = sIn > 0 ? 'visible' : 'hidden';
      if (sIn > 0) {
        if (credRef.current) {
          credRef.current.style.opacity = `${sIn}`;
          credRef.current.style.transform = `translate3d(0, ${(1 - sIn) * 30}px, 0)`;
          const cBlur = (1 - sIn) * 8;
          credRef.current.style.filter = cBlur > 0.15 ? `blur(${cBlur.toFixed(1)}px)` : 'none';
        }
        const cIn = ease(seg(sp, 0.74, 0.86));
        if (cardRef.current) {
          cardRef.current.style.opacity = `${cIn}`;
          cardRef.current.style.transform = `perspective(900px) translate3d(${sx * -14}px, ${
            (1 - cIn) * 60 + sy * -10
          }px, 0) rotateY(${sx * 8}deg) rotateX(${-sy * 8}deg)`;
        }
        if (cardNumRef.current) {
          cardNumRef.current.textContent = `${Math.round(38 * seg(sp, 0.76, 0.9))}`;
        }
        if (sparkRef.current && sparkLen) {
          sparkRef.current.style.strokeDashoffset = `${sparkLen * (1 - seg(sp, 0.77, 0.92))}`;
        }
        featRefs.current.forEach((el, i) => {
          if (!el) return;
          const k = ease(seg(sp, 0.76 + i * 0.025, 0.82 + i * 0.025));
          el.style.opacity = `${k}`;
          el.style.transform = `translateX(${(1 - k) * 40}px)`;
        });
      }

      // Progress bar
      if (progBarRef.current) {
        progBarRef.current.style.transform = `scaleX(${sp})`;
      }

      // Solutions Stats count-up
      if (!statsStarted && solRef.current) {
        const rect = solRef.current.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.6) {
          statsStarted = true;
          statsStartTs = now;
        }
      }
      if (statsStarted) {
        const t = clamp((now - statsStartTs) / 1600);
        const e = ease(t);
        STATS.forEach((st, i) => {
          const el = statRefs.current[i];
          if (!el) return;
          const val = st.target * e;
          el.textContent = st.comma
            ? Math.round(val).toLocaleString('en-US')
            : val.toFixed(st.decimals);
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cancelScrollTween();
      clearTimeout(settleTimer);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      video.removeEventListener('loadeddata', onLoadedData);
      frames.forEach((bmp) => {
        if (bmp && typeof bmp.close === 'function') bmp.close();
      });
      try {
        video.pause();
      } catch {
        // ignore
      }
    };
  }, []);

  const scrollToBeat = (beatIdx) => {
    if (goToBeatRef.current) {
      goToBeatRef.current(beatIdx, 980);
    }
  };

  const handleCardPointerMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(1000px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
  };

  const handleCardPointerLeave = (e) => {
    e.currentTarget.style.transform = 'perspective(1000px) rotateY(0deg) rotateX(0deg)';
  };

  let visionWordIdx = 0;

  return (
    <div className="min-h-screen bg-[var(--mist)] text-[var(--ink)]">
      {/* Exact Mossline Fixed Navigation */}
      <nav className={`ml-nav ${navScrolled ? 'scrolled' : ''}`}>
        <Link to="/" className="ml-brand">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 2l12 7v14l-12 7-12-7V9z" fill="currentColor" />
            <path
              d="M16 8c-4 4-5 9-1 16 1-5 4-9 8-11-3 0-5 1-7 3 0-3 0-5 0-8z"
              fill="#c6f35c"
            />
          </svg>
          <span>AquaSmart AI</span>
        </Link>

        <div className="ml-menu">
          <button type="button" onClick={() => scrollToBeat(4)}>
            <span>Solutions</span>
            <span className="ml-chev" />
          </button>
          <button type="button" onClick={() => scrollToBeat(2)}>
            <span>Our tech</span>
            <span className="ml-chev" />
          </button>
          <button type="button" onClick={() => scrollToBeat(3)}>
            <span>Telemetry</span>
            <span className="ml-chev" />
          </button>
          <Link to="/dashboard">
            <span>Platform</span>
            <span className="ml-chev" />
          </Link>
        </div>

        <Link to="/dashboard" className="ml-cta">
          <span>OPEN DASHBOARD</span>
          <span className="ml-cta-sq">›</span>
        </Link>
      </nav>

      {/* Scroll Story (640vh) */}
      <section id="story" ref={storyRef}>
        <div className="stage">
          <div className="cam" ref={camRef}>
            <canvas id="cv" ref={cvRef} />
            <img
              ref={plateRef}
              className="plate"
              src={MOSSLINE_ASSETS.heroStill}
              alt="Floating green crop and moss ecosystem island"
            />
            <div className="mist" />
          </div>

          <video
            id="push"
            ref={videoRef}
            src={MOSSLINE_ASSETS.flyInVideo}
            muted
            playsInline
            preload="auto"
            crossOrigin="anonymous"
          />

          {/* Fog bank */}
          <div className="fog" ref={fogRef}>
            <div className="f0" />
            <div className="f1" style={{ backgroundImage: FOG_F1_SVG }} />
            <div className="f2" style={{ backgroundImage: FOG_F2_SVG }} />
          </div>

          {/* L0: Hero headline behind ferns */}
          <div id="L0" className="layer" ref={l0Ref}>
            <div className="hero-copy" ref={heroCopyRef}>
              <span className="chip">Irrigation intelligence</span>
              <h1 ref={h1Ref}>
                <span className="hero-line">
                  <span>Grow More. Waste Less Water.</span>
                </span>
              </h1>
            </div>
          </div>

          {/* Front cut-out island for fern overlap */}
          <div className="cam camF" ref={camFRef}>
            <img src={MOSSLINE_ASSETS.heroCutout} alt="" />
          </div>

          {/* Floating rocks */}
          <div className="rock rk1" ref={rk1Ref}>
            <div className="bob">
              <img src={MOSSLINE_ASSETS.rockSprite} alt="" />
            </div>
          </div>
          <div className="rock rk3" ref={rk3Ref}>
            <div className="bob">
              <img src={MOSSLINE_ASSETS.rockSprite} alt="" />
            </div>
          </div>

          {/* L1: Hero HUD, caption, scroll hint */}
          <div id="L1" className="layer" ref={l1Ref}>
            <div className="hud" ref={hudRef}>
              <span className="cross" />
              <div className="hud-box">
                <span className="chip">Soil telemetry</span>
                <pre>
                  {'LAT  30.9010° N\nLON  75.8573° E\nMOIST 42.8 %'}
                </pre>
              </div>
            </div>

            <div className="cap" ref={capRef}>
              Intelligent irrigation powered by
              <br />
              soil intelligence, weather insights,
              <br />
              and AI-driven scheduling.
            </div>

            <div
              className="hint cursor-pointer"
              ref={hintRef}
              onClick={() => scrollToBeat(1)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') scrollToBeat(1);
              }}
            >
              <span>SCROLL TO EXPLORE</span>
              <span className="hint-circle">
                <span className="hint-chev" />
              </span>
            </div>
          </div>

          {/* L2: Vision */}
          <div id="L2" className="layer" ref={l2Ref}>
            <div className="vision">
              <span className="chip" ref={visionChipRef}>
                Every drop has a purpose
              </span>
              <h2>
                {VISION_LINES.map((line, li) => (
                  <React.Fragment key={li}>
                    {line.map((word) => {
                      const idx = visionWordIdx++;
                      return (
                        <span
                          key={`${li}-${word}`}
                          className="w"
                          ref={(el) => {
                            visionWordRefs.current[idx] = el;
                          }}
                        >
                          {word}
                        </span>
                      );
                    })}
                    {li < VISION_LINES.length - 1 && <br />}
                  </React.Fragment>
                ))}
              </h2>
              <p ref={visionPRef}>
                Smarter watering, healthier crops, and sustainable farming —
                <br />
                built for commercial agriculture.
              </p>
            </div>
          </div>

          {/* L3: Landscape accounting & interactive hotspots */}
          <div id="L3" className="layer" ref={l3Ref}>
            <p className="acct">
              {ACCT_WORDS.map((word, idx) => (
                <span
                  key={idx}
                  className="w"
                  ref={(el) => {
                    acctWordRefs.current[idx] = el;
                  }}
                >
                  {word}
                </span>
              ))}
            </p>

            {HOTSPOTS.map((hs, i) => (
              <div
                key={hs.label}
                className={`hs ${activeHotspot === i ? 'on' : ''}`}
                style={{ left: hs.left, top: hs.top }}
                ref={(el) => {
                  hotspotRefs.current[i] = el;
                }}
                onClick={() => setActiveHotspot(activeHotspot === i ? -1 : i)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    setActiveHotspot(activeHotspot === i ? -1 : i);
                  }
                }}
              >
                <span className="dot" />
                <span className="pill">
                  <span>{hs.label}</span>
                  <em>{hs.value}</em>
                </span>
              </div>
            ))}
          </div>

          {/* L4: Station */}
          <div id="L4" className="layer" ref={l4Ref}>
            <div className="cred" ref={credRef}>
              <span className="cred-tag">✕ Field station 07</span>
              Scientific precision for sustainable crop irrigation
            </div>

            <div className="ml-card" ref={cardRef}>
              <h4>
                Cumulative water
                <br />
                conservation
              </h4>
              <div className="note">Plot 07 · 12 months</div>
              <div className="big-row">
                <span className="big-num" ref={cardNumRef}>
                  0
                </span>
                <span className="unit">% saved</span>
              </div>
              <span className="delta-tag">+142 kL saved</span>

              <svg
                width="214"
                height="70"
                viewBox="0 0 220 70"
                style={{ marginTop: 14, display: 'block', overflow: 'visible' }}
              >
                <polyline
                  ref={sparkRef}
                  fill="none"
                  stroke="#c6f35c"
                  strokeWidth="1.6"
                  points="0,60 30,55 60,57 90,44 120,46 150,30 180,24 214,10"
                />
                <circle cx="90" cy="44" r="2.4" fill="#fff" />
                <circle cx="150" cy="30" r="2.4" fill="#fff" />
                <circle cx="214" cy="10" r="3.4" fill="#c6f35c" />
              </svg>

              <div className="quarters">Q1 · Q2 · Q3 · Q4</div>
            </div>

            <div className="feats">
              {STATION_FEATS.map((f, i) => (
                <div
                  key={f.idx}
                  className={`feat-row ${activeFeat === i ? 'on' : ''}`}
                  ref={(el) => {
                    featRefs.current[i] = el;
                  }}
                  onClick={() => setActiveFeat(i)}
                >
                  <span className="idx">{f.idx}</span>
                  <span>{f.label}</span>
                  <span className="arr">→</span>
                </div>
              ))}
            </div>
          </div>

          <div className="prog">
            <i ref={progBarRef} />
          </div>
        </div>
      </section>

      {/* Beat 5: Solutions white rounded panel sliding up (-30vh) */}
      <section id="sol" ref={solRef}>
        <div className="sol-head">
          <div>
            <span className="chip">Our solutions</span>
            <h2>Validating what your fields need naturally</h2>
          </div>
          <p>
            Soil moisture sensors, live weather feeds, and crop evapotranspiration profiles fused
            into one transparent scheduler — so every litre is justified before a valve opens.
          </p>
        </div>

        <div className="cards">
          {SOLUTION_CARDS.map((card) => (
            <div
              key={card.tag}
              className="scard cursor-pointer"
              onMouseMove={handleCardPointerMove}
              onMouseLeave={handleCardPointerLeave}
              onClick={() => navigate(card.route)}
            >
              <div
                className="scard-bg"
                style={{
                  backgroundImage: `url(${card.bg})`,
                  backgroundPosition: card.bgPos,
                  backgroundSize: card.bgSize,
                }}
              />
              <div className="scard-ov" />
              <div className="scard-top">
                <span className="mono">{card.tag}</span>
                <span className="scard-go">→</span>
              </div>
              <div className="scard-bot">
                <h3>
                  {card.title.split('\n').map((line, i) => (
                    <React.Fragment key={i}>
                      {line}
                      {i === 0 && <br />}
                    </React.Fragment>
                  ))}
                </h3>
                <p>{card.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="stats">
          {STATS.map((st, i) => (
            <div key={st.label} className="stat-cell">
              <div
                className="stat-num"
                ref={(el) => {
                  statRefs.current[i] = el;
                }}
              >
                0
              </div>
              <div className="stat-lbl">{st.label}</div>
            </div>
          ))}
        </div>

        {/* Seamless transition band into Experience B: AquaSmart AI SaaS Dashboard */}
        <div className="mt-16 rounded-2xl bg-[var(--ink)] text-white p-8 md:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 border border-[rgba(198,243,92,0.22)]">
          <div className="max-w-2xl">
            <span className="chip">Experience B · Live Command Platform</span>
            <h3 className="mt-4 text-3xl md:text-4xl font-medium tracking-tight leading-tight">
              Enter the AquaSmart AI Irrigation Operations Suite
            </h3>
            <p className="mt-3 text-sm md:text-base text-[#c5d4ca] leading-relaxed">
              Monitor real-time soil moisture gauges, inspect transparent rule-based irrigation
              decisions, schedule farm watering calendars, track weather rain alerts, and analyze
              water efficiency across Wheat, Rice, Tomato, Cotton, and Maize plots.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2.5 px-5 py-3 rounded-md bg-[var(--lime)] text-[var(--ink)] font-medium text-sm hover:bg-[var(--lime2)] transition-colors cursor-pointer"
              >
                <span>Launch Irrigation Dashboard</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/soil')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-white/20 text-white/90 text-sm hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Activity className="w-4 h-4 text-[var(--lime)]" />
                <span>Soil Telemetry</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/dashboard/irrigation')}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-md border border-white/20 text-white/90 text-sm hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Droplets className="w-4 h-4 text-[var(--lime)]" />
                <span>Irrigation Scheduler</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full lg:w-[380px] shrink-0">
            <div className="rounded-xl bg-white/8 border border-white/12 p-4">
              <Sprout className="w-5 h-5 text-[var(--lime)]" />
              <div className="mt-3 text-lg font-medium">Farms & Crops</div>
              <div className="text-xs text-[#a5b8ac] mt-1">Full CRUD + stage thresholds</div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/12 p-4">
              <CloudRain className="w-5 h-5 text-[var(--lime)]" />
              <div className="mt-3 text-lg font-medium">Rain Overrides</div>
              <div className="text-xs text-[#a5b8ac] mt-1">Forecast-aware cycle delays</div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/12 p-4">
              <Activity className="w-5 h-5 text-[var(--lime)]" />
              <div className="mt-3 text-lg font-medium">Soil Sensors</div>
              <div className="text-xs text-[#a5b8ac] mt-1">Moisture, temp & humidity</div>
            </div>
            <div className="rounded-xl bg-white/8 border border-white/12 p-4">
              <Droplets className="w-5 h-5 text-[var(--lime)]" />
              <div className="mt-3 text-lg font-medium">Water Savings</div>
              <div className="text-xs text-[#a5b8ac] mt-1">Traditional vs Smart charts</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
