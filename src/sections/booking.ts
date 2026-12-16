import { gsap } from 'gsap';
import confetti from 'canvas-confetti';
import { services, times, busySlots, formatPrice } from '../data';
import { reduced } from '../fx/motion';

const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTH_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

interface State {
  service: number | null;
  day: number;
  time: string | null;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

let api: { selectService: (i: number) => void } | null = null;
export const selectService = (i: number) => api?.selectService(i);

export function initBooking() {
  const chipsEl = $('chips-services');
  const daysEl = $('chips-days');
  const timesEl = $('chips-times');
  const phone = $<HTMLInputElement>('phone');
  const btn = $<HTMLButtonElement>('confirm');
  const btnText = btn.querySelector<HTMLElement>('.confirm__text')!;
  const btnCheck = btn.querySelector<SVGElement>('.confirm__check')!;
  const hint = $('sum-hint');
  const form = document.querySelector<HTMLElement>('.summary__form')!;
  const success = document.querySelector<HTMLElement>('.success')!;
  const summary = document.querySelector<HTMLElement>('.summary')!;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  const state: State = { service: null, day: 0, time: null };
  const priceView = { v: 0 };

  /* ---------- Рендер ---------- */
  chipsEl.innerHTML = services
    .map((s, i) => `<button type="button" class="chip" data-i="${i}" aria-pressed="false">${s.title}</button>`)
    .join('');

  daysEl.innerHTML = days
    .map((d, i) => {
      const wd = i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : WD[d.getDay()];
      return `<button type="button" class="day" data-i="${i}" aria-pressed="false">
        <span class="day__wd">${wd}</span><span class="day__num">${d.getDate()}</span><span class="day__m">${MONTH_SHORT[d.getMonth()]}</span>
      </button>`;
    })
    .join('');

  const renderTimes = (animate: boolean) => {
    const busy = busySlots(days[state.day]);
    if (state.time && busy.has(state.time)) state.time = null;
    timesEl.innerHTML = times
      .map((t) => {
        const isBusy = busy.has(t);
        const active = state.time === t;
        return `<button type="button" class="time${active ? ' is-active' : ''}" data-t="${t}" ${isBusy ? 'disabled aria-label="' + t + ', занято"' : ''} aria-pressed="${active}">${t}</button>`;
      })
      .join('');
    if (animate && !reduced) {
      gsap.from(timesEl.children, { opacity: 0, y: 10, duration: 0.45, ease: 'power3.out', stagger: 0.025 });
    }
  };

  const setActive = (wrap: HTMLElement, sel: string, value: string | null) => {
    wrap.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      const on = el.dataset.i === value || el.dataset.t === value;
      el.classList.toggle('is-active', on);
      el.setAttribute('aria-pressed', String(on));
    });
  };

  const phoneDigits = () => phone.value.replace(/\D/g, '');
  const phoneOk = () => phoneDigits().length === 11;

  const missing = () => {
    const m: string[] = [];
    if (state.service === null) m.push('услугу');
    if (!state.time) m.push('время');
    if (!phoneOk()) m.push('телефон');
    return m;
  };

  const updateSummary = () => {
    const d = days[state.day];
    $('sum-service').textContent = state.service !== null ? services[state.service].title : '—';
    $('sum-date').textContent = `${d.getDate()} ${MONTH_GEN[d.getMonth()]}, ${WD[d.getDay()].toLowerCase()}`;
    $('sum-time').textContent = state.time ?? '—';

    const price = state.service !== null ? services[state.service].price : 0;
    const priceEl = $('sum-price');
    const draw = () => (priceEl.textContent = priceView.v ? 'от ' + formatPrice(priceView.v) : '—');
    if (reduced) {
      priceView.v = price;
      draw();
    } else gsap.to(priceView, { v: price, duration: 0.7, ease: 'power3.out', onUpdate: draw });

    const m = missing();
    btn.classList.toggle('is-disabled', m.length > 0);
    hint.textContent = m.length ? `Осталось указать: ${m.join(', ')}` : 'Всё готово. Нажмите, чтобы записаться';
  };

  /* ---------- События ---------- */
  chipsEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.chip');
    if (!b) return;
    state.service = Number(b.dataset.i);
    setActive(chipsEl, '.chip', b.dataset.i!);
    updateSummary();
  });
  daysEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('.day');
    if (!b || Number(b.dataset.i) === state.day) return;
    state.day = Number(b.dataset.i);
    setActive(daysEl, '.day', b.dataset.i!);
    renderTimes(true);
    updateSummary();
  });
  timesEl.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.time');
    if (!b || b.disabled) return;
    state.time = b.dataset.t!;
    setActive(timesEl, '.time', state.time);
    updateSummary();
  });

  // Маска телефона +7 (___) ___-__-__
  phone.addEventListener('input', () => {
    let d = phoneDigits();
    if (d.startsWith('8')) d = '7' + d.slice(1);
    if (d && !d.startsWith('7')) d = '7' + d;
    d = d.slice(0, 11);
    const p = d.slice(1);
    let out = d ? '+7' : '';
    if (p.length) out += ' (' + p.slice(0, 3);
    if (p.length >= 3) out += ')';
    if (p.length > 3) out += ' ' + p.slice(3, 6);
    if (p.length > 6) out += '-' + p.slice(6, 8);
    if (p.length > 8) out += '-' + p.slice(8, 10);
    phone.value = out;
    phone.parentElement!.classList.remove('is-error');
    updateSummary();
  });
  phone.addEventListener('focus', () => {
    if (!phone.value) phone.value = '+7 (';
  });
  phone.addEventListener('blur', () => {
    if (phoneDigits().length <= 1) phone.value = '';
  });

  btn.addEventListener('click', () => {
    if (btn.dataset.busy) return;
    const m = missing();
    if (m.length) {
      if (!phoneOk() && state.service !== null && state.time) {
        phone.parentElement!.classList.add('is-error');
        phone.focus();
      }
      if (!reduced) gsap.fromTo(summary, { x: 0 }, { x: 0, duration: 0.5, ease: 'none', keyframes: { x: [0, -10, 9, -6, 4, 0] } });
      gsap.fromTo(hint, { color: '#ff5a4e' }, { color: '#a5a9b0', duration: 1.4, ease: 'power2.in' });
      return;
    }
    submit();
  });

  /* ---------- Успех ---------- */
  const fireConfetti = () => {
    const r = btn.getBoundingClientRect();
    const origin = { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
    const opts = { origin, colors: ['#81D8D0', '#E9EAEC', '#4FB3AA', '#FFFFFF'], disableForReducedMotion: true, zIndex: 150 };
    confetti({ ...opts, particleCount: 90, spread: 70, startVelocity: 42, scalar: 1.05 });
    setTimeout(() => confetti({ ...opts, particleCount: 60, spread: 120, startVelocity: 30, decay: 0.92, scalar: 0.8 }), 160);
  };

  const fillSuccess = () => {
    const d = days[state.day];
    $('success-title').textContent = `Вы записаны на ${d.getDate()} ${MONTH_GEN[d.getMonth()]} в ${state.time}`;
    $('success-text').innerHTML = `<b>${services[state.service!].title}</b>, от ${formatPrice(services[state.service!].price)}.<br>Перезвоним на ${phone.value} в течение 15 минут.`;
  };

  const submit = () => {
    btn.dataset.busy = '1';
    fillSuccess();
    if (reduced) {
      form.hidden = true;
      success.hidden = false;
      return;
    }
    const w = btn.offsetWidth;
    const tl = gsap.timeline();
    tl.set(btn, { width: w })
      .to(btnText, { opacity: 0, y: -12, duration: 0.25, ease: 'power2.in' })
      .to(btn, { width: 58, paddingLeft: 0, paddingRight: 0, duration: 0.55, ease: 'power3.inOut' }, '-=0.05')
      .to(btnCheck, { strokeDashoffset: 0, duration: 0.4, ease: 'power2.out' })
      .add(fireConfetti, '-=0.15')
      .to(form, { opacity: 0, y: -16, duration: 0.4, ease: 'power2.in' }, '+=0.7')
      .add(() => {
        form.hidden = true;
        success.hidden = false;
      })
      .from(success.children, { opacity: 0, y: 24, duration: 0.7, ease: 'power3.out', stagger: 0.08 })
      .from('.success__icon', { scale: 0.4, duration: 0.8, ease: 'back.out(2)' }, '<');
  };

  $('booking-reset').addEventListener('click', () => {
    state.service = null;
    state.time = null;
    phone.value = '';
    setActive(chipsEl, '.chip', null);
    renderTimes(false);
    gsap.set([btn, btnText, btnCheck, form], { clearProps: 'all' });
    delete btn.dataset.busy;
    success.hidden = true;
    form.hidden = false;
    updateSummary();
    if (!reduced) gsap.from(form, { opacity: 0, y: 16, duration: 0.5, ease: 'power3.out' });
  });

  /* ---------- Старт ---------- */
  setActive(daysEl, '.day', '0');
  renderTimes(false);
  updateSummary();

  api = {
    selectService: (i: number) => {
      state.service = i;
      setActive(chipsEl, '.chip', String(i));
      updateSummary();
    },
  };
}
