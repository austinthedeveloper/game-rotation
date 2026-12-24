// What the tools share: games without a screen, and running over many levels at once.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout } from 'node:timers/promises';
import { isMainThread, Worker } from 'node:worker_threads';
import builtIn from '../challenges/index.ts';
import { createEmulator, ROOT } from '../server/cores.ts';
import { readGame, type Game } from '../server/games.ts';
import { Library } from '../server/library.ts';
import type { Challenge } from '../shared/level.ts';

export { ROOT };

let library: Library | undefined;
export const myLibrary = () => (library ??= new Library()); // finding the games means reading them all, so only once

let last: { file: string; game: Game } | undefined; // levels of a game usually come one after another
async function openFile(file: string, pads?: number) {
  if (last?.file !== file) {
    const game = readGame(file);
    if (!game) throw new Error(`${file} isn't a game`);
    last = { file, game };
  }
  const { system, bytes } = last.game;
  const emu = await createEmulator(system);
  emu.loadRom(bytes, pads);
  return emu;
}

/** @param romName any part of the file's name or folder */
export async function boot(romName: string, pads = 1) {
  const file = myLibrary().roms().map((r) => r.file).find((f) => f.toLowerCase().includes(romName.toLowerCase()));
  if (!file) throw new Error(`No ROM matching "${romName}"`);
  return openFile(file, pads);
}

/** A level to do something with, and the paths of its game and its starting point. It can be sent to another thread. */
export interface Job { c: Challenge; rom: string; file: string }

/** The built-in levels whose id matches a pattern and whose ROM is here. */
export function levels(pattern = '', wanted: (c: Challenge) => boolean = () => true): Job[] {
  const files = new Map(myLibrary().roms().map((r) => [r.id, r.file]));
  const list = builtIn.filter((c) => new RegExp(pattern).test(c.id) && wanted(c)).flatMap((c) => {
    const rom = files.get(c.rom);
    return rom ? [{ c, rom, file: myLibrary().stateFile(c) }] : [];
  });
  if (!list.length) throw new Error(`No level matches "${pattern}"`);
  return list;
}

/** Starts a level the way a match does. */
export async function open({ c, rom, file }: Job) {
  const emu = await openFile(rom, c.pads);
  const state = fs.readFileSync(file);
  emu.loadState(state);
  return { emu, state };
}

/** Builds the starting points that are missing. Returns the jobs that are ready, and says what's wrong with the rest. */
export async function build(jobs: Job[]) {
  const ids = new Set(jobs.map((j) => j.c.id));
  let status;
  do {
    if (status) await setTimeout(200);
    status = myLibrary().list().challenges.filter((c) => ids.has(c.id));
  } while (status.some((c) => !c.ready && !c.error && !c.missing));
  for (const c of status) if (!c.ready) console.log(`${c.id}: ${c.error ?? `needs chip data, ${c.missing}`}`);
  const ready = new Set(status.filter((c) => c.ready).map((c) => c.id));
  return jobs.filter((j) => ready.has(j.c.id));
}

/** Whether this file is the one being run, rather than imported by another tool or a worker. */
export const isTool = (url: string) => isMainThread && path.resolve(process.argv[1]) === fileURLToPath(url);

export interface Failure { error: string }
/** What inParallel and its threads say to each other. */
export interface Task<J> { i: number; job: J }
export interface Answer<R> { i: number; result: R | Failure }
export const failed = (result: object): result is Failure => 'error' in result;

/**
 * Hands jobs to the `run` function that a tool's file exports, on several threads at once. Results arrive in the order of
 * the jobs. A job that throws gives a result with an `error` and doesn't stop the others.
 */
export async function inParallel<J, R>(url: string, jobs: J[], onResult: (result: R | Failure, job: J) => void) {
  const results = new Map<number, R | Failure>(); // the ones that are waiting for their turn
  let next = 0;
  let shown = 0;
  const threads = Math.min(jobs.length, Math.max(1, os.availableParallelism() - 2)); // leave some for whoever's at the computer
  await Promise.all(Array.from({ length: threads }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { workerData: url });
    const give = () => { if (next < jobs.length) worker.postMessage({ i: next, job: jobs[next++] } satisfies Task<J>); else worker.postMessage(null); };
    worker.on('message', ({ i, result }: Answer<R>) => {
      results.set(i, result);
      for (let ready = results.get(shown); ready !== undefined; ready = results.get(++shown)) {
        onResult(ready, jobs[shown]);
        results.delete(shown); // screenshots are big
      }
      give();
    }).on('error', reject).on('exit', resolve);
    give();
  })));
}

/** A tool's options: a file with JSON in it, or the JSON itself. */
export function readOptions<T>(arg = ''): T {
  return JSON.parse(arg.trim().startsWith('{') ? arg : fs.readFileSync(arg, 'utf8')) as T;
}
