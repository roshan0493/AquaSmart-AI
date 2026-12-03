import { useEffect } from 'react';

export function useDashboardMotion(containerRef, pathname) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const observed = new WeakSet();
    const tiltCleanup = [];

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('dash-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -18px 0px' }
    );

    const attachTilt = (el) => {
      if (prefersReduced || el.dataset.dashTiltBound) return;
      if (el.querySelector('.recharts-wrapper, table, form, input, select')) return;
      el.dataset.dashTiltBound = '1';
      el.classList.add('dash-tilt-card');

      const onMove = (e) => {
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        el.style.transform = `perspective(1000px) rotateY(${(x * 3.6).toFixed(2)}deg) rotateX(${(
          -y * 3.6
        ).toFixed(2)}deg) translate3d(0, -3px, 0)`;
      };

      const onLeave = () => {
        el.style.transform = '';
      };

      el.addEventListener('pointermove', onMove, { passive: true });
      el.addEventListener('pointerleave', onLeave, { passive: true });
      tiltCleanup.push(() => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', onLeave);
      });
    };

    const scanElements = () => {
      const pageWrapper = root.querySelector('.dash-page-stage > div');
      const targets = [];

      if (pageWrapper) {
        Array.from(pageWrapper.children).forEach((child, idx) => {
          targets.push({ el: child, delay: Math.min(idx * 65, 280) });
        });
      }

      root.querySelectorAll('.dash-page-stage .grid > div').forEach((card, idx) => {
        const siblingIndex = Array.from(card.parentElement?.children || []).indexOf(card);
        targets.push({
          el: card,
          delay: Math.min((siblingIndex >= 0 ? siblingIndex : idx) * 55, 260),
          isCard: true,
        });
      });

      targets.forEach(({ el, delay, isCard }) => {
        if (isCard) attachTilt(el);
        if (observed.has(el)) return;
        observed.add(el);

        if (prefersReduced) {
          el.classList.add('dash-in');
          return;
        }

        el.style.setProperty('--dash-delay', `${delay}ms`);
        el.classList.add('dash-reveal');

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95) {
          requestAnimationFrame(() => {
            el.classList.add('dash-in');
          });
        } else {
          io.observe(el);
        }
      });
    };

    scanElements();

    const mo = new MutationObserver(() => {
      scanElements();
    });
    mo.observe(root, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
      tiltCleanup.forEach((fn) => fn());
    };
  }, [containerRef, pathname]);
}
