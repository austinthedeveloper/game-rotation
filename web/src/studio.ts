// The challenge studio: play a game to where a level should start, and find its score by what's on screen.
import { findValue, readValue } from '../../shared/challenge.ts';
import type { CustomLevel, LibraryInfo } from '../../shared/api.ts';
import type { Difficulty, ValueSpec } from '../../shared/level.ts';
import { messageOf } from '../../shared/text.ts';
import { startAudio } from './devices/audio.ts';
import { Console, fetchRom, runLoop } from './devices/console.ts';
import { readDevices } from './devices/input.ts';
import { deleteLevel, get, post } from './ui/api.ts';
import { $, el } from './ui/dom.ts';

const say = (text: string) => { $('note').textContent = text; };
let library: LibraryInfo = { roms: [], challenges: [] };
const machine = new Console();
let romId: string | null = null;
let paused = false;
let fast = false;
let start: Uint8Array | null = null;

/** A place that could hold the number. `offset` is how far what's stored is from what's shown. */
type Candidate = ValueSpec & { offset?: number };

/** Byte-sized search: games often store lives as shown, or one lower. */
function findLives(ram: Uint8Array, value: number) {
  const found: Candidate[] = [];
  for (let a = 0; a < 0x10000; a++) {
    if (ram[a] === value || ram[a] === value - 1) found.push({ addr: a.toString(16).padStart(4, '0'), size: 1, offset: value - ram[a] });
  }
  return found;
}

/** The number a place would show on screen right now. */
const shownBy = (ram: Uint8Array, s: Candidate) => readValue(ram, s) + (s.offset ?? 0);

/** Narrows candidates each time the player reports what is on screen. */
class Search {
  readonly #name: 'score' | 'lives';
  readonly #find: (ram: Uint8Array, value: number) => Candidate[];
  #list: Candidate[] = []; // empty before the first search
  readonly #seen = new Set<number>();
  #text?: string;

  constructor(name: 'score' | 'lives', find: (ram: Uint8Array, value: number) => Candidate[]) {
    this.#name = name;
    this.#find = find;
    $(`${name}-form`).onsubmit = (e) => { e.preventDefault(); this.search($(name, 'input').value); };
    $(`${name}-clear`).onclick = () => this.clear();
  }
  clear() { this.#forget(this.#name === 'score' ? 'Start with a score above zero' : 'Not set'); }
  #forget(text: string) { this.#list = []; this.#seen.clear(); this.#show(text); }
  search(text: string) {
    if (!romId || !/^\d+$/.test(text.trim())) return this.#show('Type the number shown on screen');
    const value = Number(text);
    if (!this.#list.length && value < 1) return this.#show('Start with a number above zero');
    const ram = machine.emu.ram;
    this.#list = this.#list.length ? this.#list.filter((s) => shownBy(ram, s) === value) : this.#find(ram, value);
    if (!this.#list.length) return this.#forget('No match. Check the number and start again.');
    this.#seen.add(value);
    this.#show();
  }
  /** Prefer widths that won't overflow: 3 bytes for binary/BCD, 6 for one digit per byte. */
  get #best(): Candidate | undefined {
    const off = (s: Candidate) => Math.abs(s.size - (s.format === 'digits' ? 6 : 3));
    return this.#list.length ? this.#list.reduce((a, b) => (off(b) < off(a) ? b : a)) : undefined;
  }
  /** One reading matches lots of memory by chance, so insist on two different values. */
  get confirmed() { return this.#seen.size > 1 ? this.#best : undefined; }
  #show(text?: string) {
    this.#text = text;
    this.live();
    updateSave();
  }
  /** Shows what the best guess reads now. */
  live() {
    const best = this.#best;
    const out = $(`${this.#name}-out`);
    const text = this.#text ?? (!best ? ''
      : `${this.#list.length} ${this.#list.length === 1 ? 'match' : 'matches'}. Best guess reads ${shownBy(machine.emu.ram, best)} right now. ${this.confirmed ? 'Keep playing: if it stops following the screen, search again.' : 'Search again once the number on screen has changed.'}`);
    if (out.textContent !== text) out.textContent = text;
  }
}
const score = new Search('score', findValue);
const lives = new Search('lives', findLives);

function updateSave() {
  $('mark', 'button').disabled = !romId;
  $('retry', 'button').disabled = !start;
  $('save', 'button').disabled = !start || !score.confirmed;
}

async function insert(id: string) {
  const game = library.roms.find((r) => r.id === id);
  if (!game) return;
  try {
    startAudio().catch(() => {});
    say('Loading');
    const { system, name } = game;
    const [bytes] = await Promise.all([fetchRom(id), machine.prepare(system)]);
    romId = null; // nothing runs if this one won't load
    machine.insert({ system, rom: id }, bytes);
    romId = id;
    $('screen').replaceChildren(machine.canvas);
    start = null;
    $('mark-out').textContent = 'No start marked';
    score.clear();
    lives.clear();
    $('group', 'input').value = name;
    say('Controller or keyboard: arrows, Z X A S for B A Y X, Enter for Start.');
    $('rom').blur();
  } catch (e) { say(messageOf(e)); updateSave(); }
}

$('rom').onchange = () => { void insert($('rom', 'select').value); };
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; $('pause').blur(); };
$('fast').onclick = () => { fast = !fast; $('fast').ariaPressed = String(fast); $('fast').textContent = fast ? 'Normal speed' : 'Fast forward'; $('fast').blur(); };
$('reset').onclick = () => { if (romId) machine.emu.reset(); $('reset').blur(); };
$('mark').onclick = () => {
  start = machine.emu.saveState();
  $('mark-out').textContent = 'Start marked. Mark again to replace it.';
  $('mark').blur();
  updateSave();
};
$('retry').onclick = () => { if (start) machine.emu.loadState(start); $('retry').blur(); };

/** Bytes as base64 text. */
const toBase64 = (bytes: Uint8Array) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve((reader.result as string).split(',')[1]);
  reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
  reader.readAsDataURL(new Blob([new Uint8Array(bytes)]));
});

$('save').onclick = async () => {
  if (!start || !romId) return;
  $('save', 'button').disabled = true;
  try {
    const level: CustomLevel = {
      rom: romId, group: $('group', 'input').value, title: $('title', 'input').value, goal: $('goal', 'input').value,
      difficulty: Number($('difficulty', 'select').value) as Difficulty, score: score.confirmed, lives: lives.confirmed, state: await toBase64(start),
    };
    const saved = await post('custom', level);
    say(`Saved "${saved.title}". It's in the rotation now.`);
    await refresh();
  } catch (e) { say(`Could not save: ${messageOf(e)}`); }
  updateSave();
};

async function refresh() {
  library = await get('library');
  const mine = library.challenges.filter((c) => c.custom);
  $('mine').replaceChildren(...mine.map((c) => {
    const del = el('button', { textContent: 'Delete' });
    del.onclick = async () => {
      if (!confirm(`Delete "${c.title}"? This can't be undone.`)) return;
      await deleteLevel(c.id);
      await refresh();
    };
    return el('li', {}, `${c.group}: ${c.title}`, del);
  }));
  if (!mine.length) $('mine').textContent = 'None yet';
}

await refresh();
$('rom').replaceChildren(new Option('Choose a game', ''), ...library.roms.map((r) => new Option(r.name, r.id)));
updateSave();
let tick = 0;
runLoop(() => {
  if (!romId || paused) return;
  const input = [...readDevices().values()].reduce((a, b) => a | b, 0);
  for (let i = 0; i < (fast ? 4 : 1); i++) machine.frame([input]);
}, () => {
  if (!romId) return;
  machine.draw();
  if (++tick % 10 === 0) for (const s of [score, lives]) s.live();
}, 60);
