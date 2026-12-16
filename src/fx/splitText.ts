/**
 * Разбивает текст элемента на буквы. Каждое слово оборачивается в маску
 * (.split-word с overflow: hidden), чтобы буквы выезжали снизу из-под неё.
 * Вложенные элементы (span, br) сохраняются.
 */
export function splitChars(el: HTMLElement): HTMLElement[] {
  const chars: HTMLElement[] = [];
  if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent?.trim() ?? '');

  const walk = (node: Node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        const parts = (child.textContent ?? '').split(/(\s+)/);
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.append(document.createTextNode(' '));
            continue;
          }
          const word = document.createElement('span');
          word.className = 'split-word';
          word.setAttribute('aria-hidden', 'true');
          for (const ch of part) {
            const c = document.createElement('span');
            c.className = 'split-char';
            c.textContent = ch;
            word.append(c);
            chars.push(c);
          }
          frag.append(word);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        walk(child);
      }
    }
  };

  walk(el);
  return chars;
}
