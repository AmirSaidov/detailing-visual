import { gsap } from 'gsap';

/**
 * Прелоадер: логотип заливается лаймом по мере реальной загрузки (шрифты + 3D-модель),
 * затем экран уезжает вверх. finish() резолвится в момент начала ухода экрана,
 * чтобы интро героя стартовало внахлёст.
 */
export function createPreloader() {
  const root = document.querySelector<HTMLElement>('.preloader');
  const fill = root?.querySelector<HTMLElement>('.preloader__fill');
  const count = root?.querySelector<HTMLElement>('.preloader__count span');
  const shown = { v: 0 };
  let target = 0;

  const draw = () => {
    if (fill) fill.style.clipPath = `inset(0 ${100 - shown.v}% 0 0)`;
    if (count) count.textContent = String(Math.round(shown.v));
  };
  // плавно догоняем целевой процент; небольшой «фальшивый» прирост, чтобы не стоять на месте
  const tick = () => {
    target = Math.min(Math.max(target, shown.v + 0.08), 96);
    shown.v += (target - shown.v) * 0.12;
    draw();
  };
  if (root) gsap.ticker.add(tick);

  const setProgress = (p: number) => (target = Math.max(target, Math.min(96, p * 100)));

  const fontsReady = Promise.race([document.fonts.load('700 100px Oswald').catch(() => undefined), new Promise((r) => setTimeout(r, 1200))]);

  const finish = () =>
    new Promise<void>((resolve) => {
      if (!root) return resolve();
      fontsReady.then(() => {
        gsap.ticker.remove(tick);
        gsap
          .timeline({ onComplete: () => root.remove() })
          .to(shown, { v: 100, duration: Math.max(0.35, (100 - shown.v) / 120), ease: 'power2.out', onUpdate: draw })
          .add(() => resolve())
          .to(root, { yPercent: -100, duration: 0.6, ease: 'power3.inOut' }, '+=0.05');
      });
    });

  return { setProgress, finish };
}
