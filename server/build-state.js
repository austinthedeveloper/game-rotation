// Worker: plays a challenge's setup from power-on and saves where it ends up.
import fs from 'node:fs';
import { workerData } from 'node:worker_threads';
import createCore from 'romdev-platform-snes/wasm/snes9x_libretro.js';
import { Emulator } from '../public/js/emulator.js';
import { runSetup } from '../public/js/challenge.js';
import { readRom, readFirmware } from './library.js';

const { romFile, stateFile, setup, pads } = workerData;
const emu = await Emulator.create(createCore, {}, readFirmware());
emu.skipVideo = true;
emu.loadRom(readRom(romFile), pads);
runSetup(emu, setup);
// write then rename so a half-written state is never served
fs.writeFileSync(`${stateFile}.tmp`, emu.saveState());
fs.renameSync(`${stateFile}.tmp`, stateFile);
