// A player's SNES: emulator + screen + speaker.
import createCore from '/core/snes9x_libretro.js';
import { Emulator } from './emulator.js';
import { Speaker } from './audio.js';

const cache = new Map();
async function fetchBytes(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then(async (r) => {
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? `Could not load ${url}`);
      return new Uint8Array(await r.arrayBuffer());
    }));
    cache.get(url).catch(() => cache.delete(url));
  }
  return cache.get(url);
}
export const fetchRom = (id) => fetchBytes(`/rom/${id}`);
export const fetchState = (id) => fetchBytes(`/state/${id}`);

/** Chip data from the firmware folder, for the few cartridges that need it. */
let firmware;
const fetchFirmware = () => (firmware ??= fetch('/api/firmware').then((r) => r.json()).then((files) => Object.fromEntries(
  Object.entries(files).map(([name, text]) => [name, Uint8Array.from(atob(text), (c) => c.charCodeAt(0))]),
)));

export class Console {
  static async create() {
    const [wasmBinary, chips] = await Promise.all([fetchBytes('/core/snes9x_libretro.wasm'), fetchFirmware()]);
    return new Console(await Emulator.create(createCore, { wasmBinary }, chips));
  }

  constructor(emu) {
    this.emu = emu;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'screen';
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.speaker = new Speaker();
    this.emu.onAudio = (s) => this.speaker.push(s);
    this.romId = null;
  }

  insert(romId, bytes, pads = 1) {
    if (this.romId === romId && this.pads === pads) return;
    this.emu.loadRom(bytes, pads);
    this.romId = romId;
    this.pads = pads;
  }

  /** @param inputs one bitmask for controller 1, or an array with one per controller */
  frame(inputs) {
    this.emu.inputs.fill(0);
    [inputs].flat().forEach((mask, i) => { this.emu.inputs[i] = mask ?? 0; });
    this.emu.runFrame();
  }

  draw() {
    const { width, height, pixels } = this.emu;
    if (!this.image || this.image.width !== width || this.image.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.image = new ImageData(new Uint8ClampedArray(pixels.buffer, 0, width * height * 4), width, height);
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Loads a state and shows its first frame without advancing the game. */
  preview(state) {
    const { onAudio } = this.emu;
    this.emu.onAudio = null;
    this.emu.loadState(state);
    this.frame(0);
    this.draw();
    this.emu.loadState(state);
    this.emu.onAudio = onAudio;
    this.speaker.clear();
  }
}

/** Calls step() at the SNES frame rate whatever the monitor's refresh rate, then draw() once per repaint. */
export function runLoop(step, draw) {
  const FRAME = 1000 / 60.0988;
  let last = performance.now();
  let owed = 0;
  let id = requestAnimationFrame(function tick(now) {
    id = requestAnimationFrame(tick);
    owed = Math.min(owed + now - last, FRAME * 4); // after a stall, slow down rather than spiral
    last = now;
    while (owed >= FRAME) { owed -= FRAME; step(); }
    draw();
  });
  return () => cancelAnimationFrame(id);
}
