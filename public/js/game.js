import { BIT } from './emulator.js';
import { ScoreKeeper } from './challenge.js';
import { buildRotation, roundPoints, places } from './rotation.js';
import { readDevices, deviceName, Presses } from './input.js';
import { startAudio } from './audio.js';
import { Console, fetchRom, fetchState, runLoop } from './console.js';

const $ = (id) => document.getElementById(id);
const FPS = 60.0988;
const MAX_PLAYERS = 4;
const COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let library = { roms: [], challenges: [] };
let players = []; // { device, total, console, keeper, ... }
let lobbyOpen = true;
const presses = new Presses();

const isBot = (p) => p.device.startsWith('bot');
let botCount = 0;
const addBot = () => { if (players.length < MAX_PLAYERS) players.push({ device: `bot${botCount++}` }); };

// ?bots=2 starts the lobby with computer players already in it.
const bots = Math.min(MAX_PLAYERS, Number(new URLSearchParams(location.search).get('bots')) || 0);
for (let i = 0; i < bots; i++) addBot();

// Games switched off in the lobby. Remembered in this browser until switched back on.
const OFF_KEY = 'game-rotation:off';
let off = new Set();
try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY)) ?? []); } catch { /* start with everything on */ }
function setOff(group, isOff) {
  if (isOff) off.add(group); else off.delete(group);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* still applies until reload */ }
}
const playable = () => library.challenges.filter((c) => c.ready && !off.has(c.group));

// ------------------------------------------------------------------ lobby
function drawLobby() {
  $('slots').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = players[i];
    const li = el('li', { className: p ? 'slot joined' : 'slot' }, el('b', { textContent: i + 1 }),
      el('span', { textContent: p ? (isBot(p) ? 'Computer' : deviceName(p.device)) : 'Press A to join' }));
    if (p) li.style.setProperty('--c', COLORS[i]);
    if (p && isBot(p)) {
      const remove = el('button', { textContent: 'Remove', ariaLabel: `Remove computer player ${i + 1}` });
      remove.onclick = () => { players = players.filter((o) => o !== p); drawLobby(); };
      li.append(remove);
    } else if (!p && i === players.length) {
      const add = el('button', { textContent: 'Add computer' });
      add.onclick = () => { addBot(); drawLobby(); };
      li.append(add);
    }
    return li;
  }));
  const building = library.challenges.filter((c) => !c.ready && !c.error).length;
  const broken = library.challenges.filter((c) => c.error);
  $('start').disabled = !players.length || !playable().length;
  const note = $('lobby-note');
  note.classList.toggle('bad', Boolean(broken.length));
  note.textContent = !library.roms.length ? 'Put SNES ROMs (.sfc or .smc) in the games folder, then reload.'
    : broken.length ? `${broken.length} challenges could not be prepared: ${broken[0].error}`
    : building ? `Preparing levels: ${building} to go. You can start with the ones that are ready.`
    : library.challenges.length && library.challenges.every((c) => off.has(c.group)) ? 'Every game is switched off. Switch at least one on to play.'
    : players.length ? 'Press B to leave. Anyone who has joined can press Start.'
    : 'Controllers show up after you press a button. On a keyboard, X is A and Enter is Start.';

  const groups = new Map();
  for (const c of library.challenges) groups.set(c.group, (groups.get(c.group) ?? 0) + 1);
  const focused = document.activeElement?.dataset?.group;
  $('games').replaceChildren(...[...groups].map(([name, n]) => {
    const box = el('input', { type: 'checkbox', checked: !off.has(name) });
    box.dataset.group = name;
    box.onchange = () => { setOff(name, !box.checked); drawLobby(); };
    return el('li', { className: box.checked ? '' : 'off' },
      el('label', {}, box, name), el('span', { textContent: box.checked ? `${n} ${n === 1 ? 'level' : 'levels'}` : 'Off' }));
  }), ...library.roms.filter((r) => !r.challenges)
    .map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  if (focused) $('games').querySelector(`[data-group="${CSS.escape(focused)}"]`)?.focus();
}

async function refreshLibrary() {
  try {
    const r = await fetch('/api/library');
    library = await r.json();
    drawLobby();
    if (lobbyOpen && library.challenges.some((c) => !c.ready && !c.error)) setTimeout(refreshLibrary, 1000);
  } catch {
    $('lobby-note').textContent = 'Lost contact with the game server. Is it still running?';
  }
}

setInterval(() => {
  if (!lobbyOpen) return;
  let changed = false;
  const before = players.length;
  const connected = readDevices();
  players = players.filter((p) => isBot(p) || connected.has(p.device));
  changed = players.length !== before;
  for (const [device, mask] of presses.poll()) {
    const joined = players.some((p) => p.device === device);
    if (!joined && mask & (BIT.a | BIT.start) && players.length < MAX_PLAYERS) {
      players.push({ device });
      changed = true;
    } else if (joined && mask & BIT.b) {
      players = players.filter((p) => p.device !== device);
      changed = true;
    } else if (joined && mask & BIT.start && !$('start').disabled) {
      playMatch();
      return;
    }
  }
  if (changed) drawLobby();
}, 30);
$('start').onclick = playMatch;

// ------------------------------------------------------------------ match
function showCard(...children) {
  $('card').replaceChildren(...children);
  $('card').hidden = false;
}

function buildSeats() {
  $('screens').dataset.count = players.length;
  $('screens').replaceChildren(...players.map((p, i) => {
    p.scoreEl = el('span', { textContent: '0' });
    p.nameEl = el('span', {}, `P${i + 1} `, el('small', { textContent: '' }));
    p.flashEl = el('div', { className: 'flash' });
    const tv = el('div', { className: 'tv' }, p.console.canvas, el('div', { className: 'hud' }, p.nameEl, p.scoreEl), p.flashEl);
    const seat = el('section', { className: 'seat', ariaLabel: `Player ${i + 1}` }, tv);
    seat.style.setProperty('--c', COLORS[i]);
    return seat;
  }));
}

function flash(p, text) {
  p.flashEl.textContent = text;
  p.flashEl.classList.remove('on');
  void p.flashEl.offsetWidth; // restart the animation
  p.flashEl.classList.add('on');
}

function botInput(p) {
  if ((p.botLeft = (p.botLeft ?? 0) - 1) <= 0) {
    const r = Math.random();
    p.botMask = (r < 0.65 ? BIT.right : r < 0.75 ? BIT.left : r < 0.87 ? BIT.up : BIT.down) | (Math.random() < 0.4 ? BIT.b : 0);
    p.botMash = [BIT.y, BIT.y, BIT.b, BIT.a, 0, 0][Math.floor(Math.random() * 6)];
    p.botLeft = 5 + Math.random() * 25;
  }
  return p.botMask | (p.botLeft % 8 < 4 ? p.botMash : 0);
}

/** Resolves when any player presses A or Start, the button is clicked, or time runs out. */
function waitForContinue(button, ms = Infinity) {
  return new Promise((resolve) => {
    const started = performance.now();
    presses.poll();
    const timer = setInterval(() => {
      const hit = [...presses.poll()].some(([d, m]) => players.some((p) => p.device === d) && m & (BIT.a | BIT.start));
      if (hit || performance.now() - started > ms) done();
    }, 30);
    const done = () => { clearInterval(timer); resolve(); };
    button.onclick = done;
  });
}

async function playMatch() {
  if (!lobbyOpen) return;
  lobbyOpen = false;
  startAudio().catch(() => {});
  const seconds = Number($('seconds').value);
  const rotation = buildRotation(playable(), Number($('rounds').value));
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    showCard(el('h2', { textContent: 'Plugging in' }));
    for (const p of players) {
      p.console ??= await Console.create();
      p.total = 0;
      p.console.speaker.setVolume({ mix: 1 / Math.sqrt(players.length), p1: p === players[0] ? 1 : 0, off: 0 }[$('sound').value]);
    }
    buildSeats();
    let finished = true;
    for (let i = 0; i < rotation.length && finished; i++) {
      finished = await playRound(rotation[i], i, rotation.length, seconds, rotation[i + 1]);
    }
    if (finished) await showFinal();
  } catch (e) {
    console.error(e);
    const back = el('button', { className: 'primary', textContent: 'Back to lobby' });
    showCard(el('h2', { textContent: 'That game jammed' }), el('p', { textContent: e.message }), back);
    await waitForContinue(back);
  }
  for (const p of players) p.console?.speaker.clear();
  $('card').hidden = true;
  $('stage').hidden = true;
  $('lobby').hidden = false;
  presses.poll();
  lobbyOpen = true;
  refreshLibrary();
}

/** Returns false if the match was quit. */
async function playRound(challenge, index, count, seconds, next) {
  const { group, title, goal } = challenge;
  $('bar-game').textContent = `${group}: ${title}`;
  $('bar-goal').textContent = goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('clock').textContent = seconds;
  $('clock').classList.remove('low');

  const [rom, state] = await Promise.all([fetchRom(challenge.rom), fetchState(challenge.id)]);
  for (const p of players) {
    p.console.insert(challenge.rom, rom);
    p.console.preview(state);
    p.keeper = new ScoreKeeper(challenge);
    p.keeper.sync(p.console.emu.ram);
    drawHud(p);
  }
  const counter = el('div', { className: 'count' });
  showCard(el('h3', { textContent: group }), el('h2', { textContent: title }), el('p', { textContent: goal }), counter);
  if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // warm the cache
  for (const n of [3, 2, 1]) { counter.textContent = n; await wait(800); }
  $('card').hidden = true;

  if (!await runRound(challenge, state, seconds)) return false;
  await showResults(challenge, index + 1 === count);
  return true;
}

function drawHud(p) {
  const { points, deaths } = p.keeper;
  if (p.shown === `${points}/${deaths}`) return;
  p.shown = `${points}/${deaths}`;
  p.scoreEl.textContent = points.toLocaleString();
  p.nameEl.lastChild.textContent = deaths ? `${deaths} ${deaths === 1 ? 'retry' : 'retries'}` : '';
}

function runRound(challenge, state, seconds) {
  const allowed = ~(challenge.block ?? []).reduce((m, b) => m | BIT[b], 0);
  const total = Math.round(seconds * FPS);
  let frames = 0;
  let paused = false;
  return new Promise((resolve, reject) => {
    const finish = (completed) => {
      stop();
      removeEventListener('keydown', onKey);
      resolve(completed);
    };
    const pause = (heading, detail) => {
      paused = true;
      const resume = el('button', { className: 'primary', textContent: 'Resume' });
      const quit = el('button', { textContent: 'Quit to lobby' });
      resume.onclick = () => { paused = false; $('card').hidden = true; };
      quit.onclick = () => finish(false);
      showCard(el('h2', { textContent: heading }), el('p', { textContent: detail }), el('div', { className: 'actions' }, resume, quit));
      resume.focus();
    };
    const onKey = (e) => {
      if (e.code !== 'Escape') return;
      if (paused) { paused = false; $('card').hidden = true; } else pause('Paused', 'Press Escape to resume.');
    };
    addEventListener('keydown', onKey);

    const stop = runLoop(() => {
      if (paused || frames >= total) return;
      try {
        const devices = readDevices();
        const missing = players.findIndex((p) => !isBot(p) && !devices.has(p.device));
        if (missing >= 0) return pause(`Player ${missing + 1} unplugged`, 'Reconnect the controller, press a button on it, then resume.');
        for (const p of players) {
          p.console.frame((isBot(p) ? botInput(p) : devices.get(p.device)) & allowed);
          const event = p.keeper.update(p.console.emu.ram);
          if (event) {
            p.console.emu.loadState(state);
            p.keeper.sync(p.console.emu.ram);
            flash(p, event === 'won' ? `Cleared! +${challenge.winBonus ?? 0}` : 'Try again');
          }
        }
        if (++frames >= total) finish(true);
      } catch (e) {
        finish(false);
        reject(e);
      }
    }, () => {
      const left = Math.ceil((total - frames) / FPS);
      if ($('clock').textContent !== String(left)) {
        $('clock').textContent = left;
        $('clock').classList.toggle('low', left <= 10);
      }
      for (const p of players) { p.console.draw(); drawHud(p); }
    });
  });
}

function board(rows) {
  return el('ol', { className: 'board' }, ...rows.map(({ player, place, detail, value }) => {
    const li = el('li', {}, el('span', { textContent: place }), el('span', { textContent: `Player ${player + 1}` }),
      el('small', { textContent: detail }), el('span', { textContent: value }));
    li.style.setProperty('--c', COLORS[player]);
    return li;
  }));
}

/** Best scores are kept per level and round length. */
function personalBest(challenge, score) {
  const key = `best:${challenge.id}:${$('seconds').value}`;
  const old = Number(localStorage.getItem(key)) || 0;
  if (score > old) localStorage.setItem(key, score);
  return old;
}

async function showResults(challenge, last) {
  const scores = players.map((p) => p.keeper.points);
  const top = Math.max(...scores);
  const oldBest = players.some((p) => isBot(p)) ? 0 : personalBest(challenge, top);
  const points = roundPoints(scores, players.length === 1 ? oldBest : 0);
  players.forEach((p, i) => { p.total += points[i]; });
  const place = places(scores);
  const rows = players.map((p, i) => ({
    player: i, place: place[i], detail: `${scores[i].toLocaleString()} in game`, value: `+${points[i]}`,
  })).sort((a, b) => a.place - b.place);
  const go = el('button', { className: 'primary', textContent: last ? 'Final standings' : 'Next game' });
  const best = oldBest && top > oldBest ? `New record. The old best was ${oldBest.toLocaleString()}.`
    : oldBest ? `Best so far: ${oldBest.toLocaleString()}` : '';
  showCard(el('h2', { textContent: 'Time!' }), board(rows), el('p', { textContent: best }), go);
  await wait(900); // so mashing doesn't skip the scores
  await waitForContinue(go, 9000);
}

async function showFinal() {
  const place = places(players.map((p) => p.total));
  const rows = players.map((p, i) => ({ player: i, place: place[i], detail: 'points', value: p.total.toLocaleString() }))
    .sort((a, b) => a.place - b.place);
  const winners = rows.filter((r) => r.place === 1);
  const heading = players.length === 1 ? 'Rotation complete'
    : winners.length > 1 ? 'It\'s a tie' : `Player ${winners[0].player + 1} wins`;
  const back = el('button', { className: 'primary', textContent: 'Back to lobby' });
  showCard(el('h2', { textContent: heading }), board(rows), back);
  await wait(900);
  await waitForContinue(back);
}

drawLobby();
refreshLibrary();
