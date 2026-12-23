import { BIT } from './emulator.js';
import { computerPlayer } from './bot.js';
import { ScoreKeeper, playerButtons } from './challenge.js';
import { buildRotation, fits, roundPoints, places, seatPlayers } from './rotation.js';
import { readDevices, deviceName, Presses } from './input.js';
import { startAudio } from './audio.js';
import { Console, fetchRom, fetchState, runLoop } from './console.js';

const $ = (id) => document.getElementById(id);
const MAX_PLAYERS = 4;
const COLORS = ['var(--p1)', 'var(--p2)', 'var(--p3)', 'var(--p4)'];
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let library = { roms: [], challenges: [] };
const LEVELS = ['', 'Easy', 'Medium', 'Hard'];

let players = []; // { device, total, console, keeper, ... }
let tables = []; // this round's screens: { console, seats: [{ pad, player, bot }] }, player is null for a computer stand-in
let lobbyOpen = true;
const presses = new Presses();

const isBot = (p) => p.device.startsWith('bot');
let botCount = 0;
const addBot = () => { if (players.length < MAX_PLAYERS) players.push({ device: `bot${botCount++}` }); };

// ?bots=2 starts the lobby with computer players already in it. ?level=beast-swamp picks a level to test.
const query = new URLSearchParams(location.search);
const bots = Math.min(MAX_PLAYERS, Number(query.get('bots')) || 0);
for (let i = 0; i < bots; i++) addBot();

// Games switched off in the lobby. Remembered in this browser until switched back on.
const OFF_KEY = 'game-rotation:off';
let off = new Set();
try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY)) ?? []); } catch { /* start with everything on */ }
function setOff(group, isOff) {
  if (isOff) off.add(group); else off.delete(group);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* still applies until reload */ }
}
const rightLevel = (c) => $('difficulty').value.includes(c.difficulty ?? 2);
let show = 'all'; // which games the lobby lists: all, in (ticked) or out (unticked)
let justChanged = new Set(); // stay listed until the list is changed, so a wrong click is easy to undo
const rightKind = (c) => !$('category').value || c.categories.includes($('category').value);
const playable = () => library.challenges.filter((c) => c.ready && !off.has(c.group) && rightLevel(c) && rightKind(c) && fits(c, players.length));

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
  const building = library.challenges.filter((c) => !c.ready && !c.error && !c.missing).length;
  const broken = library.challenges.filter((c) => c.error);
  $('start').disabled = !players.length || !playable().length;
  const note = $('lobby-note');
  note.classList.toggle('bad', Boolean(broken.length));
  note.textContent = !library.roms.length ? 'Put SNES or Genesis games in the games folder, then reload.'
    : broken.length ? `${broken.length} challenges could not be prepared: ${broken[0].error}`
    : building ? `Preparing levels: ${building} to go. You can start with the ones that are ready.`
    : library.challenges.length && library.challenges.every((c) => off.has(c.group)) ? 'Every game is switched off. Switch at least one on to play.'
    : players.length && !playable().length ? 'Nothing ticked matches this difficulty, category and number of players.'
    : players.length ? 'Press B to leave. Anyone who has joined can press Start.'
    : 'Controllers show up after you press a button. On a keyboard, X is A and Enter is Start.';

  const groups = new Map();
  for (const c of library.challenges.filter(rightKind)) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
  const count = (list) => {
    if (list.some((c) => c.missing)) return 'Needs a chip data file: see firmware/README.md';
    const now = list.filter((c) => fits(c, players.length));
    if (!now.length) return players.length < 2 ? 'Needs 2 or more players' : `Not for ${players.length} players`;
    const n = now.filter(rightLevel).length;
    return n ? `${n} ${n === 1 ? 'level' : 'levels'}` : 'None at this difficulty';
  };
  const isOut = ([name]) => off.has(name);
  const listed = [...groups].filter((g) => show === 'all' || isOut(g) === (show === 'out') || justChanged.has(g[0]));
  const out = [...groups].filter(isOut).length;
  const labels = { all: `All (${groups.size})`, in: `In the rotation (${groups.size - out})`, out: `Left out (${out})` };
  for (const button of $('show').children) {
    button.textContent = labels[button.dataset.show];
    button.ariaPressed = button.dataset.show === show;
  }
  const focused = document.activeElement?.dataset?.group;
  $('games').replaceChildren(...listed.map(([name, list]) => {
    const box = el('input', { type: 'checkbox', checked: !off.has(name) });
    box.dataset.group = name;
    box.onchange = () => { setOff(name, !box.checked); justChanged.add(name); drawLobby(); };
    return el('li', { className: box.checked ? '' : 'off' },
      el('label', {}, box, name, el('small', { textContent: list[0].categories.join(', ') })), el('span', { textContent: box.checked ? count(list) : 'Off' }));
  }), ...library.roms.filter((r) => !r.challenges && !$('category').value && show === 'all')
    .map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  if (!listed.length && groups.size) $('games').append(el('li', {}, el('span', { textContent: show === 'out' ? 'Nothing is left out.' : 'Every game here is left out.' })));
  if (focused) $('games').querySelector(`[data-group="${CSS.escape(focused)}"]`)?.focus();
}

/** Fills a menu, keeping what was chosen. */
function fillMenu(select, options) {
  const chosen = select.value;
  select.replaceChildren(...options);
  if ([...select.options].some((o) => o.value === chosen)) select.value = chosen;
}
const option = (value, textContent) => el('option', { value, textContent });

/** The menus that depend on which games there are. */
function drawMenus() {
  fillMenu($('category'), [option('', 'Any'), ...library.categories
    .filter((name) => library.challenges.some((c) => c.categories.includes(name))).map((name) => option(name, name))]);
  const groups = Map.groupBy(library.challenges.filter((c) => c.ready), (c) => c.group);
  fillMenu($('test-level'), [...groups].map(([label, list]) => el('optgroup', { label }, ...list.map((c) => option(c.id, `${label}: ${c.title}`)))));
  if (query.has('level') && groups.size) {
    $('test').open = true;
    $('test-level').value = query.get('level');
    query.delete('level'); // only the first time
  }
  $('test-play').disabled = !$('test-level').value;
}

async function refreshLibrary() {
  try {
    const r = await fetch('/api/library');
    library = await r.json();
    drawMenus();
    drawLobby();
    if (lobbyOpen && library.challenges.some((c) => !c.ready && !c.error && !c.missing)) setTimeout(refreshLibrary, 1000);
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
$('start').onclick = () => playMatch();
$('difficulty').onchange = drawLobby;
$('category').onchange = drawLobby;
for (const button of $('show').children) button.onclick = () => { show = button.dataset.show; justChanged = new Set(); drawLobby(); };
$('test-level').onchange = () => { $('test-play').disabled = !$('test-level').value; };
$('test-play').onclick = () => {
  const challenge = library.challenges.find((c) => c.id === $('test-level').value);
  if (!players.length) players.push({ device: 'keyboard' });
  while (!fits(challenge, players.length) && players.length < MAX_PLAYERS) addBot();
  drawLobby();
  if (fits(challenge, players.length)) playMatch(challenge);
  else $('lobby-note').textContent = `That level is for ${challenge.seats.length} players.`;
};

// ------------------------------------------------------------------ match
function showCard(...children) {
  $('card').replaceChildren(...children);
  $('card').hidden = false;
}

/** Seats everyone for a round: usually a screen each, sometimes one between them. */
function buildSeats(challenge, round) {
  tables = seatPlayers(challenge, players, round).map((group) => ({
    console: group[0].console,
    seats: (challenge.seats ?? [{ pad: 1 }]).map((seat, i) => ({ ...seat, player: group[i] ?? null, bot: computerPlayer(challenge.bot) })),
  }));
  $('screens').dataset.count = tables.length;
  $('screens').replaceChildren(...tables.map((table) => {
    const flashes = el('div', { className: 'flashes' });
    const huds = table.seats.map(({ player: p, name }) => {
      const nameEl = el('span', {}, p ? `P${players.indexOf(p) + 1} ` : 'CPU ', el('small', { textContent: name ?? '' }));
      const scoreEl = el('span', { textContent: p ? '0' : '' });
      const hud = el('div', { className: 'hud' }, nameEl, scoreEl);
      if (p) {
        hud.style.setProperty('--c', COLORS[players.indexOf(p)]);
        p.flashEl = el('div', { className: 'flash' });
        p.flashEl.style.setProperty('--c', COLORS[players.indexOf(p)]);
        flashes.append(p.flashEl);
        Object.assign(p, { nameEl, scoreEl, seatName: name ?? '', shown: null });
      }
      return hud;
    });
    const tv = el('div', { className: 'tv' }, table.console.canvas, el('div', { className: 'huds' }, ...huds), flashes);
    const here = table.seats.filter((s) => s.player);
    const seat = el('section', { className: 'seat', ariaLabel: here.map((s) => `Player ${players.indexOf(s.player) + 1}`).join(', ') }, tv);
    if (here.length === 1 && table.seats.length === 1) seat.style.setProperty('--c', COLORS[players.indexOf(here[0].player)]);
    return seat;
  }));
  const sound = $('sound').value;
  for (const t of tables) {
    const first = t.seats.some((s) => s.player === players[0]);
    t.console.speaker.setVolume((challenge.volume ?? 1) * { mix: 1 / Math.sqrt(tables.length), p1: first ? 1 : 0, off: 0 }[sound]);
  }
}

function flash(p, text) {
  p.flashEl.textContent = text;
  p.flashEl.classList.remove('on');
  void p.flashEl.offsetWidth; // restart the animation
  p.flashEl.classList.add('on');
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

/** @param only a single level to try out, instead of a rotation */
async function playMatch(only) {
  if (!lobbyOpen) return;
  lobbyOpen = false;
  startAudio().catch(() => {});
  const seconds = Number($('seconds').value);
  const rotation = only ? [only] : buildRotation(playable(), Number($('rounds').value));
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    showCard(el('h2', { textContent: 'Plugging in' }));
    for (const p of players) {
      p.console ??= new Console();
      for (const system of new Set(rotation.map((c) => c.system))) await p.console.prepare(system); // so no round has to wait
      p.total = 0;
    }
    let finished = true;
    for (let i = 0; i < rotation.length && finished; i++) {
      finished = await playRound(rotation[i], i, rotation.length, seconds, rotation[i + 1], only && 'Back to lobby');
    }
    if (finished && !only) await showFinal();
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
async function playRound(challenge, index, count, seconds, next, after = index + 1 === count ? 'Final standings' : 'Next game') {
  const { group, title, goal } = challenge;
  $('bar-game').textContent = `${group}: ${title}`;
  $('bar-goal').textContent = goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('clock').textContent = seconds;
  $('clock').classList.remove('low');

  const [rom, state] = await Promise.all([fetchRom(challenge.rom), fetchState(challenge.id)]);
  for (const p of players) p.console.speaker.clear(); // some sit this round out
  buildSeats(challenge, index);
  for (const t of tables) {
    t.console.insert(challenge, rom);
    t.console.preview(state);
    for (const { player: p, pad, name, bot, ...rules } of t.seats) {
      if (!p) continue;
      p.keeper = new ScoreKeeper({ ...challenge, ...rules });
      p.keeper.sync(t.console.emu.ram);
      drawHud(p);
    }
  }
  const counter = el('div', { className: 'count' });
  const level = challenge.difficulty ?? 2;
  showCard(el('h3', { textContent: group }), el('h2', { textContent: title }),
    el('span', { className: `level level-${level}`, textContent: LEVELS[level] }), el('p', { textContent: goal }), counter);
  if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // warm the cache
  for (const n of [3, 2, 1]) { counter.textContent = n; await wait(800); }
  $('card').hidden = true;

  if (!await runRound(challenge, state, seconds)) return false;
  await showResults(challenge, after);
  return true;
}

function drawHud(p) {
  const { points, deaths } = p.keeper;
  if (p.shown === `${points}/${deaths}`) return;
  p.shown = `${points}/${deaths}`;
  p.scoreEl.textContent = points.toLocaleString();
  p.nameEl.lastChild.textContent = [p.seatName, deaths && `${deaths} ${deaths === 1 ? 'retry' : 'retries'}`].filter(Boolean).join(', ');
}

function runRound(challenge, state, seconds) {
  const pressed = playerButtons(challenge);
  const { fps } = tables[0].console.emu;
  const total = Math.round(seconds * fps);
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
        for (const t of tables) {
          const inputs = [];
          for (const { player: p, pad, bot } of t.seats) {
            inputs[pad - 1] = pressed(!p || isBot(p) ? bot() : devices.get(p.device));
          }
          t.console.frame(inputs);
          const { ram } = t.console.emu;
          let restart = false;
          for (const { player: p } of t.seats) {
            const event = p?.keeper.update(ram);
            if (!event) continue;
            restart = true;
            flash(p, event === 'won' ? `${challenge.winText ?? (challenge.seats ? 'Knockout!' : 'Cleared!')} +${challenge.winBonus ?? 0}` : 'Try again');
          }
          if (restart) {
            t.console.emu.loadState(state);
            for (const { player: p } of t.seats) p?.keeper.sync(t.console.emu.ram);
          }
        }
        if (++frames >= total) finish(true);
      } catch (e) {
        finish(false);
        reject(e);
      }
    }, () => {
      const left = Math.ceil((total - frames) / fps);
      if ($('clock').textContent !== String(left)) {
        $('clock').textContent = left;
        $('clock').classList.toggle('low', left <= 10);
      }
      for (const t of tables) t.console.draw();
      for (const p of players) drawHud(p);
    }, fps);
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

/** @param after what the button to move on says */
async function showResults(challenge, after) {
  const scores = players.map((p) => p.keeper.points);
  const top = Math.max(...scores);
  const oldBest = challenge.seats || players.some((p) => isBot(p)) ? 0 : personalBest(challenge, top);
  const points = roundPoints(scores, players.length === 1 ? oldBest : 0);
  players.forEach((p, i) => { p.total += points[i]; });
  const place = places(scores);
  const rows = players.map((p, i) => ({
    player: i, place: place[i], detail: `${scores[i].toLocaleString()} in game`, value: `+${points[i]}`,
  })).sort((a, b) => a.place - b.place);
  const go = el('button', { className: 'primary', textContent: after });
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
