// What a player sits at: a screen, a speaker, and an emulator for each console played so far.
import { Emulator } from './emulator.js';
import { Speaker } from './audio.js';
import { SYSTEMS } from './systems.js';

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

async function createEmulator(system) {
  const url = `/core/${system}/${SYSTEMS[system].core}`;
  const [{ default: createCore }, wasmBinary, firmware] = await Promise.all([import(`${url}.js`), fetchBytes(`${url}.wasm`), fetchFirmware()]);
  return Emulator.create(createCore, { system, wasmBinary, firmware });
}

export class Console {
  constructor() {
    this.emu = null; // the one being played
    this.emulators = new Map(); // system -> emulator, kept so switching is instant
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'screen';
    this.ctx = this.canvas.getContext('2d', { alpha: false });
    this.speaker = new Speaker();
  }

  /** Loads the emulator for a system. Do this before play starts: insert() needs it. */
  async prepare(system) {
    if (this.emulators.has(system)) return;
    const emu = await createEmulator(system);
    emu.onAudio = (s) => this.speaker.push(s);
    this.emulators.set(system, emu);
  }

  insert({ system, rom, pads = 1 }, bytes) {
    this.emu = this.emulators.get(system);
    const game = `${rom}/${pads}`;
    if (this.emu.game !== game) {
      this.emu.loadRom(bytes, pads);
      this.emu.game = game;
    }
    this.speaker.setRate(this.emu.sampleRate);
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

/** Calls step() at the console's own frame rate whatever the monitor's refresh rate, then draw() once per repaint. */
export function runLoop(step, draw, fps) {
  const FRAME = 1000 / fps;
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
