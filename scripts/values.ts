// Shows what each value of a byte does while a level loads, to find or map out a level selector. One screenshot per value,
// in order.
//
// npm run tool scripts/values.ts <a file holding json>
//   rom, pads, steps  as in scripts/explore.ts: steps end just before the button press that loads a level
//   load              the setup step that loads it, which the byte is held through. Give it `pads` if both players press
//   addr              the byte, such as "0082"
//   from, to          values to try (default 0 to 15)
//   wait              frames to let the level settle before the screenshot (default 200)
//   out               the contact sheet to write, a .png
//   cols              screenshots per row (default 8)
import { boot, failed, inParallel, isTool, readOptions } from './lab.ts';
import { Sheet, shot, type Shot } from './sheet.ts';
import type { SetupStep } from '../shared/level.ts';
import { runSetup } from '../shared/challenge.ts';

interface Options {
  rom: string; pads?: number; steps: SetupStep[]; load: SetupStep; addr: string; from?: number; to?: number; wait?: number; out: string; cols?: number;
}
interface Try { o: Options; value: number }

export async function run({ o, value }: Try): Promise<{ shots: Shot[] }> {
  const emu = await boot(o.rom, o.pads);
  emu.skipVideo = true;
  const load = typeof o.load === 'string' ? { input: o.load } : o.load;
  runSetup(emu, [...o.steps, { ...load, hold: { ...load.hold, [o.addr]: value } }, String(o.wait ?? 200)]);
  emu.skipVideo = false;
  emu.runFrame();
  return { shots: [shot(emu)] };
}

if (isTool(import.meta.url)) {
  const o = readOptions<Options>(process.argv[2]);
  const { from = 0, to = 15 } = o;
  const sheet = new Sheet(o.cols ?? 8);
  const shown: number[] = [];
  await inParallel<Try, Awaited<ReturnType<typeof run>>>(import.meta.url, Array.from({ length: to - from + 1 }, (_, i) => ({ o, value: from + i })), (result, { value }) => {
    if (failed(result)) { console.log(`${value} crashed the game: ${result.error}`); return; }
    sheet.add(...result.shots);
    shown.push(value);
  });
  sheet.save(o.out);
  console.log(`Left to right, top to bottom: ${shown.join(' ')}`);
}
