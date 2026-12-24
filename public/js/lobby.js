// The lobby: who plays, which games are in, the leaderboards and the sticker book.
import { STICKERS } from './awards.js';
import { boardRows, stickerIcon } from './cards.js';
import { $, el, fillMenu, option } from './dom.js';
import { BIT } from './emulator.js';
import { deviceName, readDevices } from './input.js';
import { steer } from './menu.js';
import { ask, names } from './namer.js';
import { addBot, book, COLORS, CONFIRM, isBot, MAX_PLAYERS, party, presses, RACE, records } from './party.js';
import { connectPhones, tellPhones } from './phones.js';
import { qrImage } from './qr.js';
import { tally, votedDown } from './records.js';
import { fits } from './rotation.js';

let playMatch; // what Start does, from game.js
const JOIN = CONFIRM | BIT.x | BIT.y | BIT.start;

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
export const playable = () => party.library.challenges.filter((c) => c.ready && !off.has(c.group) && !off.has(c.id) && rightLevel(c) && rightKind(c) && fits(c, party.players.length));
const needsClick = () => $('sound').value !== 'off' && !navigator.userActivation?.hasBeenActive;
const playTime = (s) => [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(' ');

/** The line under the Start button: what's wrong, or what to press. */
function drawNote() {
  const building = party.library.challenges.filter((c) => !c.ready && !c.error && !c.missing).length;
  const broken = party.library.challenges.filter((c) => c.error);
  const ready = playable();
  const note = $('lobby-note');
  note.classList.toggle('bad', Boolean(broken.length));
  note.textContent = !party.library.roms.length ? 'No games found yet. Setup, at the bottom of this page, says what to do.'
    : broken.length ? `${broken.length} challenges could not be prepared: ${broken[0].error}. Setup, at the bottom of this page, has more.`
    : building ? `Preparing levels: ${building} to go. You can start with the ones that are ready.`
    : party.library.challenges.length && party.library.challenges.every((c) => off.has(c.group) || off.has(c.id)) ? 'Every game is switched off. Switch at least one on to play.'
    : party.players.length && !ready.length ? 'Nothing ticked matches this difficulty, category and number of players.'
    : party.players.some((p) => /^(pad|phone)/.test(p.device)) && needsClick() ? 'To hear the games, click this page or press a key once.'
    : party.players.length ? 'Start begins the match, Select leaves. A controller\'s d-pad moves around this page.'
    : 'Controllers show up after you press a button. On a keyboard, press X to join and Enter to start.';
}

export function drawLobby() {
  const focusedId = document.activeElement?.id;
  $('slots').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p = party.players[i];
    const li = el('li', { className: p ? 'slot joined' : 'slot' }, el('b', { textContent: i + 1 }),
      el('span', { textContent: p ? (isBot(p) ? 'Computer' : deviceName(p.device)) : 'Press any button to join' }));
    if (p) li.style.setProperty('--c', COLORS[i]);
    if (p && isBot(p)) {
      const remove = el('button', { textContent: 'Remove', ariaLabel: `Remove computer player ${i + 1}`, id: `seat-${i}` });
      remove.onclick = () => { party.players = party.players.filter((o) => o !== p); drawLobby(); };
      li.append(remove);
    } else if (p) {
      const name = el('button', { textContent: p.name ? `Name: ${p.name}` : 'Add your name', id: `seat-${i}` });
      name.onclick = () => nameInLobby(p);
      li.append(name);
    } else if (!p && i === party.players.length) {
      const add = el('button', { textContent: 'Add computer', id: `seat-${i}` });
      add.onclick = () => { addBot(); drawLobby(); };
      const phone = el('button', { textContent: 'Use a phone', id: 'seat-phone' });
      phone.onclick = openPhones;
      li.append(el('div', { className: 'seat-buttons' }, phone, add));
    }
    return li;
  }));
  tellPhones((id) => party.players.findIndex((p) => p.device === id));
  const ready = playable();
  $('start').disabled = !party.players.length || !ready.length;
  const rounds = Number($('rounds').value);
  const games = new Set(ready.map((c) => c.group)).size;
  $('plan').textContent = games ? `${rounds} rounds, ${playTime(rounds * $('seconds').value)} of play, drawn from ${games} ${games === 1 ? 'game' : 'games'}${ready.some((c) => c.finish) ? '. Races can run longer' : ''}` : '';
  drawNote();
  drawBook();
  drawBoards();

  const groups = new Map();
  for (const c of party.library.challenges.filter(rightKind)) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
  const count = (list) => {
    if (list.some((c) => c.missing)) return 'Needs a chip data file: see Setup';
    const now = list.filter((c) => fits(c, party.players.length));
    if (!now.length) return party.players.length < 2 ? 'Needs 2 or more players' : `Not for ${party.players.length} players`;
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
  }), ...party.library.roms.filter((r) => !r.challenges && !$('category').value && show === 'all')
    .map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  if (!listed.length && groups.size) $('games').append(el('li', {}, el('span', { textContent: { out: 'Nothing is left out.', down: 'Nothing has more votes against it than for it. Vote with up and down after a round.' }[show] ?? 'Every game here is left out.' })));
  if (focused) $('games').querySelector(`[data-group="${CSS.escape(focused)}"]`)?.focus();
  if (focusedId?.startsWith('seat-')) ($(focusedId) ?? $('start')).focus(); // the seats were just drawn again
}

async function nameInLobby(p) {
  await ask(p, 'What are your initials?');
  drawLobby();
}

/** The lobby's leaderboards: a menu of the levels that have one, and the one that's chosen. */
function drawBoards() {
  const found = party.library.challenges.flatMap((c) => (c.finish ? [RACE] : [...$('seconds').options].map((o) => Number(o.value)))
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

/** The menus that depend on which games there are. */
function drawMenus() {
  fillMenu($('category'), [option('', 'Any'), ...party.library.categories
    .filter((name) => party.library.challenges.some((c) => c.categories.includes(name))).map((name) => option(name, name))]);
  const groups = Map.groupBy(party.library.challenges.filter((c) => c.ready), (c) => c.group);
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
  if (here && party.lobbyOpen && party.players.length < MAX_PLAYERS && !party.players.some((p) => p.device === id)) party.players.push({ device: id });
  if (here) $('phone-note').textContent = `${deviceName(id)} is connected.`;
  if (party.lobbyOpen) drawLobby();
  else tellPhones((device) => party.players.findIndex((p) => p.device === device));
});

export async function refreshLibrary() {
  try {
    const r = await fetch('/api/library');
    party.library = await r.json();
    await records.load();
    drawMenus();
    drawLobby();
    if (party.lobbyOpen && party.library.challenges.some((c) => !c.ready && !c.error && !c.missing)) setTimeout(refreshLibrary, 1000);
  } catch {
    $('lobby-note').textContent = 'Lost contact with the game server. Is it still running?';
  }
}

setInterval(() => {
  if (!party.lobbyOpen || party.naming) return;
  let changed = false;
  const before = party.players.length;
  const connected = readDevices();
  party.players = party.players.filter((p) => isBot(p) || connected.has(p.device));
  changed = party.players.length !== before;
  for (const [device, mask] of presses.poll()) {
    const joined = party.players.some((p) => p.device === device);
    if (!joined && mask & JOIN) {
      if (party.players.length < MAX_PLAYERS) { party.players.push({ device, name: names.get(device) }); changed = true; }
    } else if (joined && mask & BIT.select) {
      party.players = party.players.filter((p) => p.device !== device);
      changed = true;
    } else if (joined && mask & BIT.start && !$('start').disabled) {
      playMatch();
      return;
    } else if (joined && mask && device !== 'keyboard') { // a keyboard has Tab, and a mouse beside it
      steer($('lobby'), mask, $('start'));
      if (!party.lobbyOpen) return; // it pressed Start match
    }
  }
  if (changed) drawLobby();
}, 30);

$('start').onclick = () => playMatch();
$('board-level').onchange = drawBoards;
for (const id of ['rounds', 'seconds', 'difficulty', 'category', 'sound']) $(id).onchange = drawLobby;
for (const type of ['pointerup', 'keyup']) addEventListener(type, () => { if (party.lobbyOpen) drawNote(); }, { once: true });
for (const button of $('show').children) button.onclick = () => { show = button.dataset.show; justChanged = new Set(); drawLobby(); };
$('test-level').onchange = () => { $('test-play').disabled = !$('test-level').value; };

$('test-play').onclick = () => {
  const challenge = party.library.challenges.find((c) => c.id === $('test-level').value);
  if (!party.players.length) party.players.push({ device: 'keyboard' });
  while (!fits(challenge, party.players.length) && party.players.length < MAX_PLAYERS) addBot();
  drawLobby();
  if (fits(challenge, party.players.length)) playMatch(challenge);
  else $('lobby-note').textContent = `That level is for ${challenge.seats.length} players.`;
};

/** Opens the lobby for the first time. `play` starts a match: of one level if it's given one. */
export function startLobby(play) {
  playMatch = play;
  drawLobby();
  refreshLibrary();
}
