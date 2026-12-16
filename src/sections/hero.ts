import { gsap } from 'gsap';
import { reduced, finePointer } from '../fx/motion';
import carUrl from '../assets/car/car.webp';
import type { Car3D } from './hero3d';

/* ---------------------------------------------------------
   Монтирование и анимации героя
   --------------------------------------------------------- */
export function mountHero() {
  const car = document.getElementById('hero-car');
  if (!car) return;
  // разметка машины лежит в index.html (чтобы фото грузилось сразу); здесь только маски.
  // эффекты повторяют силуэт кузова: маска из того же PNG
  car.querySelectorAll<HTMLElement>('.car__fx').forEach((el) => {
    el.style.setProperty('-webkit-mask-image', `url(${carUrl})`);
    el.style.setProperty('mask-image', `url(${carUrl})`);
  });
}

const q = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s)!;
const qa = (s: string) => gsap.utils.toArray<HTMLElement>(s);

/** Начальное состояние перед интро (вызывается, пока висит прелоадер). */
export function prepareHeroIntro(has3d = false) {
  gsap.set('.hero .line', { yPercent: 110 });
  gsap.set(['.hero__pill', '.hero__lead', '.hero__actions'], { opacity: 0, y: 24 });
  if (!has3d) {
    gsap.set('#hero-car', { x: () => -window.innerWidth * 1.05 });
    gsap.set('.wheel-spin', { rotation: -1440, transformOrigin: '50% 50%' });
  }
  gsap.set('.hero__glow', { opacity: 0, scaleX: 0.4 });
  gsap.set('.float-card', { opacity: 0, scale: 0.8 });
}

export function heroIntro(car3d: Car3D | null = null) {
  const tl = gsap.timeline({
    onComplete: () => {
      startLoops();
      car3d?.startLoops();
    },
  });
  tl.to('.hero .line', { yPercent: 0, duration: 1.15, ease: 'power4.out', stagger: 0.13 }, 0)
    .to('.hero__pill', { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 0.05)
    .to(['.hero__lead', '.hero__actions'], { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0.4)
    .add(() => {}, 0)
    .to('.hero__glow', { opacity: 1, scaleX: 1, duration: 1.4, ease: 'power2.out' }, 0.8)
    .to('.float-card', { opacity: 1, scale: 1, duration: 0.9, ease: 'back.out(1.7)', stagger: 0.18 }, car3d ? 2.2 : 1.45);
  if (car3d) car3d.intro(tl, 0.1);
  else {
    tl.to('#hero-car', { x: 0, duration: 1.9, ease: 'power3.out' }, 0.15).to('.wheel-spin', { rotation: 0, duration: 1.9, ease: 'power3.out' }, 0.15);
  }
  return tl;
}

/** Постоянные анимации: блик по кузову и покачивание карточек. */
function startLoops() {
  gsap.fromTo(
    '.car__glare-band',
    { xPercent: -160 },
    { xPercent: 520, duration: 1.4, ease: 'power2.inOut', repeat: -1, repeatDelay: 2.1 },
  );
  gsap.to('.float-card--a', { y: -12, duration: 2.4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  gsap.fromTo('.float-card--b', { y: -6 }, { y: 10, duration: 3.1, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 0.4 });
}

/** Скролл: машина уменьшается и уезжает вправо, заголовок поднимается медленнее. */
export function heroScroll() {
  gsap
    .timeline({
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 },
    })
    .to('.hero__visual', { xPercent: 30, yPercent: -10, scale: 0.6, transformOrigin: '50% 100%', ease: 'none' }, 0)
    .to('.hero__text', { y: () => window.innerHeight * 0.28, opacity: 0.25, ease: 'none' }, 0);
}

/** Параллакс за курсором: слои с data-depth сдвигаются с разной силой. */
export function heroParallax() {
  if (!finePointer || reduced) return;
  const hero = q('.hero');
  const layers = qa('.hero [data-depth]').map((el) => ({
    depth: Number(el.dataset.depth),
    xTo: gsap.quickTo(el, 'x', { duration: 1.1, ease: 'power3' }),
    yTo: gsap.quickTo(el, 'y', { duration: 1.1, ease: 'power3' }),
  }));

  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const nx = (e.clientX / window.innerWidth - 0.5) * 2;
    const ny = (e.clientY / window.innerHeight - 0.5) * 2;
    for (const l of layers) {
      l.xTo(nx * l.depth);
      l.yTo(ny * l.depth * 0.5);
    }
  });
  hero.addEventListener('pointerleave', () => layers.forEach((l) => (l.xTo(0), l.yTo(0))));
}
