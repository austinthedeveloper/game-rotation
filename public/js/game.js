import { BIT } from './emulator.js';
import { computerPlayer } from './bot.js';
import { ScoreKeeper, playerButtons, scoreText } from './challenge.js';
import { Checkpoints } from './checkpoints.js';
import { STICKERS, StickerBook, matchStickers, roundStickers } from './awards.js';
import { buildRotation, fits, roundPoints, places, roundsWon, seatPlayers } from './rotation.js';
import { readDevices, deviceName, Presses } from './input.js';
import { connectPhones, tellPhones } from './phones.js';
import { qrImage } from './qr.js';
import { startAudio, beep } from './audio.js';
import { steer } from './menu.js';
import { Records, tally, votedDown } from './records.js';
import { askName } from './namer.js';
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
const book = new StickerBook(localStorage);
const records = new Records();
const names = new Map(); // device -> the initials given on it, until the page is closed
let naming = false; // someone is entering theirs
const RACE = 120; // seconds a race can last
const LAST_CALL = 15; // and how long the others get once someone finishes
let history = []; // who won each round of this match so far, as lists of player indexes
const presses = new Presses();
const CONFIRM = BIT.a | BIT.b; // the right and bottom buttons, because controllers disagree on which one is A
const JOIN = CONFIRM | BIT.x | BIT.y | BIT.start;

const isBot = (p) => p.device.startsWith('bot');
let botCount = 0;
const addBot = () => { if (players.length < MAX_PLAYERS) players.push({ device: `bot${botCount++}` }); };

// ?bots=2 starts the lobby with computer players already in it. ?level=beast-swamp picks a level to test.
const query = new URLSearchParams(location.search);
const bots = Math.min(MAX_PLAYERS, Number(query.get('bots')) || 0);
for (let i = 0; i < bots; i++) addBot();

// Games switched off in the lobby, by name, and single levels, by id. Remembered in this browser until switched back on.
const OFF_KEY = 'game-rotation:off';
let off = new Set();
try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY)) ?? []); } catch { /* start with everything on */ }
function setOff(key, isOff) {
  if (isOff) off.add(key); else off.delete(key);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* still applies until reload */ }
}
const rightLevel = (c) => $('difficulty').value.includes(c.difficulty ?? 2);
let show = 'all'; // which games the lobby lists: all, in (ticked), out (unticked) or down (more votes against than for)
let justChanged = new Set(); // stay listed until the list is changed, so a wrong click is easy to undo
const rightKind = (c) => !$('category').value || c.categories.includes($('category').value);
const playable = () => library.challenges.filter((c) => c.ready && !off.has(c.group) && !off.has(c.id) && rightLevel(c) && rightKind(c) && fits(c, players.length));

/** A player's colour and number, the same everywhere they appear. No player means a computer filling a seat. */
function plate(i) {
  const node = el('span', { className: 'plate', textContent: i < 0 ? 'CPU' : `P${i + 1}` });
  if (i >= 0) node.style.setProperty('--c', COLORS[i]);
  return node;
}

/** One cell per round: who won it, the one being played, and those to come. */
function roundStrip(count, current = -1) {
  return el('ol', { className: 'strip', ariaLabel: 'Rounds so far' }, ...Array.from({ length: count }, (_, i) => {
    const winners = history[i];
    const cell = el('li', { className: i === current && !winners ? 'now' : '' });
    if (winners) {
      cell.className = 'done';
      cell.append(...winners.map((w) => { const s = el('span', { textContent: w + 1 }); s.style.setProperty('--c', COLORS[w]); return s; }));
      if (!winners.length) cell.append(el('span', { textContent: '-' }));
    }
    cell.ariaLabel = `Round ${i + 1}: ${winners ? (winners.map((w) => `Player ${w + 1}`).join(' and ') || 'nobody') : i === current ? 'now' : 'to come'}`;
    return cell;
  }));
}

// ------------------------------------------------------------------ lobby
const needsClick = () => $('sound').value !== 'off' && !navigator.userActivation?.hasBeenActive;
const playTime = (s) => [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(' ');

/** The line under the Start button: what's wrong, or what to press. */
function drawNote() {
  const building = library.challenges.filter((c) => !c.ready && !c.error && !c.missing).length;
  const broken = library.challenges.filter((c) => c.error);
  const ready = playable();
  const note = $('lobby-note');
  note.classList.toggle('bad', Boolean(broken.length));
  note.textContent = !library.roms.length ? 'No games found yet. Setup, at the bottom of this page, says what to do.'
    : broken.length ? `${broken.length} challenges could not be prepared: ${broken[0].error}. Setup, at the bottom of this page, has more.`
    : building ? `Preparing levels: ${building} to go. You can start with the ones that are ready.`
    : library.challenges.length && library.challenges.every((c) => off.has(c.group) || off.has(c.id)) ? 'Every game is switched off. Switch at least one on to play.'
    : players.length && !ready.length ? 'Nothing ticked matches this difficulty, category and number of players.'
    : players.some((p) => /^(pad|phone)/.test(p.device)) && needsClick() ? 'To hear the games, click this page or press a key once.'
    : players.length ? 'Start begins the match, Select leaves. A controller\'s d-pad moves around this page.'
    : 'Controllers show up after you press a button. On a keyboard, press X to join and Enter to start.';
}

function drawLobby() {
  const focusedId = document.activeElement?.id;
  $('slots').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = players[i];
    const li = el('li', { className: p ? 'slot joined' : 'slot' }, el('b', { textContent: i + 1 }),
      el('span', { textContent: p ? (isBot(p) ? 'Computer' : deviceName(p.device)) : 'Press any button to join' }));
    if (p) li.style.setProperty('--c', COLORS[i]);
    if (p && isBot(p)) {
      const remove = el('button', { textContent: 'Remove', ariaLabel: `Remove computer player ${i + 1}`, id: `seat-${i}` });
      remove.onclick = () => { players = players.filter((o) => o !== p); drawLobby(); };
      li.append(remove);
    } else if (p) {
      const name = el('button', { textContent: p.name ? `Name: ${p.name}` : 'Add your name', id: `seat-${i}` });
      name.onclick = () => nameInLobby(p);
      li.append(name);
    } else if (!p && i === players.length) {
      const add = el('button', { textContent: 'Add computer', id: `seat-${i}` });
      add.onclick = () => { addBot(); drawLobby(); };
      const phone = el('button', { textContent: 'Use a phone', id: 'seat-phone' });
      phone.onclick = openPhones;
      li.append(el('div', { className: 'seat-buttons' }, phone, add));
    }
    return li;
  }));
  tellPhones((id) => players.findIndex((p) => p.device === id));
  const ready = playable();
  $('start').disabled = !players.length || !ready.length;
  const rounds = Number($('rounds').value);
  const games = new Set(ready.map((c) => c.group)).size;
  $('plan').textContent = games ? `${rounds} rounds, ${playTime(rounds * $('seconds').value)} of play, drawn from ${games} ${games === 1 ? 'game' : 'games'}${ready.some((c) => c.finish) ? '. Races can run longer' : ''}` : '';
  drawNote();
  drawBook();
  drawBoards();

  const groups = new Map();
  for (const c of library.challenges.filter(rightKind)) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
  const count = (list) => {
    if (list.some((c) => c.missing)) return 'Needs a chip data file: see Setup';
    const now = list.filter((c) => fits(c, players.length));
    if (!now.length) return players.length < 2 ? 'Needs 2 or more players' : `Not for ${players.length} players`;
    const n = now.filter((c) => rightLevel(c) && !off.has(c.id)).length;
    if (!n && now.every((c) => off.has(c.id))) return 'Every level is off';
    return n ? `${n} ${n === 1 ? 'level' : 'levels'}` : 'None at this difficulty';
  };
  // A row for each game. Single levels get one too once they're left out or voted down.
  const rows = [...groups].map(([name, list]) => ({ key: name, name, list, small: list[0].categories.join(', ') }));
  const levels = [...groups.values()].filter((list) => list.length > 1).flat().map((c) => ({ key: c.id, name: `${c.group}: ${c.title}`, list: [c], small: 'One level' }));
  for (const row of [...rows, ...levels]) { row.votes = tally(records.votes, row.list); row.out = off.has(row.key); }
  const lists = {
    all: rows,
    in: rows.filter((r) => !r.out || justChanged.has(r.key)),
    out: [...rows, ...levels].filter((r) => r.out || justChanged.has(r.key)),
    down: [...rows, ...levels].filter((r) => votedDown(records.votes, r.list)).sort((a, b) => a.votes.net - b.votes.net),
  };
  const listed = lists[show];
  const out = rows.filter((r) => r.out).length;
  const labels = {
    all: `All (${groups.size})`, in: `In the rotation (${groups.size - out})`,
    out: `Left out (${[...rows, ...levels].filter((r) => r.out).length})`, down: `Voted down (${lists.down.length})`,
  };
  for (const button of $('show').children) {
    button.textContent = labels[button.dataset.show];
    button.ariaPressed = button.dataset.show === show;
  }
  const drop = listed.filter((r) => !r.out);
  $('drop').hidden = show !== 'down' || !drop.length;
  $('drop').onclick = () => { for (const r of drop) setOff(r.key, true); drawLobby(); $('show').lastElementChild.focus(); };
  $('chosen').textContent = `${groups.size - out} of ${groups.size} in the rotation`;
  const focused = document.activeElement?.dataset?.group;
  $('games').replaceChildren(...listed.map(({ key, name, list, small, votes }) => {
    const box = el('input', { type: 'checkbox', checked: !off.has(key) });
    box.dataset.group = key;
    box.onchange = () => { setOff(key, !box.checked); justChanged.add(key); drawLobby(); };
    const says = votes.up || votes.down ? el('span', { className: 'tally', textContent: `👍 ${votes.up} 👎 ${votes.down}`, ariaLabel: `${votes.up} up, ${votes.down} down` }) : '';
    return el('li', { className: box.checked ? '' : 'off' },
      el('label', {}, box, name, el('small', { textContent: small })), says, el('span', { textContent: box.checked ? count(list) : 'Off' }));
  }), ...library.roms.filter((r) => !r.challenges && !$('category').value && show === 'all')
    .map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  if (!listed.length && groups.size) $('games').append(el('li', {}, el('span', { textContent: { out: 'Nothing is left out.', down: 'Nothing has more votes against it than for it. Vote with up and down after a round.' }[show] ?? 'Every game here is left out.' })));
  if (focused) $('games').querySelector(`[data-group="${CSS.escape(focused)}"]`)?.focus();
  if (focusedId?.startsWith('seat-')) ($(focusedId) ?? $('start')).focus(); // the seats were just drawn again
}

/** What to call a player on a leaderboard. */
const nameOf = (p) => p.name ?? `P${players.indexOf(p) + 1}`;

async function ask(p, heading) {
  naming = true;
  const name = await askName({ device: p.device, heading: [plate(players.indexOf(p)), heading], name: p.name });
  naming = false;
  presses.reset();
  if (name) { p.name = name; names.set(p.device, name); }
  return name;
}
async function nameInLobby(p) {
  await ask(p, 'What are your initials?');
  drawLobby();
}

/** Rows of a leaderboard. `mine` maps an entry's id to the player who just got it. */
function boardRows(challenge, entries, mine = new Map()) {
  const place = places(entries.map((e) => e.score));
  return entries.map((e, i) => {
    const li = el('li', { className: mine.has(e.id) ? 'mine' : '' }, el('span', { textContent: place[i] }), el('b', { textContent: e.name }), el('span', { textContent: scoreText(challenge, e.score) }));
    if (mine.has(e.id)) li.style.setProperty('--c', COLORS[mine.get(e.id)]);
    return li;
  });
}

/** The lobby's leaderboards: a menu of the levels that have one, and the one that's chosen. */
function drawBoards() {
  const found = library.challenges.flatMap((c) => (c.finish ? [RACE] : [...$('seconds').options].map((o) => Number(o.value)))
    .filter((s) => records.board(c.id, s).length).map((s) => ({ c, s, key: `${c.id}:${s}` })));
  $('board-count').textContent = found.length ? `${found.length} ${found.length === 1 ? 'board' : 'boards'}` : 'None yet';
  $('board-level').parentElement.hidden = !found.length;
  fillMenu($('board-level'), [...Map.groupBy(found, ({ c }) => c.group)].map(([label, list]) => el('optgroup', { label },
    ...list.map(({ c, s, key }) => option(key, `${label}: ${c.title}${c.finish ? '' : `, ${s} seconds`}`)))));
  const at = found.find(({ key }) => key === $('board-level').value);
  $('board').replaceChildren(...(at ? boardRows(at.c, records.board(at.c.id, at.s)) : [el('li', { textContent: 'Play a round to put the first score up.' })]));
}

/** Every sticker there is, with the ones still to earn greyed out. */
function drawBook() {
  $('found').textContent = `${book.found} of ${STICKERS.length}`;
  $('book').replaceChildren(...STICKERS.map((s) => {
    const n = book.counts[s.id] ?? 0;
    return el('li', { className: n ? '' : 'todo' }, stickerIcon(s), el('div', {}, el('strong', { textContent: n > 1 ? `${s.name} x${n}` : s.name }), el('small', { textContent: s.how })));
  }));
}
function stickerIcon({ icon, name }) { return el('span', { className: 'sticker', textContent: icon, title: name, ariaHidden: 'true' }); }
const stickerFor = (id) => STICKERS.find((s) => s.id === id);

/** Hands out stickers. Only people's go in the book. */
function give(stickers) {
  return stickers.map(({ player, id }) => {
    const fresh = !isBot(players[player]) && book.add(id);
    players[player].stickers.push(id);
    return { player, id, fresh };
  });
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

// Phones as controllers: a panel with a code to scan. Opening it is what lets phones in at all.
let address = 0; // which of this computer's addresses the code uses
async function openPhones() {
  $('phones').hidden = false;
  const r = await fetch('/api/phones', { method: 'POST', body: '{"on":true}' });
  const { error, port, code, addresses } = await r.json();
  const at = addresses?.[address % addresses.length];
  $('qr').innerHTML = at ? qrImage(`http://${at}:${port}/#${code}`) : '';
  $('phone-link').textContent = at ? `${at}:${port}` : '';
  $('phone-code').textContent = code ?? '';
  $('phone-note').textContent = error ?? (at ? 'If Windows asks about the firewall, allow it. If the page won\'t open, see Setup.' : 'This computer isn\'t on a network.');
  $('phones-other').hidden = !(addresses?.length > 1);
  $('phones-done').focus();
}
$('phones-done').onclick = async () => {
  $('phones').hidden = true;
  $('start').focus();
  const { connected } = await (await fetch('/api/phones')).json();
  if (!connected) fetch('/api/phones', { method: 'POST', body: '{"on":false}' }); // nobody came, so shut the door again
};
$('phones-other').onclick = () => { address++; openPhones(); };
connectPhones((id, here) => {
  // scanning the code is asking to play, so take a seat straight away
  if (here && lobbyOpen && players.length < MAX_PLAYERS && !players.some((p) => p.device === id)) players.push({ device: id });
  if (here) $('phone-note').textContent = `${deviceName(id)} is connected.`;
  if (lobbyOpen) drawLobby();
  else tellPhones((device) => players.findIndex((p) => p.device === device));
});

async function refreshLibrary() {
  try {
    const r = await fetch('/api/library');
    library = await r.json();
    await records.load();
    drawMenus();
    drawLobby();
    if (lobbyOpen && library.challenges.some((c) => !c.ready && !c.error && !c.missing)) setTimeout(refreshLibrary, 1000);
  } catch {
    $('lobby-note').textContent = 'Lost contact with the game server. Is it still running?';
  }
}

setInterval(() => {
  if (!lobbyOpen || naming) return;
  let changed = false;
  const before = players.length;
  const connected = readDevices();
  players = players.filter((p) => isBot(p) || connected.has(p.device));
  changed = players.length !== before;
  for (const [device, mask] of presses.poll()) {
    const joined = players.some((p) => p.device === device);
    if (!joined && mask & JOIN) {
      if (players.length < MAX_PLAYERS) { players.push({ device, name: names.get(device) }); changed = true; }
    } else if (joined && mask & BIT.select) {
      players = players.filter((p) => p.device !== device);
      changed = true;
    } else if (joined && mask & BIT.start && !$('start').disabled) {
      playMatch();
      return;
    } else if (joined && mask && device !== 'keyboard') { // a keyboard has Tab, and a mouse beside it
      steer($('lobby'), mask, $('start'));
      if (!lobbyOpen) return; // it pressed Start match
    }
  }
  if (changed) drawLobby();
}, 30);
$('start').onclick = () => playMatch();
$('board-level').onchange = drawBoards;
for (const id of ['rounds', 'seconds', 'difficulty', 'category', 'sound']) $(id).onchange = drawLobby;
for (const type of ['pointerup', 'keyup']) addEventListener(type, () => { if (lobbyOpen) drawNote(); }, { once: true });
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
  $('card').className = 'card';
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
  $('screens').style.setProperty('--rows', Math.ceil(tables[0].seats.length / 2));
  $('screens').replaceChildren(...tables.map((table) => {
    const flashes = el('div', { className: 'flashes' });
    const huds = table.seats.map(({ player: p, name }) => {
      const nameEl = el('span', {}, plate(players.indexOf(p)), el('small', { textContent: name ?? '' }));
      const scoreEl = el('span', { textContent: p ? '0' : '' });
      const hud = el('div', { className: 'hud' }, nameEl, scoreEl);
      if (p) {
        hud.style.setProperty('--c', COLORS[players.indexOf(p)]);
        p.flashEl = el('div', { className: 'flash' });
        p.flashEl.style.setProperty('--c', COLORS[players.indexOf(p)]);
        flashes.append(p.flashEl);
        Object.assign(p, { hud, nameEl, scoreEl, seatName: name ?? '', shown: null });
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

/** Resolves when any player presses one of `buttons`, the button is clicked, or time runs out. `tick` gets the seconds left. */
function waitForContinue(button, ms = Infinity, { buttons = CONFIRM | BIT.start, tick, press } = {}) {
  return new Promise((resolve) => {
    const started = performance.now();
    presses.reset();
    const timer = setInterval(() => {
      const pressed = [...presses.poll()].filter(([d, m]) => m && players.some((p) => p.device === d));
      for (const [d, m] of pressed) press?.(players.find((p) => p.device === d), m);
      const hit = pressed.some(([, m]) => m & buttons);
      tick?.(Math.max(1, Math.ceil((ms - (performance.now() - started)) / 1000)));
      if (hit || performance.now() - started > ms) done();
    }, 30);
    const done = () => { clearInterval(timer); resolve(); };
    button.onclick = done;
  });
}

/** Lets any player work the buttons on the card. Returns a function that stops it. */
function steerCard() {
  presses.reset();
  const timer = setInterval(() => {
    for (const [device, mask] of presses.poll()) {
      if (!players.some((p) => p.device === device)) continue;
      if (mask & BIT.start) $('card').querySelector('.primary').click();
      else steer($('card'), mask);
    }
  }, 30);
  return () => clearInterval(timer);
}

/** Resolves to whichever of these buttons on the card gets pressed. */
function choose(...buttons) {
  buttons[0].focus();
  document.documentElement.classList.add('steering');
  return new Promise((resolve) => {
    const stop = steerCard();
    for (const button of buttons) button.onclick = () => { stop(); resolve(button); };
  });
}

/** A bar that empties while the players wait. */
function timeBar(ms) {
  const bar = el('div', { className: 'timebar' });
  bar.style.animationDuration = `${ms}ms`;
  return bar;
}
// a key that was already down when a card came up shouldn't press its buttons
$('card').addEventListener('keydown', (e) => { if (e.repeat && e.code === 'Enter') e.preventDefault(); });
const sayTime = (pitch, seconds) => { if ($('sound').value !== 'off') beep(pitch, seconds); };

/** @param only a single level to try out, instead of a rotation */
async function playMatch(only) {
  if (!lobbyOpen) return;
  if (!players.length || !(only || playable().length)) return drawLobby(); // someone unplugged as Start was pressed
  lobbyOpen = false;
  startAudio().catch(() => {});
  const seconds = Number($('seconds').value);
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    let again = true;
    while (again) {
      const rotation = only ? [only] : buildRotation(playable(), Number($('rounds').value));
      history = [];
      showCard(el('h2', { textContent: 'Plugging in' }));
      for (const p of players) {
        p.console ??= new Console();
        for (const system of new Set(rotation.map((c) => c.system))) await p.console.prepare(system); // so no round has to wait
        Object.assign(p, { total: 0, halfway: 0, deaths: 0, presses: 0, stickers: [], entries: [] });
      }
      let finished = true;
      for (let i = 0; i < rotation.length && finished; i++) {
        finished = await playRound(rotation[i], i, rotation.length, seconds, rotation[i + 1], only && 'Back to lobby');
        if (i + 1 === Math.floor(rotation.length / 2)) for (const p of players) p.halfway = p.total;
      }
      if (finished) await nameNewcomers();
      again = finished && !only && await showFinal();
    }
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
async function playRound(challenge, index, count, seconds, next, after = next ? `Next: ${next.group}` : 'Final standings') {
  const { group, title, goal } = challenge;
  if (challenge.finish) seconds = RACE;
  $('bar-game').textContent = `${group}: ${title}`;
  $('bar-goal').textContent = goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('bar-strip').replaceChildren(roundStrip(count, index));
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
      p.scoreText = (points) => scoreText(challenge, points);
      p.keeper.sync(t.console.emu.ram);
      drawHud(p);
    }
  }
  if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // warm the cache
  await showBriefing(challenge, index, count);
  const counter = el('div', { className: 'count' });
  showCard(counter);
  $('card').classList.add('clear'); // the screens show through, so everyone can find theirs
  for (const n of [3, 2, 1]) { counter.textContent = n; sayTime(440); await wait(800); }
  sayTime(880, 0.3);
  $('card').hidden = true;

  if (!await runRound(challenge, state, seconds)) return false;
  sayTime(330, 0.5);
  await showResults(challenge, after, index, count, count > 1);
  return true;
}

const BRIEFING = 5000;
/** What the game is, what pays, which buttons matter and who sits where. */
async function showBriefing({ id, group, title, goal, difficulty, finish }, index, count) {
  const skip = el('button', { textContent: 'Skip (Start)' });
  const [best] = records.board(id, finish ? RACE : Number($('seconds').value));
  const named = new Set(goal.match(/\b[ABXY]\b/g));
  const detail = el('div', { className: 'brief' });
  if (named.size) detail.append(buttonMap(named));
  if (players.length > 1) detail.append(seatMap());
  showCard(el('p', { textContent: `Round ${index + 1} of ${count}` }), el('h2', { textContent: group }),
    el('h3', {}, title, el('span', { className: 'level', textContent: LEVELS[difficulty ?? 2] })),
    el('p', { className: 'goal', textContent: goal }), ...(best ? [el('p', { textContent: `To beat: ${scoreText({ finish }, best.score)} by ${best.name}` })] : []), detail, timeBar(BRIEFING), skip);
  await waitForContinue(skip, BRIEFING, { buttons: BIT.start }); // not A or B: people mash those
}

/** Where the named buttons are, since the letters printed on controllers differ. Keys too, if someone's on the keyboard. */
function buttonMap(named) {
  const keys = players.some((p) => p.device === 'keyboard') ? { B: 'Z', A: 'X', Y: 'A', X: 'S' } : {};
  const map = el('div', { className: 'pad', role: 'img', ariaLabel: `Buttons used: ${[...named].join(', ')}` },
    ...['X', 'Y', 'A', 'B'].map((b) => el('span', { className: `pad-${b}${named.has(b) ? ' used' : ''}`, textContent: b })));
  const hint = [...named].filter((b) => keys[b]).map((b) => `${b} is ${keys[b]}`).join(', ');
  return el('figure', {}, map, el('figcaption', { textContent: hint ? `On the keyboard: ${hint}` : 'By position on your controller' }));
}

/** The screens as they're laid out behind the card, with who is at each. */
function seatMap() {
  const map = el('div', { className: 'seatmap' }, ...tables.map((t) => el('div', {}, ...t.seats.map(({ player, name }) =>
    el('span', {}, plate(players.indexOf(player)), name ?? '')))));
  map.dataset.count = tables.length;
  return el('figure', {}, map, el('figcaption', { textContent: 'Who plays where' }));
}

function drawHud(p) {
  const { points, deaths } = p.keeper;
  if (p.shown === `${points}/${deaths}`) return;
  p.shown = `${points}/${deaths}`;
  p.scoreEl.textContent = p.scoreText(points);
  p.nameEl.lastChild.textContent = [p.seatName, deaths && `${deaths} ${deaths === 1 ? 'retry' : 'retries'}`].filter(Boolean).join(', ');
}

/** Marks whoever has the most points right now. */
function drawLead() {
  const top = Math.max(...players.map((p) => p.keeper.points));
  for (const p of players) p.hud.classList.toggle('lead', players.length > 1 && top > 0 && p.keeper.points === top);
}

function runRound(challenge, state, seconds) {
  const pressed = playerButtons(challenge);
  const { fps } = tables[0].console.emu;
  let total = Math.round(seconds * fps);
  let frames = 0;
  let finishers = 0;
  if (challenge.finish) for (const t of tables) t.checkpoints = new Checkpoints(state);
  let paused = false;
  let stopSteering = () => {};
  const unpause = () => {
    stopSteering();
    const devices = readDevices();
    for (const p of players) p.ignored = devices.get(p.device) ?? 0; // what's held is for the menu, not the game
    paused = false;
    $('card').hidden = true;
  };
  for (const p of players) Object.assign(p, { ignored: 0, choosing: false, tapping: 0, ledLate: null, pressing: 0 });
  /** Someone got to the end of a race: freeze their screen, and hurry the others along. */
  const crossLine = (t, p) => {
    t.done = true;
    t.console.speaker.clear();
    finishers++;
    p.flashEl.textContent = `${['1st', '2nd', '3rd', '4th'][finishers - 1]} in ${p.keeper.time.toFixed(1)} s`;
    p.flashEl.classList.add('stay');
    if (finishers > 1) return;
    total = Math.min(total, frames + Math.round(LAST_CALL * fps));
    for (const o of players) if (!o.keeper.time) flash(o, `${LAST_CALL} seconds left!`);
  };
  /**
   * What a player's buttons mean to the game. Select waits until it's let go, then counts as a tap,
   * because holding it might be the start of a pause.
   */
  const heldBy = (p, devices) => {
    const all = devices.get(p.device);
    p.ignored &= all;
    const held = all & ~p.ignored;
    if (held & BIT.select) p.choosing = true;
    else if (p.choosing) { p.choosing = false; p.tapping = 6; }
    return (held & ~BIT.select) | (p.tapping > 0 && p.tapping-- ? BIT.select : 0);
  };
  return new Promise((resolve, reject) => {
    const finish = (completed) => {
      stop();
      stopSteering();
      removeEventListener('keydown', onKey);
      resolve(completed);
    };
    const pause = (heading, detail) => {
      paused = true;
      const resume = el('button', { className: 'primary', textContent: 'Resume' });
      const quit = el('button', { textContent: 'Quit to lobby' });
      resume.onclick = unpause;
      quit.onclick = () => finish(false);
      showCard(el('h2', { textContent: heading }), el('p', { textContent: detail }), el('div', { className: 'actions' }, resume, quit));
      resume.focus();
      document.documentElement.classList.add('steering');
      stopSteering = steerCard();
    };
    const onKey = (e) => {
      if (e.code !== 'Escape' || e.repeat) return;
      if (paused) unpause(); else pause('Paused', 'The clock has stopped.');
    };
    addEventListener('keydown', onKey);

    const stop = runLoop(() => {
      if (paused || frames >= total) return;
      try {
        const devices = readDevices();
        const missing = players.findIndex((p) => !isBot(p) && !devices.has(p.device));
        if (missing >= 0) {
          const phone = players[missing].device.startsWith('phone');
          return pause(`Player ${missing + 1} ${phone ? 'lost connection' : 'unplugged'}`,
            phone ? 'Wake the phone and go back to its controller page, then resume.' : 'Reconnect the controller, press a button on it, then resume.');
        }
        for (const p of players) {
          if (isBot(p)) continue;
          p.held = heldBy(p, devices);
          if (!p.choosing || !(p.held & BIT.start)) continue;
          p.choosing = false;
          return pause('Paused', `Player ${players.indexOf(p) + 1} stopped the clock.`);
        }
        if (frames === total - Math.round(5 * fps) && !challenge.finish) {
          const top = Math.max(...players.map((p) => p.keeper.points));
          for (const p of players) p.ledLate = p.keeper.points === top;
        }
        for (const t of tables) {
          if (t.done) continue;
          const inputs = [];
          for (const { player: p, pad, bot } of t.seats) {
            const held = !p || isBot(p) ? bot() : p.held;
            inputs[pad - 1] = pressed(held);
            if (p && held & ~p.pressing) p.presses++;
            if (p) p.pressing = held;
          }
          t.console.frame(inputs);
          const { ram } = t.console.emu;
          let restart = false;
          for (const { player: p } of t.seats) {
            const event = p?.keeper.update(ram, fps);
            if (!event) continue;
            if (event === 'finished') { crossLine(t, p); break; }
            restart = true;
            flash(p, event === 'won' ? `${challenge.winText ?? (challenge.seats ? 'Knockout!' : 'Cleared!')} +${challenge.winBonus ?? 0}` : 'Try again');
          }
          if (restart) {
            t.console.emu.loadState(t.checkpoints?.restart() ?? state);
            for (const { player: p } of t.seats) p?.keeper.sync(t.console.emu.ram);
          } else if (t.checkpoints && !t.done) t.checkpoints.update(t.seats[0].player.keeper.points, () => t.console.emu.saveState());
        }
        // nobody has to watch a computer finish
        const racing = players.filter((p) => !p.keeper.time);
        if (++frames >= total || (finishers && racing.every(isBot))) finish(true);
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
      drawLead();
    }, fps);
  });
}

/** The standings, one row a player. `cells` are the columns after the name, matching `heads`. */
function board(heads, rows) {
  const list = el('ol', {}, ...rows.map(({ player, place, cells }) => {
    const li = el('li', {}, el('span', { className: 'place', textContent: place }),
      el('span', { className: 'who' }, plate(player), el('small', { textContent: isBot(players[player]) ? 'Computer' : players[player].name ?? '' })),
      ...cells.map((text) => el('span', { textContent: text })));
    li.style.setProperty('--c', COLORS[player]);
    return li;
  }));
  const top = el('div', { className: 'heads' }, ...['', '', ...heads].map((textContent) => el('span', { textContent })));
  const node = el('div', { className: 'board' }, top, list);
  node.style.setProperty('--cells', heads.length);
  return node;
}

/** Slides the rows of a board into a new order. `order` has the row numbers, best first. */
function reorder(list, order, placeOf) {
  const rows = [...list.children];
  const before = rows.map((r) => r.getBoundingClientRect().top);
  list.append(...order.map((i) => rows[i]));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  rows.forEach((row, i) => {
    row.querySelector('.place').textContent = placeOf(i);
    const moved = before[i] - row.getBoundingClientRect().top;
    if (moved && !still) row.animate([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-in-out' });
  });
}

/**
 * Puts everyone's score on the level's leaderboard. On a shared screen it only counts against people, or alone, because
 * beating the computer is too easy. Returns the best from before, and which entries are whose.
 */
async function saveScores(challenge) {
  const seconds = challenge.finish ? RACE : Number($('seconds').value);
  const people = players.filter((p) => !isBot(p));
  const scored = challenge.seats && players.length > 1 && people.length < players.length ? [] : people.filter((p) => p.keeper.points > 0);
  const mine = new Map();
  let before = 0;
  try {
    // before there were leaderboards, each browser kept one best score
    const key = `best:${challenge.id}:${seconds}`;
    const kept = Number(localStorage.getItem(key)) || 0;
    if (kept) { await records.add(challenge.id, seconds, [{ name: 'P1', score: kept }]); localStorage.removeItem(key); }
    before = records.board(challenge.id, seconds)[0]?.score ?? 0;
    if (scored.length) {
      const added = await records.add(challenge.id, seconds, scored.map((p) => ({ name: nameOf(p), score: p.keeper.points })));
      added.forEach((id, i) => { if (id) { mine.set(id, players.indexOf(scored[i])); scored[i].entries.push(id); } });
    }
  } catch (e) { console.warn('Scores not saved:', e); }
  return { before, mine, scored, board: records.board(challenge.id, seconds) };
}

/** Asks anyone who made a leaderboard for their initials, unless they've given them. */
async function nameNewcomers() {
  for (const p of players) {
    if (p.name || !p.entries.length) continue;
    const name = await ask(p, 'made a leaderboard!');
    if (name) await records.rename(p.entries, name).catch((e) => console.warn('Name not saved:', e));
  }
}

/** Thumbs for the round's game. Each person has one vote, by d-pad, and a mouse votes for the first of them. */
function ballot() {
  const votes = new Map();
  const sides = [['up', '👍', 'Up'], ['down', '👎', 'Down']].map(([way, icon, label]) => {
    const who = el('span');
    const button = el('button', { ariaLabel: `Vote ${way}` }, `${icon} ${label} `, who);
    button.onclick = () => cast(players.find((p) => !isBot(p)), way);
    return { way, who, button };
  });
  const cast = (p, way) => {
    if (!p || isBot(p)) return;
    votes.set(p, way);
    for (const s of sides) s.who.replaceChildren(...[...votes].filter(([, w]) => w === s.way).map(([v]) => plate(players.indexOf(v))));
  };
  return {
    node: el('div', { className: 'ballot' }, el('span', { textContent: 'Keep this game? Vote with up or down' }), ...sides.map((s) => s.button)),
    press: (p, mask) => { if (mask & BIT.up) cast(p, 'up'); else if (mask & BIT.down) cast(p, 'down'); },
    count: (way) => [...votes.values()].filter((w) => w === way).length,
  };
}

/** Stickers with who got them, for a card. */
function stickerRow(given) {
  return el('ul', { className: 'stickers' }, ...given.map(({ player, id, fresh }) => {
    const s = stickerFor(id);
    return el('li', {}, stickerIcon(s), el('div', {}, el('strong', {}, plate(player), s.name), el('small', { textContent: fresh ? `New! ${s.how}` : s.how })));
  }));
}

/**
 * @param after what the button to move on says
 * @param stickers whether this round can earn any
 */
async function showResults(challenge, after, index, count, stickers) {
  const scores = players.map((p) => p.keeper.points);
  const top = Math.max(...scores);
  const solo = players.length === 1;
  const { before: oldBest, mine, scored, board: tops } = await saveScores(challenge);
  const newBest = Math.max(0, ...scored.map((p) => p.keeper.points));
  const people = players.filter((p) => !isBot(p));
  const points = roundPoints(scores, solo ? oldBest : 0);
  players.forEach((p, i) => { p.total += points[i]; });
  const given = stickers ? give(roundStickers({
    hard: challenge.difficulty === 3, race: Boolean(challenge.finish), oldBest: people.length === players.length ? oldBest : 0,
    players: players.map((p, i) => ({ score: scores[i], deaths: p.keeper.deaths, time: p.keeper.time, ledLate: p.ledLate })),
  })) : [];
  for (const p of players) p.deaths += p.keeper.deaths;
  const place = places(scores);
  history[index] = top > 0 ? players.map((_, i) => i).filter((i) => scores[i] === top && (!solo || top > oldBest)) : [];
  $('bar-strip').replaceChildren(roundStrip(count, index));

  const rows = players.map((p, i) => ({
    player: i, place: place[i], cells: [p.scoreText(scores[i]), `+${points[i].toLocaleString()}`, p.total.toLocaleString()],
  })).sort((a, b) => a.place - b.place);
  const standings = board(['Score', 'Earned', 'Total'], rows);
  const go = el('button', { className: 'primary', textContent: after });
  const number = (n) => scoreText(challenge, n);
  const best = !newBest && !(solo && oldBest) ? ''
    : !oldBest ? `First record on this level. Next time, that is the ${challenge.finish ? 'one' : 'score'} to beat.`
    : challenge.finish ? (newBest > oldBest ? `New record! The old best was ${number(oldBest)}.` : `The best so far is ${number(oldBest)}.`)
    : newBest > oldBest ? `New record, ${number(newBest - oldBest)} better than the old best of ${number(oldBest)}.`
    : newBest === oldBest ? `Level with the best so far: ${number(oldBest)}.`
    : `${number(oldBest - newBest)} short of the best so far, ${number(oldBest)}.`;
  const rule = index || solo ? '' : challenge.finish ? 'First to the end earns 1,000, and the rest by how close they were.' : 'The best score earns 1,000. Half of it earns 500.';
  const title = el('h2', { textContent: `Round ${index + 1} complete` });
  const STAY = 9000;
  const vote = ballot();
  const shown = tops.slice(0, 5);
  const columns = el('div', { className: 'columns' }, standings,
    ...(shown.length ? [el('section', { className: 'tops' }, el('h3', { textContent: 'Leaderboard' }), el('ol', { className: 'top' }, ...boardRows(challenge, shown, mine)))] : []));
  showCard(title, columns, ...(given.length ? [stickerRow(given)] : []), el('p', { textContent: [best, rule].filter(Boolean).join(' ') }), ...(people.length ? [vote.node] : []), timeBar(900 + STAY), go);
  const later = !solo && index > 0 && setTimeout(() => {
    const totals = players.map((p) => p.total);
    const overall = places(totals);
    title.textContent = 'Standings';
    const order = rows.map((_, i) => i).sort((a, b) => overall[rows[a].player] - overall[rows[b].player]);
    reorder(standings.querySelector('ol'), order, (i) => overall[rows[i].player]);
  }, 2000);
  await wait(900); // so mashing doesn't skip the scores
  await waitForContinue(go, STAY, { tick: (left) => { go.textContent = `${after} (${left})`; }, press: vote.press });
  const [up, down] = [vote.count('up'), vote.count('down')];
  if (up || down) records.vote(challenge.id, up, down).catch((e) => console.warn('Vote not saved:', e));
  clearTimeout(later);
}

/** Returns true for a rematch. */
async function showFinal() {
  const given = give(matchStickers({
    history,
    players: players.map((p) => ({ bot: isBot(p), total: p.total, halfway: p.halfway, deaths: p.deaths, presses: p.presses, earned: p.stickers.length })),
  }));
  const totals = players.map((p) => p.total);
  const place = places(totals);
  const won = roundsWon(history, players.length);
  const rows = players.map((p, i) => ({ player: i, place: place[i], cells: [won[i], p.total.toLocaleString()] }))
    .sort((a, b) => a.place - b.place);
  const winners = rows.filter((r) => r.place === 1);
  const solo = players.length === 1;
  const runnerUp = rows.find((r) => r.place > 1);
  const margin = runnerUp ? totals[winners[0].player] - totals[runnerUp.player] : 0;
  const heading = el('h2', { className: 'champion' });
  if (solo) heading.textContent = `${totals[0].toLocaleString()} points`;
  else heading.append(...winners.map((r) => plate(r.player)), winners.length > 1 ? 'tie' : 'wins');
  const bests = solo && !isBot(players[0]);
  const detail = solo ? (bests ? `Out of a possible ${(1000 * history.length).toLocaleString()}, measured against your own bests.` : '')
    : winners.length > 1 ? 'Nothing between them.' : `By ${margin.toLocaleString()} ${margin === 1 ? 'point' : 'points'}.`;
  const again = el('button', { className: 'primary', textContent: 'Rematch' });
  const back = el('button', { textContent: 'Back to lobby' });
  const actions = el('div', { className: 'actions' }, again, back);
  showCard(roundStrip(history.length), heading, el('p', { textContent: detail }), board([bests ? 'Records' : 'Rounds won', 'Total'], rows),
    ...(given.length ? [stickerRow(given)] : []), actions);
  $('card').classList.add('finale');
  await wait(1800); // the reveal, and so mashing doesn't skip it
  return await choose(again, back) === again;
}

drawLobby();
refreshLibrary();
