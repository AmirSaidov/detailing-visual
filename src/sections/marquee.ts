import { gsap } from 'gsap';
import { reduced } from '../fx/motion';

const WORDS = ['Полировка', 'Керамика', 'Бронеплёнка', 'Химчистка', 'Тонировка', 'Детейлинг-мойка'];
const STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.8 6.6 4.8 10.6 12 12-7.2 1.4-11.2 5.4-12 12-.8-6.6-4.8-10.6-12-12C7.2 10.6 11.2 6.6 12 0Z"/></svg>';

const BASE_SPEED = 0.07; // px/мс

/**
 * Бесконечная бегущая строка. Скорость растёт со скоростью скролла,
 * направление меняется при прокрутке вверх.
 */
export function initMarquee(getVelocity: () => number) {
  const track = document.querySelector<HTMLElement>('.marquee__track');
  if (!track) return;

  const items = [...WORDS, ...WORDS].map((w) => `<span class="marquee__item">${w}${STAR}</span>`).join('');
  track.innerHTML = `<div class="marquee__group">${items}</div><div class="marquee__group">${items}</div>`;
  if (reduced) return;

  const group = track.firstElementChild as HTMLElement;
  let width = group.offsetWidth;
  new ResizeObserver(() => (width = group.offsetWidth)).observe(group);

  let x = 0;
  let dir = 1;
  let boost = 0;

  gsap.ticker.add((_t, dt) => {
    const v = getVelocity();
    if (Math.abs(v) > 0.4) dir = v > 0 ? 1 : -1;
    const target = Math.min(Math.abs(v) * 0.45, 9);
    boost += (target - boost) * 0.07;
    x -= dir * (1 + boost) * BASE_SPEED * Math.min(dt, 50);
    if (width) x = ((x % width) - width) % width;
    track.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
  });
}
