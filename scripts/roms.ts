// Lists the ROMs in games/ with the id a challenge needs, and how many built-in challenges each has.
import builtIn from '../challenges/index.ts';
import { Library } from '../server/library.ts';

for (const r of new Library().roms()) {
  console.log(`${r.id}  ${String(builtIn.filter((c) => c.rom === r.id).length).padStart(3)}  ${r.system.padEnd(7)}  ${r.name}`);
}
