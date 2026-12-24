// Small helpers for building pages.

/** The element with this id. Give its tag too for what only that kind of element has, such as a menu's value. */
export function $(id: string): HTMLElement;
export function $<K extends keyof HTMLElementTagNameMap>(id: string, tag: K): HTMLElementTagNameMap[K];
export function $(id: string, tag?: string) {
  const node = document.getElementById(id);
  if (!node || (tag && node.localName !== tag)) throw new Error(`The page has no ${tag ?? 'element'} called ${id}`);
  return node;
}

type Props<T> = Omit<Partial<T>, 'textContent'> & { textContent?: string | number };

/** Makes an element. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props<HTMLElementTagNameMap[K]>, ...children: (Node | string)[]) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

export const wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

/** Fills a menu, keeping what was chosen. */
export function fillMenu(select: HTMLSelectElement, options: (HTMLOptionElement | HTMLOptGroupElement)[]) {
  const chosen = select.value;
  select.replaceChildren(...options);
  if ([...select.options].some((o) => o.value === chosen)) select.value = chosen;
}

export const option = (value: string, textContent: string) => el('option', { value, textContent });
