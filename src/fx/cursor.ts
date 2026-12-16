import { gsap } from 'gsap';

/** Свой курсор: точка акцентного цвета, над кнопками и карточками увеличивается и становится полупрозрачной. */
export function initCursor() {
  const cursor = document.querySelector<HTMLElement>('.cursor');
  if (!cursor) return;
  const label = cursor.querySelector<HTMLElement>('.cursor__label')!;
  document.documentElement.classList.add('has-cursor');

  gsap.set(cursor, { x: -100, y: -100 });
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    xTo(e.clientX);
    yTo(e.clientY);
  });

  const hoverSel = 'a, button:not(:disabled), .card, input, [data-cursor]';
  document.addEventListener('pointerover', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLElement>(hoverSel);
    const drag = t?.dataset.cursor === 'drag';
    cursor.classList.toggle('is-drag', !!drag);
    cursor.classList.toggle('is-hover', !!t && !drag);
    label.textContent = drag ? 'тяни' : '';
  });
  document.documentElement.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.documentElement.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
}
