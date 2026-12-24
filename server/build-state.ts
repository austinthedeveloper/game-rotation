// Worker: plays a challenge's setup from power-on and saves where it ends up.
import fs from 'node:fs';
import { workerData } from 'node:worker_threads';
import { runSetup } from '../shared/challenge.ts';
import { createEmulator } from './cores.ts';
import { readGame } from './games.ts';
import type { SetupStep } from '../shared/types.ts';

export interface BuildJob { romFile: string; stateFile: string; setup: SetupStep[]; pads?: number }

const { romFile, stateFile, setup, pads } = workerData as BuildJob;
const game = readGame(romFile);
if (!game) throw new Error('This isn\'t a game');
const { system, bytes } = game;
const emu = await createEmulator(system);
emu.skipVideo = true;
emu.loadRom(bytes, pads);
runSetup(emu, setup);
// write then rename so a half-written state is never served
fs.writeFileSync(`${stateFile}.tmp`, emu.saveState());
fs.renameSync(`${stateFile}.tmp`, stateFile);
