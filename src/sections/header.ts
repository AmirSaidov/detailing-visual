import type Lenis from 'lenis';

export function initHeader(lenis: Lenis | null) {
  const header = document.querySelector<HTMLElement>('.header')!;
  const burger = document.querySelector<HTMLButtonElement>('.burger')!;
  const menu = document.getElementById('mobile-menu')!;
  const root = document.documentElement;

  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 20);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const setMenu = (open: boolean) => {
    root.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    menu.setAttribute('aria-hidden', String(!open));
    if (open) lenis?.stop();
    else lenis?.start();
  };
  burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  window.addEventListener('keydown', (e) => e.key === 'Escape' && setMenu(false));

  // Плавные якоря через Lenis
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href')!;
    const target = id === '#top' ? document.body : document.querySelector<HTMLElement>(id);
    if (!target) return;
    e.preventDefault();
    setMenu(false);
    const offset = id === '#top' ? 0 : -40;
    if (lenis) lenis.scrollTo(id === '#top' ? 0 : target, { offset, duration: 1.4 });
    else window.scrollTo({ top: id === '#top' ? 0 : target.getBoundingClientRect().top + window.scrollY + offset });
  });
}
