/** Пользователь попросил меньше движения: отключаем все JS-анимации. */
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Есть мышь с точным наведением: включаем курсор, параллакс и магнитные кнопки. */
export const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
