// What the tools share: games without a screen, contact sheets, and running over many levels at once.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { isMainThread, Worker } from 'node:worker_threads';
import builtIn from '../challenges/index.js';
import { createEmulator, ROOT } from '../server/cores.js';
import { readGame } from '../server/games.js';
import { Library } from '../server/library.js';

export { ROOT };

let library;
export const myLibrary = () => (library ??= new Library()); // finding the games means reading them all, so only once

let last = {}; // levels of a game usually come one after another
async function openFile(file, pads) {
  if (last.file !== file) last = { file, game: readGame(file) };
  const { system, bytes } = last.game;
  const emu = await createEmulator(system);
  emu.loadRom(bytes, pads);
  return emu;
}

/** @param romName any part of the file's name or folder */
export async function boot(romName, pads = 1) {
  const file = myLibrary().roms().map((r) => r.file).find((f) => f.toLowerCase().includes(romName.toLowerCase()));
  if (!file) throw new Error(`No ROM matching "${romName}"`);
  return openFile(file, pads);
}

/**
 * The built-in levels whose id matches a pattern and whose ROM is here, as jobs: { c: the challenge, rom, file }, with the
 * paths of its game and its starting point. A job can be sent to another thread, and open() takes one.
 */
export function levels(pattern = '', wanted = () => true) {
  const files = new Map(myLibrary().roms().map((r) => [r.id, r.file]));
  const list = builtIn.filter((c) => files.has(c.rom) && new RegExp(pattern).test(c.id) && wanted(c));
  if (!list.length) throw new Error(`No level matches "${pattern}"`);
  return list.map((c) => ({ c, rom: files.get(c.rom), file: myLibrary().stateFile(c) }));
}

/** Starts a level the way a match does. Returns { emu, state }. */
export async function open({ c, rom, file }) {
  const emu = await openFile(rom, c.pads);
  const state = fs.readFileSync(file);
  emu.loadState(state);
  return { emu, state };
}

/** Builds the starting points that are missing. Returns the jobs that are ready, and says what's wrong with the rest. */
export async function build(jobs) {
  const ids = new Set(jobs.map((j) => j.c.id));
  let status;
  do {
    if (status) await new Promise((r) => { setTimeout(r, 200); });
    status = myLibrary().list().challenges.filter((c) => ids.has(c.id));
  } while (status.some((c) => !c.ready && !c.error && !c.missing));
  for (const c of status) if (!c.ready) console.log(`${c.id}: ${c.error ?? `needs chip data, ${c.missing}`}`);
  const ready = new Set(status.filter((c) => c.ready).map((c) => c.id));
  return jobs.filter((j) => ready.has(j.c.id));
}

/** Whether this file is the one being run, rather than imported by another tool or a worker. */
export const isTool = (url) => isMainThread && path.resolve(process.argv[1]) === fileURLToPath(url);

/**
 * Hands jobs to the `run` function that a tool's file exports, on several threads at once. Results arrive in the order of
 * the jobs: onResult(result, job). A job that throws gives { error } and doesn't stop the others.
 */
export async function inParallel(url, jobs, onResult) {
  const results = [];
  let next = 0;
  let shown = 0;
  const threads = Math.min(jobs.length, Math.max(1, os.availableParallelism() - 2)); // leave some for whoever's at the computer
  await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { workerData: url });
    const give = () => { if (next < jobs.length) worker.postMessage({ i: next, job: jobs[next++] }); else worker.postMessage(null); };
    worker.on('message', ({ i, result }) => {
      results[i] = { result };
      for (; results[shown]; shown++) {
        onResult(results[shown].result, jobs[shown]);
        results[shown] = {}; // screenshots are big
      }
      give();
    }).on('error', reject).on('exit', resolve);
    give();
  })));
}

const TILE = 320; // the widest picture any console makes

/** A screenshot for a Sheet: { px, width }. */
export function shot(emu) {
  const px = new Uint32Array(TILE * 224);
  const sx = emu.width > 400 ? 2 : 1; // high-resolution screens are shown at half size
  const sy = emu.height > 300 ? 2 : 1;
  const width = Math.min(TILE, emu.width / sx);
  for (let y = 0; y < Math.min(224, emu.height / sy); y++) {
    for (let x = 0; x < width; x++) px[y * TILE + x] = emu.pixels[y * sy * emu.width + x * sx];
  }
  return { px, width };
}

/** Collects screenshots into one contact-sheet PNG. */
export class Sheet {
  constructor(columns = 6) { this.columns = columns; this.shots = []; this.width = 0; }
  add(...shots) {
    for (const { px, width } of shots) { this.shots.push(px); this.width = Math.max(this.width, width); }
  }
  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const cols = Math.min(this.columns, this.shots.length);
    const w = cols * (this.width + 4);
    const h = Math.ceil(this.shots.length / cols) * 228;
    const raw = Buffer.alloc(h * (w * 3 + 1));
    this.shots.forEach((px, i) => {
      const ox = (i % cols) * (this.width + 4), oy = Math.floor(i / cols) * 228;
      for (let y = 0; y < 224; y++) for (let x = 0; x < this.width; x++) {
        const c = px[y * TILE + x], o = (oy + y) * (w * 3 + 1) + 1 + (ox + x) * 3;
        raw[o] = c & 255; raw[o + 1] = (c >> 8) & 255; raw[o + 2] = (c >> 16) & 255;
      }
    });
    const chunk = (type, data) => {
      const body = Buffer.concat([Buffer.from(type), data]);
      const out = Buffer.alloc(body.length + 8);
      out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(zlib.crc32(body), body.length + 4);
      return out;
    };
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
  }
}

/**
 * One contact sheet for each game, a row for each level: `add(id, shots)` in order, then `done()`. Each is saved once the next
 * game starts, named after the start of its ids. Without a folder it does nothing.
 */
export function sheets(folder, columns, prefix = '') {
  let game = null;
  let sheet = null;
  const done = () => { if (sheet) sheet.save(path.join(folder, `${prefix}${game}.png`)); sheet = null; };
  return {
    add(id, shots) {
      if (!folder || !shots?.length) return;
      const now = id.split('-')[0];
      if (sheet && now !== game) done();
      game = now;
      sheet ??= new Sheet(columns);
      sheet.add(...shots);
    },
    done,
  };
}
