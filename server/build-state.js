// Worker: plays a challenge's setup from power-on and saves where it ends up.
import fs from 'node:fs';
import { workerData } from 'node:worker_threads';
import { runSetup } from '../public/js/challenge.js';
import { createEmulator } from './cores.js';
import { readGame } from './games.js';

const { romFile, stateFile, setup, pads } = workerData;
const { system, bytes } = readGame(romFile);
const emu = await createEmulator(system);
emu.skipVideo = true;
emu.loadRom(bytes, pads);
runSetup(emu, setup);
// write then rename so a half-written state is never served
fs.writeFileSync(`${stateFile}.tmp`, emu.saveState());
fs.renameSync(`${stateFile}.tmp`, stateFile);
