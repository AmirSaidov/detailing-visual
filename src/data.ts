export interface Service {
  n: string;
  title: string;
  price: number;
  text: string;
}

export interface Package {
  title: string;
  price: number;
  features: string[];
  hit?: boolean;
}

export const services: Service[] = [
  { n: '01', title: 'Детейлинг-мойка', price: 3500,  text: 'Бесконтактная пена, ручная мойка двумя вёдрами, очистка дисков' },
  { n: '02', title: 'Полировка',       price: 18000, text: 'Убираем голограммы, царапины и паутинку — кузов как из салона' },
  { n: '03', title: 'Керамика',        price: 25000, text: 'Стойкий блеск и гидрофоб: грязь и вода скатываются сами' },
  { n: '04', title: 'Химчистка',       price: 12000, text: 'Салон, потолок, кожа и пластик — с защитой и кондиционером' },
  { n: '05', title: 'Бронеплёнка',     price: 60000, text: 'Защита от сколов и царапин на зонах риска или всём кузове' },
  { n: '06', title: 'Тонировка',       price: 8000,  text: 'Плёнки по ГОСТу, атермальные и зеркальные варианты' },
];

export const packages: Package[] = [
  { title: 'Свежесть', price: 6900,  features: ['Детейлинг-мойка', 'Чистка салона пылесосом', 'Защитный воск'] },
  { title: 'Блеск',    price: 24900, features: ['Двухэтапная полировка', 'Керамика 1 слой', 'Химчистка сидений', 'Обработка дисков'], hit: true },
  { title: 'Защита',   price: 89000, features: ['Бронеплёнка на капот и бампер', 'Керамика 3 слоя', 'Полная химчистка', 'Гарантия 5 лет'] },
];

export const times = ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00'];

/** Детерминированный ГПСЧ (mulberry32): одна и та же дата всегда даёт одни и те же занятые слоты. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Занятые слоты для даты: псевдослучайно от даты, ~30–40% слотов, минимум 3 свободных. */
export function busySlots(date: Date): Set<string> {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const rand = mulberry32(seed);
  const busy = new Set<string>();
  for (const t of times) if (rand() < 0.36) busy.add(t);
  while (times.length - busy.size < 3) busy.delete([...busy][0]);
  return busy;
}

export const formatPrice = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/[\s  ]/g, ' ') + ' ₽';
