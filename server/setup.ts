// What the Setup page reports about this computer: what's installed, what was found, and what to do about the rest.
// The page adds its own checks for the browser and controllers.
import fs from 'node:fs';
import path from 'node:path';
import builtIn from '../challenges/index.ts';
import { SYSTEM_IDS, type SystemId } from '../shared/systems.ts';
import type { Check, LevelInfo, PhonesInfo, RomInfo } from '../shared/types.ts';
import { FIRMWARE, coreVersion, type CoreVersions } from './cores.ts';
import type { Library } from './library.ts';

const NODE = [22, 13]; // the first version that all the packages work with
const NAMES: Record<SystemId, string> = { snes: 'SNES', genesis: 'Genesis' };
/** Chip data by the name challenges use, with the size each version of the file has to be. */
const CHIPS: Record<string, { name: string; files: Record<string, number> }> = { dsp1b: { name: 'DSP-1', files: { 'dsp1b.data.rom': 2048, 'dsp1b.rom': 8192 } } };
const some = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
const baseName = (group: string) => group.split(': ')[0];

export function checkNode(version: string): Check {
  const [major, minor] = version.replace(/^v/, '').split('.').map(Number);
  const ok = major > NODE[0] || (major === NODE[0] && minor >= NODE[1]);
  return {
    id: 'node', title: 'Node.js', status: ok ? 'ok' : 'problem',
    found: ok ? `Version ${version.replace(/^v/, '')}` : `Version ${version.replace(/^v/, '')} is too old. This needs ${NODE.join('.')} or newer.`,
    steps: ['Install the current version from https://nodejs.org', 'Close the window the game server runs in, and run `npm start` again'],
  };
}

export function checkEmulators(versions: CoreVersions): Check {
  const missing = SYSTEM_IDS.filter((s) => !versions[s]);
  return {
    id: 'emulators', title: 'Emulators', status: missing.length ? 'problem' : 'ok',
    found: missing.length ? `Not installed: ${missing.map((s) => NAMES[s]).join(' and ')}` : `${SYSTEM_IDS.map((s) => NAMES[s]).join(' and ')} are installed`,
    steps: ['Stop the game server', 'In the project folder, run `npm install`', 'Run `npm start` again'],
  };
}

export function checkGames({ roms, challenges, skipped, folder }: {
  roms: Pick<RomInfo, 'id' | 'system' | 'name'>[]; challenges: Pick<LevelInfo, 'rom'>[]; skipped: { name: string; problem: string }[]; folder: string;
}): Check {
  const counts = SYSTEM_IDS.map((s) => [roms.filter((r) => r.system === s).length, s] as const).filter(([n]) => n);
  const without = roms.filter((r) => !challenges.some((c) => c.rom === r.id));
  return {
    id: 'games', title: 'Games', status: !roms.length ? 'problem' : skipped.length ? 'look' : 'ok',
    found: roms.length ? `Found ${counts.map(([n, s]) => `${n} ${NAMES[s]}`).join(' and ')} ${roms.length === 1 ? 'game' : 'games'}` : 'No games found yet',
    list: [
      ...skipped.map(({ name, problem }) => ({ name, note: problem, bad: true })),
      ...without.map(({ name }) => ({ name, note: 'No levels for this version. Add your own in the studio' })),
    ],
    steps: [
      `Put your own game files in \`${folder}\`. None come with this project`,
      'SNES games end in .sfc or .smc, and Genesis games in .md, .gen, .bin or .smd. Zip files with one game inside work too',
      'Folders inside it are searched as well, so arrange them any way you like',
    ],
  };
}

/** Every game with built-in levels, by cartridge, and whether it's here. */
export function checkSupported(roms: Pick<RomInfo, 'id'>[]): Check {
  const cartridges = new Map<string, { system: SystemId; names: Set<string> }>();
  for (const { rom, group, system } of builtIn) {
    const cartridge = cartridges.get(rom) ?? { system, names: new Set() };
    cartridge.names.add(baseName(group));
    cartridges.set(rom, cartridge);
  }
  const list = [...cartridges].map(([rom, { system, names }]) => ({ name: [...names].join(', '), system: NAMES[system], have: roms.some((r) => r.id === rom) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const have = list.filter((g) => g.have).length;
  return {
    id: 'supported', folded: true, title: 'Games with built-in levels', status: have === list.length ? 'ok' : 'optional',
    found: `You have ${have} of ${list.length}`,
    list: list.map((g) => ({ name: g.name, note: `${g.system}, ${g.have ? 'found' : 'not found'}`, missing: !g.have })),
    steps: ['You don\'t need them all: the match only uses the ones you have', 'If you have a game that says "not found", yours is probably from another region or a different revision'],
  };
}

export function checkChips({ files, roms, folder }: { files: { name: string; size: number }[]; roms: Pick<RomInfo, 'id'>[]; folder: string }): Check[] {
  return Object.entries(CHIPS).map(([chip, { name, files: sizes }]) => {
    const users = builtIn.filter((c) => c.firmware === chip);
    const games = [...new Set(users.map((c) => baseName(c.group)))].join(', ');
    const needed = users.some((c) => roms.some((r) => r.id === c.rom));
    const good = files.find((f) => sizes[f.name] === f.size);
    const wrongSize = files.find((f) => f.name in sizes);
    const wrongName = files.find((f) => Object.values(sizes).includes(f.size));
    const others = files.filter((f) => !(f.name in sizes));
    const names = Object.keys(sizes);
    return {
      id: `chip-${chip}`, title: `${name} chip data`,
      status: good ? 'ok' : needed ? 'problem' : wrongSize ? 'look' : 'optional',
      found: good ? `${good.name} is in place, for ${games}`
        : wrongSize ? `${wrongSize.name} is ${some(wrongSize.size, 'byte')}, but it should be ${sizes[wrongSize.name].toLocaleString('en-US')}`
        : wrongName ? `${wrongName.name} is the right size, but it needs to be called ${names.find((n) => sizes[n] === wrongName.size)}`
        : `${needed ? 'Missing' : 'Not needed yet'}. Only ${games} uses it${others.length ? `. Found ${others.map((f) => f.name).join(', ')}, which isn't it` : ''}`,
      steps: [
        `${games} had an extra chip in the cartridge, and the emulator needs a copy of its data. You have to supply your own, dumped from a cartridge you own`,
        `Put one of these in \`${folder}\`, named exactly like this: ${names.map((n) => `\`${n}\` (${some(sizes[n], 'byte')})`).join(' or ')}`,
        'If you replaced a file that was wrong, restart the game server too',
      ],
    };
  });
}

export function checkLevels(challenges: Pick<LevelInfo, 'group' | 'title' | 'ready' | 'missing' | 'error'>[]): Check {
  const usable = challenges.filter((c) => !c.missing);
  const failed = usable.filter((c) => c.error);
  const ready = usable.filter((c) => c.ready).length;
  const left = usable.length - ready - failed.length;
  return {
    id: 'levels', title: 'Levels', status: failed.length ? 'problem' : left ? 'busy' : usable.length ? 'ok' : 'optional',
    playable: ready > 0,
    found: !usable.length ? (challenges.length ? 'Waiting for the chip data above' : 'These are prepared once you add a game that has levels')
      : `${ready} of ${usable.length} ready${left ? '. The rest are being prepared now' : ''}`,
    list: [
      ...failed.slice(0, 5).map((c) => ({ name: `${c.group}: ${c.title}`, note: c.error ?? '', bad: true })),
      ...(failed.length > 5 ? [{ name: `And ${failed.length - 5} more`, note: '', bad: true }] : []),
    ],
    steps: ['This happens by itself, and only the first time. It can take a few minutes', 'If some couldn\'t be prepared, fix anything listed above, then restart the game server to try again'],
  };
}

export function checkPhones({ on, port, code, addresses, connected }: PhonesInfo): Check {
  return {
    id: 'phones', title: 'Phones as controllers', status: on && addresses.length ? 'ok' : 'optional',
    found: !addresses.length ? 'This computer isn\'t on a network, so phones can\'t reach it'
      : on ? `On, at ${addresses[0]}:${port} with the code ${code}. ${some(connected, 'phone')} connected` : 'Off. For anyone without a controller',
    steps: [
      'In the lobby, choose Use a phone, then scan the code with the phone\'s camera',
      'The phone has to be on the same Wi-Fi as this computer. Guest networks usually keep devices apart',
      'If Windows asks whether to let Node.js through the firewall, allow it. Windows marks each network private or public, and it has to be allowed on the kind you use',
      `If the page never opens, look for Node.js under "Allow an app through Windows Firewall", and check that nothing else blocks port ${port}`,
      ...(addresses.length > 1 ? [`This computer has several addresses. If one doesn't work, try ${addresses.slice(1).map((a) => `\`http://${a}:${port}\``).join(' or ')}`] : []),
    ],
  };
}

export function checkSetup(library: Library, phones: PhonesInfo) {
  const { roms, challenges } = library.list();
  const files = !fs.existsSync(FIRMWARE) ? [] : fs.readdirSync(FIRMWARE, { withFileTypes: true })
    .filter((f) => f.isFile() && f.name !== 'README.md' && !f.name.startsWith('.'))
    .map((f) => ({ name: f.name, size: fs.statSync(path.join(FIRMWARE, f.name)).size }));
  return [
    checkNode(process.version),
    checkEmulators(coreVersion),
    checkGames({ roms, challenges, skipped: library.skipped(), folder: library.games }),
    ...checkChips({ files, roms, folder: FIRMWARE }),
    checkLevels(challenges),
    checkSupported(roms),
    checkPhones(phones),
  ];
}
