import { services, packages, formatPrice } from '../data';

const ICONS: string[] = [
  // 01 мойка: капля
  '<path d="M12 3s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z"/><path d="M9.2 14.6a2.9 2.9 0 0 0 2.8 2.7"/>',
  // 02 полировка: полировальный круг
  '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/><path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2"/>',
  // 03 керамика: искра
  '<path d="M12 2.5c.6 4.9 3.1 7.4 8 8-4.9.6-7.4 3.1-8 8-.6-4.9-3.1-7.4-8-8 4.9-.6 7.4-3.1 8-8Z"/><path d="M19 17.5c.2 1.5.9 2.2 2.4 2.4-1.5.2-2.2.9-2.4 2.4-.2-1.5-.9-2.2-2.4-2.4 1.5-.2 2.2-.9 2.4-2.4Z"/>',
  // 04 химчистка: сиденье
  '<path d="M7 3.5h5a2 2 0 0 1 2 2.2l-.8 7.3H8.2L7 3.5Z"/><path d="M6 13h11.5a2 2 0 0 1 2 2v2.5H6V13Z"/><path d="M8 17.5v3M17 17.5v3"/>',
  // 05 бронеплёнка: щит
  '<path d="M12 3 4.5 6.2v5.3c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6.2L12 3Z"/><path d="m8.8 12 2.2 2.2 4.3-4.4"/>',
  // 06 тонировка: стекло со штриховкой
  '<path d="M3 18 6.6 8.2A3 3 0 0 1 9.4 6.2H18a2 2 0 0 1 2 2V18H3Z"/><path d="M12 6.2V18"/><path d="m14.5 11 3-3M14.5 15.5 20 10"/>',
];

const ARROW = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
const CHECK = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>';

export function renderContent() {
  const sg = document.getElementById('services-grid');
  if (sg) {
    sg.innerHTML = services
      .map(
        (s, i) => `
      <a href="#booking" class="card service trace" data-service="${i}">
        <div class="service__top">
          <span class="service__n">${s.n}</span>
          <span class="badge">от ${formatPrice(s.price)}</span>
        </div>
        <svg class="icon service__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[i]}</svg>
        <h3 class="service__title">${s.title}</h3>
        <p class="service__text">${s.text}</p>
        <span class="service__arrow">${ARROW}</span>
      </a>`,
      )
      .join('');
  }

  const pg = document.getElementById('packages-grid');
  if (pg) {
    pg.innerHTML = packages
      .map(
        (p) => `
      <article class="card package${p.hit ? ' is-hit' : ''}">
        ${p.hit ? '<span class="package__badge">Хит</span>' : ''}
        <h3 class="package__title">${p.title}</h3>
        <div class="package__price" data-price="${p.price}">${formatPrice(p.price)}</div>
        <p class="package__note">за комплекс, седан или кроссовер</p>
        <ul class="package__list">${p.features.map((f) => `<li>${CHECK}<span>${f}</span></li>`).join('')}</ul>
        <a href="#booking" class="btn ${p.hit ? 'btn--accent' : 'btn--ghost'} btn--block" data-magnetic>Выбрать пакет</a>
      </article>`,
      )
      .join('');
  }
}
