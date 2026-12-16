import { gsap } from 'gsap';

const RADIUS = 80;
const STRENGTH = 0.35;

/** Магнитные кнопки: в радиусе 80px от края кнопка тянется к курсору. */
export function initMagnetic() {
  const items = [...document.querySelectorAll<HTMLElement>('[data-magnetic]')].map((el) => ({
    el,
    xTo: gsap.quickTo(el, 'x', { duration: 0.6, ease: 'power3' }),
    yTo: gsap.quickTo(el, 'y', { duration: 0.6, ease: 'power3' }),
    active: false,
  }));

  let mx = 0;
  let my = 0;
  let queued = false;

  const update = () => {
    queued = false;
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      if (!r.width) continue;
      // текущий сдвиг вычитаем, чтобы считать от исходного положения
      const ox = Number(gsap.getProperty(it.el, 'x')) || 0;
      const oy = Number(gsap.getProperty(it.el, 'y')) || 0;
      const left = r.left - ox;
      const top = r.top - oy;
      const dx = Math.max(left - mx, 0, mx - (left + r.width));
      const dy = Math.max(top - my, 0, my - (top + r.height));
      const dist = Math.hypot(dx, dy);

      if (dist < RADIUS) {
        const k = STRENGTH * (1 - dist / RADIUS);
        it.xTo((mx - (left + r.width / 2)) * k);
        it.yTo((my - (top + r.height / 2)) * k);
        it.active = true;
      } else if (it.active) {
        it.xTo(0);
        it.yTo(0);
        it.active = false;
      }
    }
  };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mx = e.clientX;
    my = e.clientY;
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  });
}
