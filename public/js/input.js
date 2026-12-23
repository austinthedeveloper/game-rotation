// Gamepads and keyboard, exposed as button bitmasks with SNES names.
import { BIT } from './emulator.js';

// Standard-mapping gamepad button index -> SNES button, matched by physical position.
const PAD = [
  [0, 'b'], [1, 'a'], [2, 'y'], [3, 'x'], [4, 'l'], [5, 'r'], [6, 'l'], [7, 'r'],
  [8, 'select'], [9, 'start'], [12, 'up'], [13, 'down'], [14, 'left'], [15, 'right'],
];
const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyZ: 'b', KeyX: 'a', KeyA: 'y', KeyS: 'x', KeyQ: 'l', KeyW: 'r', Enter: 'start', ShiftRight: 'select',
};
const DEAD = 0.45;

let keyboard = 0;
const typing = (e) => e.target.closest?.('input, select, textarea');
addEventListener('keydown', (e) => {
  if (!(e.code in KEYS) || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  keyboard |= BIT[KEYS[e.code]];
  // let Enter still activate a focused button
  if (!(e.code === 'Enter' && e.target.closest?.('button, a'))) e.preventDefault();
});
addEventListener('keyup', (e) => { if (e.code in KEYS) keyboard &= ~BIT[KEYS[e.code]]; });
addEventListener('blur', () => { keyboard = 0; });

function readPad(pad) {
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
  const devices = new Map([['keyboard', keyboard]]);
  for (const pad of navigator.getGamepads()) if (pad?.connected) devices.set(`pad${pad.index}`, readPad(pad));
  return devices;
}

export function deviceName(id) {
  return id === 'keyboard' ? 'Keyboard' : `Controller ${Number(id.slice(3)) + 1}`;
}

/** Tracks which buttons were newly pressed since the last call. */
export class Presses {
  #last = new Map();
  poll() {
    const devices = readDevices();
    const pressed = new Map();
    for (const [id, mask] of devices) pressed.set(id, mask & ~(this.#last.get(id) ?? mask));
    this.#last = devices;
    return pressed;
  }
}
