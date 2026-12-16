/**
 * Секция «До / после»: две картинки профиля машины (отрендерены из 3D-модели,
 * см. dev/render-compare.html), верхняя («до») обрезается по разделителю.
 * Разделитель тянется мышью, пальцем и стрелками; при первом показе сам проезжает туда-обратно.
 */
import { gsap } from 'gsap';

export function initCompare(reduced: boolean) {
  const root = document.querySelector<HTMLElement>('.cmp');
  if (!root) return;
  const handle = root.querySelector<HTMLElement>('.cmp__handle')!;
  const split = { p: 50 };
  let sweep: gsap.core.Timeline | null = null;

  const setSplit = (p: number) => {
    split.p = Math.min(100, Math.max(0, p));
    root.style.setProperty('--pos', split.p.toFixed(2));
    handle.setAttribute('aria-valuenow', String(Math.round(split.p)));
  };
  const fromX = (x: number) => {
    const r = root.getBoundingClientRect();
    setSplit(((x - r.left) / r.width) * 100);
  };

  // тянуть можно за любое место картинки; вертикальный свайп на телефоне остаётся скроллом
  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' && e.target !== handle && !handle.contains(e.target as Node)) return;
    e.preventDefault();
    sweep?.kill();
    root.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');
    fromX(e.clientX);
  });
  root.addEventListener('pointermove', (e) => root.hasPointerCapture(e.pointerId) && fromX(e.clientX));
  const end = () => root.classList.remove('is-dragging');
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', end);

  handle.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 2;
    const map: Record<string, number> = { ArrowLeft: split.p - step, ArrowRight: split.p + step, Home: 0, End: 100 };
    if (e.key in map) {
      e.preventDefault();
      sweep?.kill();
      setSplit(map[e.key]);
    }
  });

  if (reduced) return;
  const io = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const upd = () => setSplit(split.p);
      sweep = gsap
        .timeline({ delay: 0.4 })
        .to(split, { p: 78, duration: 1.1, ease: 'power2.inOut', onUpdate: upd })
        .to(split, { p: 22, duration: 1.5, ease: 'power2.inOut', onUpdate: upd })
        .to(split, { p: 50, duration: 1.1, ease: 'power3.inOut', onUpdate: upd });
    },
    { threshold: 0.5 },
  );
  io.observe(root);
}
