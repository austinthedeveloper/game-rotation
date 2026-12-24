// The Setup page. The server reports on files and installs (server/setup.js); this adds the browser and controllers.
import { BIT } from './emulator.js';
import { Console } from './console.js';
import { readDevices, deviceName } from './input.js';
import { SYSTEMS } from './systems.js';
import { connectPhones } from './phones.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const LABELS = { ok: 'Ready', problem: 'Needs fixing', look: 'Worth a look', optional: 'Optional', busy: 'Working on it' };
const EVERY = 3000;

/** Turns `code` and web addresses in a sentence into elements. */
const rich = (text) => text.split(/(`[^`]+`|https?:\/\/\S+)/).filter(Boolean).map((part) => (part[0] === '`' ? el('code', { textContent: part.slice(1, -1) })
  : /^https?:/.test(part) ? el('a', { href: part, target: '_blank', rel: 'noreferrer', textContent: part.replace(/^https?:\/\//, '') }) : part));

const shown = new Map(); // check id -> { node, json, status }
/** Draws a check, leaving it alone if nothing changed so open sections and focus stay put. */
function draw(check) {
  const json = JSON.stringify(check);
  const old = shown.get(check.id);
  if (old?.json === json) return;
  const wasOpen = old?.node.querySelector('details')?.open;
  const { title, status, found, list = [], steps = [], folded } = check;
  const rows = list.length ? el('ul', {}, ...list.map(({ name, note, bad, missing }) => el('li', { className: bad ? 'bad' : missing ? 'missing' : '' }, el('span', { textContent: name }), el('span', { textContent: note })))) : '';
  const details = el('details', { open: old?.status === status ? wasOpen : ['problem', 'look'].includes(status) },
    el('summary', { textContent: folded ? 'Show the list' : 'Instructions' }), folded ? rows : '', el('ol', { className: 'todo' }, ...steps.map((s) => el('li', {}, ...rich(s)))));
  const node = el('li', { className: `check ${status}` },
    el('div', { className: 'check-head' }, el('h2', { textContent: title }), el('span', { className: 'tag', textContent: LABELS[status] })),
    el('p', { textContent: found }), folded ? '' : rows, steps.length ? details : '');
  if (old) old.node.replaceWith(node); else $('checks').append(node);
  shown.set(check.id, { node, json, status, playable: check.playable });
  summarize();
}

let reachable = true;
function summarize() {
  const count = (status) => [...shown.values()].filter((c) => c.status === status).length;
  const problems = count('problem');
  $('summary').classList.toggle('bad', Boolean(problems) || !reachable);
  $('summary').textContent = !reachable ? 'Can\'t reach the game server. In the project folder, run npm start.'
    : problems ? `${problems} ${problems === 1 ? 'thing needs' : 'things need'} fixing before everything works.`
    : !shown.get('levels')?.playable ? (count('busy') ? 'Getting things ready.' : 'Nothing to play yet: none of your games has levels.')
    : count('busy') ? 'You can play now. Some things are still being prepared.'
    : 'You\'re ready to play.';
}

async function checkServer() {
  try {
    const checks = await (await fetch('/api/setup')).json();
    reachable = true;
    checks.forEach(draw);
  } catch {
    reachable = false;
  }
  summarize();
}

/** Starts each emulator here, which is the surest way to know this browser can. */
async function checkBrowser() {
  const check = { id: 'browser', title: 'This browser', steps: ['Use an up-to-date Chrome or Edge', 'Then open this page there'] };
  draw({ ...check, status: 'busy', found: 'Starting the emulators' });
  const lacks = [['WebAssembly' in globalThis, 'run the emulators'], ['AudioWorkletNode' in globalThis, 'play sound'], ['getGamepads' in navigator, 'use controllers'],
    ['groupBy' in Map && 'checkVisibility' in Element.prototype, 'show the lobby']].filter(([has]) => !has).map(([, what]) => what);
  if (lacks.length) return draw({ ...check, status: 'problem', found: `It can't ${lacks.join(', or ')}.` });
  if (shown.get('emulators')?.status !== 'ok') return draw({ ...check, status: 'optional', found: 'This can be checked once the emulators are installed.', steps: [] });
  try {
    const player = new Console();
    for (const system of Object.keys(SYSTEMS)) await player.prepare(system);
    draw({ ...check, status: 'ok', found: 'The emulators start here' });
  } catch (e) {
    draw({ ...check, status: 'problem', found: `The emulators didn't start: ${e.message}` });
  }
}

// ------------------------------------------------------------------ controllers
const NAMES = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', y: 'Y', b: 'B', x: 'X', a: 'A', l: 'L', r: 'R', select: 'Select', start: 'Start' };
const testers = el('div', { id: 'testers' });
const rows = new Map(); // device id -> { node, keys }
let heldSince = 0;

function tester(id, note) {
  const keys = Object.entries(NAMES).map(([button, name]) => [BIT[button], el('span', { textContent: name })]);
  const node = el('div', { className: 'tester' }, el('strong', { textContent: deviceName(id) }), el('small', { textContent: note }), el('div', { className: 'keys' }, ...keys.map(([, k]) => k)));
  testers.append(node);
  return { node, keys };
}

function drawControllers() {
  const devices = readDevices();
  const pads = navigator.getGamepads().filter((p) => p?.connected);
  for (const [id, row] of rows) if (!devices.has(id)) { row.node.remove(); rows.delete(id); }
  for (const [id, mask] of devices) {
    const pad = pads.find((p) => `pad${p.index}` === id);
    if (!rows.has(id)) rows.set(id, tester(id, pad ? pad.id.replace(/\s*\(.*$/, '') : id.startsWith('phone') ? 'Connected over Wi-Fi' : 'Arrows, Z X A S for B A Y X, Q W for L R, Enter for Start, right Shift for Select'));
    for (const [bit, key] of rows.get(id).keys) key.classList.toggle('on', Boolean(mask & bit));
  }
  const odd = pads.filter((p) => p.mapping !== 'standard').length;
  draw({
    id: 'controllers', title: 'Controllers', status: odd ? 'look' : pads.length ? 'ok' : 'optional',
    found: odd ? 'This browser doesn\'t recognize the button layout of at least one controller, so its buttons may be mixed up. Press them to see.'
      : pads.length ? `${pads.length} connected. Press buttons to test them` : 'None yet. Press any button on a controller to wake it up, or play on the keyboard',
    steps: ['Plug the controller in or pair it with this computer, then press a button on it', 'If nothing lights up below, try another USB port or cable, then reload this page',
      'If the wrong buttons light up, switch the controller to its Xbox (XInput) mode if it has one'],
  });
  const { node } = shown.get('controllers');
  if (testers.parentNode !== node) node.append(testers);

  const holding = pads.some((p) => devices.get(`pad${p.index}`) & BIT.start);
  if (!holding) heldSince = 0;
  else if (!heldSince) heldSince = performance.now();
  else if (performance.now() - heldSince > 1000) location.href = '/';
}

connectPhones(() => {});
await checkServer();
drawControllers();
setInterval(drawControllers, 30);
await checkBrowser();
setInterval(() => { if (!document.hidden) checkServer(); }, EVERY);
