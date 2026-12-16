import './styles/base.css';
import './styles/sections.css';
import './styles/animations.css';
import './styles/compare.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

import { reduced, finePointer } from './fx/motion';
import { createPreloader } from './fx/preloader';
import { initCursor } from './fx/cursor';
import { initMagnetic } from './fx/magnetic';
import { splitChars } from './fx/splitText';
import { renderContent } from './sections/content';
import { mountHero, prepareHeroIntro, heroIntro, heroScroll, heroParallax } from './sections/hero';
import { initMarquee } from './sections/marquee';
import { initCompare } from './sections/compare';
import { initBooking, selectService } from './sections/booking';
import { initHeader } from './sections/header';
import type { Car3D } from './sections/hero3d';
import { formatPrice } from './data';

gsap.registerPlugin(ScrollTrigger);

/* ---------- Плавный скролл ---------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis!.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
// для скрипта записи промо-видео (только в dev-режиме)
if (import.meta.env.DEV) (window as unknown as { __lenis: Lenis | null }).__lenis = lenis;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* ---------- Контент и интерактив ---------- */
renderContent();
mountHero();
initMarquee(() => lenis?.velocity ?? 0);
initCompare(reduced);
initBooking();
initHeader(lenis);

// Клик по карточке услуги: выбираем её в форме записи
document.getElementById('services-grid')?.addEventListener('click', (e) => {
  const card = (e.target as HTMLElement).closest<HTMLElement>('[data-service]');
  if (card) selectService(Number(card.dataset.service));
});

/* ---------- Полоса прогресса скролла ---------- */
gsap.to('.progress__bar', {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: { start: 0, end: 'max', scrub: reduced ? true : 0.3 },
});

/* ---------- Скролл-анимации ---------- */
function scrollAnimations() {
  // Заголовки секций: по буквам снизу вверх
  document.querySelectorAll<HTMLElement>('[data-split]').forEach((title) => {
    const chars = splitChars(title);
    gsap.from(chars, {
      yPercent: 110,
      duration: 0.9,
      ease: 'power4.out',
      stagger: 0.035,
      scrollTrigger: { trigger: title, start: 'top 85%' },
    });
  });

  // Подзаголовки и крупные блоки: мягкий подъём
  gsap.utils.toArray<HTMLElement>('.section__head .eyebrow, .section__sub, .cmp, .booking__steps, .summary, .footer__col').forEach((el) => {
    gsap.from(el, {
      opacity: 0,
      y: 40,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  // Карточки услуг и пакетов: лесенкой
  ['#services-grid', '#packages-grid'].forEach((sel) => {
    const grid = document.querySelector<HTMLElement>(sel);
    if (!grid) return;
    gsap.from(grid.children, {
      opacity: 0,
      y: 70,
      duration: 1,
      ease: 'power3.out',
      stagger: 0.08,
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: grid, start: 'top 82%' },
    });
  });

  // Цены в пакетах досчитываются от 0
  const prices = gsap.utils.toArray<HTMLElement>('.package__price');
  prices.forEach((el) => {
    const target = Number(el.dataset.price);
    const o = { v: 0 };
    const draw = () => (el.textContent = formatPrice(Math.round(o.v / 100) * 100));
    draw();
    gsap.to(o, {
      v: target,
      duration: 1.8,
      ease: 'power3.out',
      onUpdate: draw,
      onComplete: () => {
        o.v = target;
        draw();
      },
      scrollTrigger: { trigger: '#packages-grid', start: 'top 78%' },
    });
  });

  // Огромный логотип в подвале выезжает снизу
  gsap.from('.footer__big', {
    yPercent: 45,
    opacity: 0.2,
    ease: 'none',
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 },
  });

  heroScroll();
}

/* ---------- Старт ---------- */
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
const hasWebGL = webglAvailable();
let car3d: Car3D | null = null;


async function start() {
  if (reduced) {
    document.querySelector('.preloader')?.remove();
    return;
  }

  lenis!.stop();
  const pre = createPreloader();

  // 3D-машина: грузим лениво; не успела за 9 с или нет WebGL — остаётся фото
  const host = document.querySelector<HTMLElement>('.hero__3d');
  if (host && hasWebGL) {
    const load = import('./sections/hero3d')
      .then((m) => m.createCar3D(host, (p) => pre.setProgress(0.1 + p * 0.85)))
      .catch((err) => {
        console.warn('3D отключено:', err);
        return null;
      });
    car3d = await Promise.race([load, new Promise<null>((r) => setTimeout(() => r(null), 9000))]);
    if (car3d) document.querySelector('.hero')!.classList.add('has-3d');
  }

  prepareHeroIntro(!!car3d);
  scrollAnimations();
  heroParallax();
  if (finePointer) {
    initCursor();
    initMagnetic();
  }

  await pre.finish();
  heroIntro(car3d);
  lenis!.start();
  ScrollTrigger.refresh();
}

start();
document.fonts?.ready.then(() => ScrollTrigger.refresh());
