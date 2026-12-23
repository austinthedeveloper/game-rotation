import { findValue, readValue } from './challenge.js';
import { readDevices } from './input.js';
import { startAudio } from './audio.js';
import { Console, fetchRom, runLoop } from './console.js';

const $ = (id) => document.getElementById(id);
const say = (text) => { $('note').textContent = text; };
let library;
const machine = new Console();
let romId = null;
let paused = false;
let fast = false;
let start = null;

/** Byte-sized search: games often store lives as shown, or one lower. */
function findLives(ram, value) {
  const found = [];
  for (let a = 0; a < 0x10000; a++) {
    if (ram[a] === value || ram[a] === value - 1) found.push({ addr: a.toString(16).padStart(4, '0'), size: 1, offset: value - ram[a] });
  }
  return found;
}

/** Narrows candidates each time the player reports what is on screen. */
class Search {
  constructor(name, find, matches) {
    Object.assign(this, { name, find, matches, list: null, seen: new Set() });
    $(`${name}-form`).onsubmit = (e) => { e.preventDefault(); this.search($(name).value); };
    $(`${name}-clear`).onclick = () => this.clear();
  }
  clear() { this.list = null; this.seen = new Set(); this.#show(this.name === 'score' ? 'Start with a score above zero' : 'Not set'); }
  search(text) {
    if (!romId || !/^\d+$/.test(text.trim())) return this.#show('Type the number shown on screen');
    const value = Number(text);
    if (!this.list && value < 1) return this.#show('Start with a number above zero');
    const ram = machine.emu.ram;
    this.list = this.list ? this.list.filter((s) => this.matches(ram, s, value)) : this.find(ram, value);
    this.seen.add(value);
    if (!this.list.length) { this.list = null; this.seen.clear(); return this.#show('No match. Check the number and start again.'); }
    this.#show();
  }
  /** Prefer widths that won't overflow: 3 bytes for binary/BCD, 6 for one digit per byte. */
  get best() {
    const off = (s) => Math.abs(s.size - (s.format === 'digits' ? 6 : 3));
    return this.list?.reduce((a, b) => (off(b) < off(a) ? b : a));
  }
  /** One reading matches lots of memory by chance, so insist on two different values. */
  get confirmed() { return this.list && this.seen.size > 1 ? this.best : undefined; }
  #show(text) {
    this.text = text;
    this.live();
    updateSave();
  }
  live() {
    $(`${this.name}-out`).textContent = this.text
      ?? `${this.list.length} ${this.list.length === 1 ? 'match' : 'matches'}. Best guess reads ${readValue(machine.emu.ram, this.best) + (this.best.offset ?? 0)} right now. ${this.confirmed ? 'Keep playing: if it stops following the screen, search again.' : 'Search again once the number on screen has changed.'}`;
  }
}
const score = new Search('score', findValue, (ram, s, v) => readValue(ram, s) === v);
const lives = new Search('lives', findLives, (ram, s, v) => readValue(ram, s) + s.offset === v);

function updateSave() {
  $('mark').disabled = !romId;
  $('retry').disabled = !start;
  $('save').disabled = !start || !score.confirmed;
}

async function insert(id) {
  if (!id) return;
  try {
    startAudio().catch(() => {});
    say('Loading');
    const { system } = library.roms.find((r) => r.id === id);
    const [bytes] = await Promise.all([fetchRom(id), machine.prepare(system)]);
    machine.insert({ system, rom: id }, bytes);
    romId = id;
    $('screen').replaceChildren(machine.canvas);
    start = null;
    $('mark-out').textContent = 'No start marked';
    score.clear();
    lives.clear();
    $('group').value = library.roms.find((r) => r.id === id).name;
    say('Controller or keyboard: arrows, Z X A S for B A Y X, Enter for Start.');
    $('rom').blur();
  } catch (e) { say(e.message); }
}

$('rom').onchange = (e) => insert(e.target.value);
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? 'Resume' : 'Pause'; $('pause').blur(); };
$('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); $('fast').textContent = fast ? 'Normal speed' : 'Fast forward'; $('fast').blur(); };
$('reset').onclick = () => { if (romId) machine.emu.reset(); $('reset').blur(); };
$('mark').onclick = () => {
  start = machine.emu.saveState();
  $('mark-out').textContent = 'Start marked. Mark again to replace it.';
  $('mark').blur();
  updateSave();
};
$('retry').onclick = () => { machine.emu.loadState(start); $('retry').blur(); };

$('save').onclick = async () => {
  $('save').disabled = true;
  try {
    const state = await new Promise((r) => {
      const reader = new FileReader();
      reader.onload = () => r(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([start]));
    });
    const res = await fetch('/api/custom', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rom: romId, group: $('group').value, title: $('title').value, goal: $('goal').value, difficulty: Number($('difficulty').value), score: score.confirmed, lives: lives.confirmed, state }),
    });
    const saved = await res.json();
    if (!res.ok) throw new Error(saved.error);
    say(`Saved "${saved.title}". It's in the rotation now.`);
    await refresh();
  } catch (e) { say(`Could not save: ${e.message}`); }
  updateSave();
};

async function refresh() {
  library = await (await fetch('/api/library')).json();
  const mine = library.challenges.filter((c) => c.custom);
  $('mine').replaceChildren(...mine.map((c) => {
    const li = document.createElement('li');
    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.onclick = async () => {
      if (!confirm(`Delete "${c.title}"? This can't be undone.`)) return;
      await fetch(`/api/custom/${c.id}`, { method: 'DELETE' });
      refresh();
    };
    li.append(`${c.group}: ${c.title}`, del);
    return li;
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
  for (let i = 0; i < (fast ? 4 : 1); i++) machine.frame(input);
}, () => {
  if (!romId) return;
  machine.draw();
  if (++tick % 10 === 0) for (const s of [score, lives]) if (s.list) s.live();
}, 60);
