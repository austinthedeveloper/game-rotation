// Small helpers for building pages.

export const $ = (id) => document.getElementById(id);

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Fills a menu, keeping what was chosen. */
export function fillMenu(select, options) {
  const chosen = select.value;
  select.replaceChildren(...options);
  if ([...select.options].some((o) => o.value === chosen)) select.value = chosen;
}

export const option = (value, textContent) => el('option', { value, textContent });
