// Gamepads and keyboard, exposed as button bitmasks with SNES names.
import { BIT, type Button } from '../../shared/buttons.ts';
import { readPhones } from './phones.ts';

// Standard-mapping gamepad button index -> SNES button, matched by physical position.
const PAD: [index: number, button: Button][] = [
  [0, 'b'], [1, 'a'], [2, 'y'], [3, 'x'], [4, 'l'], [5, 'r'], [6, 'l'], [7, 'r'],
  [8, 'select'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'],
];
const KEYS: Partial<Record<string, Button>> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyZ: 'b', KeyX: 'a', KeyA: 'y', KeyS: 'x', KeyQ: 'l', KeyW: 'r', Enter: 'start', ShiftRight: 'select',
};
const DEAD = 0.45;

let keyboard = 0;
/** Whether the key went to something like this. */
const on = (e: KeyboardEvent, what: string) => e.target instanceof Element && e.target.closest(what);
addEventListener('keydown', (e) => {
  const button = KEYS[e.code];
  if (!button || on(e, 'input, select, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Enter' && on(e, 'button, a, summary')) return; // it presses that instead
  keyboard |= BIT[button];
  e.preventDefault();
});
addEventListener('keyup', (e) => { const button = KEYS[e.code]; if (button) keyboard &= ~BIT[button]; });
addEventListener('blur', () => { keyboard = 0; });

function readPad(pad: Gamepad) {
  let mask = 0;
  for (const [i, name] of PAD) if (pad.buttons[i]?.pressed) mask |= BIT[name];
  const [x = 0, y = 0] = pad.axes;
  if (x < -DEAD) mask |= BIT.left;
  if (x > DEAD) mask |= BIT.right;
  if (y < -DEAD) mask |= BIT.up;
  if (y > DEAD) mask |= BIT.down;
  return mask;
}

/** Every connected device: Map of device id -> current button mask. */
export function readDevices() {
  const devices = new Map<string, number>([['keyboard', keyboard], ...readPhones()]);
  for (const pad of navigator.getGamepads()) if (pad?.connected) devices.set(`pad${pad.index}`, readPad(pad));
  return devices;
}

export function deviceName(id: string) {
  return id === 'keyboard' ? 'Keyboard' : id.startsWith('phone') ? `Phone ${id.slice(5)}` : `Controller ${Number(id.slice(3)) + 1}`;
}

const WAYS = BIT.up | BIT.down | BIT.left | BIT.right;

/** Tracks which buttons were newly pressed since the last call. A direction that's held counts again and again. */
export class Presses {
  #last = new Map<string, number>();
  #again = new Map<string, number>(); // device -> when its held direction next counts
  /** Ignores everything held right now until it's let go. */
  reset() { this.#last = readDevices(); this.#again.clear(); }
  poll() {
    const devices = readDevices();
    const pressed = new Map<string, number>();
    const now = performance.now();
    for (const [id, mask] of devices) {
      const last = this.#last.get(id) ?? mask;
      let hits = mask & ~last;
      const way = mask & WAYS;
      if (way !== (last & WAYS)) this.#again.set(id, now + 400);
      else if (now >= (this.#again.get(id) ?? Infinity)) { hits |= way; this.#again.set(id, now + 110); }
      pressed.set(id, hits);
    }
    this.#last = devices;
    return pressed;
  }
}
