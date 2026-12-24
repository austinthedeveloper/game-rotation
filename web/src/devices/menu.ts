// Lets a controller work the menus: the d-pad moves between controls, B or A presses the one in focus.
import { BIT, type Button } from '../../../shared/buttons.ts';

const CONTROLS = 'button, select, summary, a[href], input[type="checkbox"]';
const WAYS: [button: Button, dx: number, dy: number][] = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];

type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;

/** Index of the closest box from `from` in direction (dx, dy), or -1. */
export function nearest(from: Box, boxes: Box[], dx: number, dy: number) {
  const gap = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, b0 - a1, a0 - b1);
  const middle = (b: Box) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
  const [x, y] = middle(from);
  let best = -1;
  let least = Infinity;
  boxes.forEach((box, i) => {
    const [bx, by] = middle(box);
    const ahead = dx ? (bx - x) * dx : (by - y) * dy;
    // boxes that overlap along the way we're going are beside us, not ahead
    const clear = dx ? (dx > 0 ? box.left >= from.right - 1 : box.right <= from.left + 1)
      : (dy > 0 ? box.top >= from.bottom - 1 : box.bottom <= from.top + 1);
    if (!clear || ahead <= 0) return;
    const aside = dx ? gap(from.top, from.bottom, box.top, box.bottom) : gap(from.left, from.right, box.left, box.right);
    const drift = dx ? Math.abs(by - y) : Math.abs(bx - x);
    if (dx && aside > 0) return; // left and right stay on the same row
    const cost = ahead + aside * 2 + drift * 0.1;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

function turn(select: HTMLSelectElement, by: number) {
  const n = select.options.length;
  if (!n) return;
  select.selectedIndex = (select.selectedIndex + by + n) % n;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function focus(control?: HTMLElement) {
  document.documentElement.classList.add('steering'); // browsers hide the focus ring after a mouse click
  control?.focus();
  control?.scrollIntoView({ block: 'nearest' });
}
globalThis.addEventListener?.('pointerdown', () => document.documentElement.classList.remove('steering'));

/** Applies newly pressed buttons to the controls inside `root`. `first` gets the focus when nothing has it. */
export function steer(root: HTMLElement, pressed: number, first?: HTMLButtonElement) {
  const controls = [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter((c) => !c.matches(':disabled') && c.checkVisibility());
  const at = controls.find((c) => c === document.activeElement);
  const way = WAYS.find(([name]) => pressed & BIT[name]);
  if (way) {
    if (!at) return focus(first && !first.disabled ? first : controls[0]);
    const others = controls.filter((c) => c !== at);
    const to = nearest(at.getBoundingClientRect(), others.map((c) => c.getBoundingClientRect()), way[1], way[2]);
    if (to >= 0) focus(others[to]);
  } else if (at) {
    const yes = pressed & (BIT.a | BIT.b);
    if (at instanceof HTMLSelectElement) {
      if (yes) turn(at, 1); else if (pressed & (BIT.x | BIT.y)) turn(at, -1);
    } else if (yes) at.click();
  }
}
