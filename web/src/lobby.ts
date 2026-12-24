// The lobby: who plays, which games are in, the leaderboards and the sticker book.
import type { LevelInfo, PhonesInfo } from '../../shared/types.ts';
import { STICKERS } from './awards.ts';
import { boardRows, stickerIcon } from './cards.ts';
import { $, api, el, fillMenu, messageOf, option } from './dom.ts';
import { BIT } from '../../shared/buttons.ts';
import { deviceName, readDevices } from './input.ts';
import { steer } from './menu.ts';
import { ask, names } from './namer.ts';
import { addBot, book, COLORS, CONFIRM, isBot, join, MAX_PLAYERS, party, presses, RACE, records, type Player } from './party.ts';
import { connectPhones, tellPhones } from './phones.ts';
import { qrImage } from './qr.ts';
import { tally, votedDown, type Tally } from './records.ts';
import { fits } from './rotation.ts';

/** Starts a match: of one level if it's given one. */
type Play = (only?: LevelInfo) => void;
let playMatch: Play; // what Start does, from game.ts
const JOIN = CONFIRM | BIT.x | BIT.y | BIT.start;

// ?bots=2 starts the lobby with computer players already in it. ?level=beast-swamp picks a level to test.
const query = new URLSearchParams(location.search);

const bots = Math.min(MAX_PLAYERS, Number(query.get('bots')) || 0);
for (let i = 0; i < bots; i++) addBot();

// Games switched off in the lobby, by name, and single levels, by id. Remembered in this browser until switched back on.
const OFF_KEY = 'game-rotation:off';

let off = new Set<string>();
try { off = new Set(JSON.parse(localStorage.getItem(OFF_KEY) ?? '[]') as string[]); } catch { /* start with everything on */ }

function setOff(key: string, isOff: boolean) {
  if (isOff) off.add(key); else off.delete(key);
  try { localStorage.setItem(OFF_KEY, JSON.stringify([...off])); } catch { /* still applies until reload */ }
}

const rightLevel = (c: LevelInfo) => $('difficulty', 'select').value.includes(String(c.difficulty ?? 2));
/** Which games the lobby lists: all, in (ticked), out (unticked) or down (more votes against than for). */
type Show = 'all' | 'in' | 'out' | 'down';
let show: Show = 'all';
let justChanged = new Set<string>(); // stay listed until the list is changed, so a wrong click is easy to undo
const rightKind = (c: LevelInfo) => !$('category', 'select').value || c.categories.includes($('category', 'select').value);
export const playable = () => party.library.challenges.filter((c) => c.ready && !off.has(c.group) && !off.has(c.id) && rightLevel(c) && rightKind(c) && fits(c, party.players.length));
const needsClick = () => $('sound', 'select').value !== 'off' && !navigator.userActivation?.hasBeenActive;
const playTime = (s: number) => [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(' ');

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

/** A line in the lobby's list: a game, or one level. The key is what it's switched off by. */
interface GameRow { key: string; name: string; list: LevelInfo[]; small: string; votes: Tally; out: boolean }

export function drawLobby() {
  const focusedId = document.activeElement?.id;
  $('slots').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, i) => {
    const p: Player | undefined = party.players[i];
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
  $('start', 'button').disabled = !party.players.length || !ready.length;
  const rounds = Number($('rounds', 'select').value);
  const games = new Set(ready.map((c) => c.group)).size;
  $('plan').textContent = games ? `${rounds} rounds, ${playTime(rounds * Number($('seconds', 'select').value))} of play, drawn from ${games} ${games === 1 ? 'game' : 'games'}${ready.some((c) => c.finish) ? '. Races can run longer' : ''}` : '';
  drawNote();
  drawBook();
  drawBoards();

  const groups = Map.groupBy(party.library.challenges.filter(rightKind), (c) => c.group);
  const count = (list: LevelInfo[]) => {
    if (list.some((c) => c.missing)) return 'Needs a chip data file: see Setup';
    const now = list.filter((c) => fits(c, party.players.length));
    if (!now.length) return party.players.length < 2 ? 'Needs 2 or more players' : `Not for ${party.players.length} players`;
    const n = now.filter((c) => rightLevel(c) && !off.has(c.id)).length;
    if (!n && now.every((c) => off.has(c.id))) return 'Every level is off';
    return n ? `${n} ${n === 1 ? 'level' : 'levels'}` : 'None at this difficulty';
  };
  // A row for each game. Single levels get one too once they're left out or voted down.
  const row = (key: string, name: string, list: LevelInfo[], small: string): GameRow => ({ key, name, list, small, votes: tally(records.votes, list), out: off.has(key) });
  const rows = [...groups].map(([name, list]) => row(name, name, list, list[0].categories.join(', ')));
  const levels = [...groups.values()].filter((list) => list.length > 1).flat().map((c) => row(c.id, `${c.group}: ${c.title}`, [c], 'One level'));
  const lists: Record<Show, GameRow[]> = {
    all: rows,
    in: rows.filter((r) => !r.out || justChanged.has(r.key)),
    out: [...rows, ...levels].filter((r) => r.out || justChanged.has(r.key)),
    down: [...rows, ...levels].filter((r) => votedDown(records.votes, r.list)).sort((a, b) => a.votes.net - b.votes.net),
  };
  const listed = lists[show];
  const out = rows.filter((r) => r.out).length;
  const labels: Record<Show, string> = {
    all: `All (${groups.size})`, in: `In the rotation (${groups.size - out})`,
    out: `Left out (${[...rows, ...levels].filter((r) => r.out).length})`, down: `Voted down (${lists.down.length})`,
  };
  for (const [button, which] of showButtons()) {
    button.textContent = labels[which];
    button.ariaPressed = String(which === show);
  }
  const drop = listed.filter((r) => !r.out);
  $('drop').hidden = show !== 'down' || !drop.length;
  $('drop').onclick = () => { for (const r of drop) setOff(r.key, true); drawLobby(); showButtons().at(-1)?.[0].focus(); };
  $('chosen').textContent = `${groups.size - out} of ${groups.size} in the rotation`;
  const focused = document.activeElement instanceof HTMLElement && document.activeElement.dataset.group;
  $('games').replaceChildren(...listed.map(({ key, name, list, small, votes }) => {
    const box = el('input', { type: 'checkbox', checked: !off.has(key) });
    box.dataset.group = key;
    box.onchange = () => { setOff(key, !box.checked); justChanged.add(key); drawLobby(); };
    const says = votes.up || votes.down ? el('span', { className: 'tally', textContent: `👍 ${votes.up} 👎 ${votes.down}`, ariaLabel: `${votes.up} up, ${votes.down} down` }) : '';
    return el('li', { className: box.checked ? '' : 'off' },
      el('label', {}, box, name, el('small', { textContent: small })), says, el('span', { textContent: box.checked ? count(list) : 'Off' }));
  }), ...party.library.roms.filter((r) => !r.challenges && !$('category', 'select').value && show === 'all')
    .map((r) => el('li', {}, r.name, el('span', { textContent: 'Needs a challenge' }))));
  if (!listed.length && groups.size) $('games').append(el('li', {}, el('span', { textContent: nothingListed[show] })));
  if (focused) $('games').querySelector<HTMLElement>(`[data-group="${CSS.escape(focused)}"]`)?.focus();
  if (focusedId?.startsWith('seat-')) (document.getElementById(focusedId) ?? $('start')).focus(); // the seats were just drawn again
}

/** The buttons that choose what the list shows. */
const showButtons = () => [...$('show').querySelectorAll('button')].map((b) => [b, b.dataset.show as Show] as const);
const nothingListed: Record<Show, string> = {
  all: 'Every game here is left out.', in: 'Every game here is left out.', out: 'Nothing is left out.',
  down: 'Nothing has more votes against it than for it. Vote with up and down after a round.',
};

async function nameInLobby(p: Player) {
  await ask(p, 'What are your initials?');
  drawLobby();
}

/** The lobby's leaderboards: a menu of the levels that have one, and the one that's chosen. */
function drawBoards() {
  const found = party.library.challenges.flatMap((c) => (c.finish ? [RACE] : [...$('seconds', 'select').options].map((o) => Number(o.value)))
    .filter((s) => records.board(c.id, s).length).map((s) => ({ c, s, key: `${c.id}:${s}` })));
  $('board-count').textContent = found.length ? `${found.length} ${found.length === 1 ? 'board' : 'boards'}` : 'None yet';
  $('board-level').parentElement!.hidden = !found.length;
  fillMenu($('board-level', 'select'), [...Map.groupBy(found, ({ c }) => c.group)].map(([label, list]) => el('optgroup', { label },
    ...list.map(({ c, s, key }) => option(key, `${label}: ${c.title}${c.finish ? '' : `, ${s} seconds`}`)))));
  const at = found.find(({ key }) => key === $('board-level', 'select').value);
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
  fillMenu($('category', 'select'), [option('', 'Any'), ...party.library.categories
    .filter((name) => party.library.challenges.some((c) => c.categories.includes(name))).map((name) => option(name, name))]);
  const groups = Map.groupBy(party.library.challenges.filter((c) => c.ready), (c) => c.group);
  fillMenu($('test-level', 'select'), [...groups].map(([label, list]) => el('optgroup', { label }, ...list.map((c) => option(c.id, `${label}: ${c.title}`)))));
  const wanted = query.get('level');
  if (wanted && groups.size) {
    $('test', 'details').open = true;
    $('test-level', 'select').value = wanted;
    query.delete('level'); // only the first time
  }
  $('test-play', 'button').disabled = !$('test-level', 'select').value;
}

// Phones as controllers: a panel with a code to scan. Opening it is what lets phones in at all.
let address = 0; // which of this computer's addresses the code uses

async function openPhones() {
  $('phones').hidden = false;
  try {
    const { port, code, addresses } = await api<PhonesInfo>('phones', 'POST', { on: true });
    const at = addresses[address % addresses.length] as string | undefined;
    $('qr').innerHTML = at ? qrImage(`http://${at}:${port}/#${code}`) : '';
    $('phone-link').textContent = at ? `${at}:${port}` : '';
    $('phone-code').textContent = code;
    $('phone-note').textContent = at ? 'If Windows asks about the firewall, allow it. If the page won\'t open, see Setup.' : 'This computer isn\'t on a network.';
    $('phones-other').hidden = addresses.length < 2;
  } catch (e) {
    for (const id of ['qr', 'phone-link', 'phone-code']) $(id).replaceChildren();
    $('phone-note').textContent = messageOf(e);
    $('phones-other').hidden = true;
  }
  $('phones-done').focus();
}

$('phones-done').onclick = async () => {
  $('phones').hidden = true;
  $('start').focus();
  const { connected } = await api<PhonesInfo>('phones');
  if (!connected) await api('phones', 'POST', { on: false }); // nobody came, so shut the door again
};

$('phones-other').onclick = () => { address++; void openPhones(); };

connectPhones((id, here) => {
  // scanning the code is asking to play, so take a seat straight away
  if (here && party.lobbyOpen && !party.players.some((p) => p.device === id)) join(id);
  if (here) $('phone-note').textContent = `${deviceName(id)} is connected.`;
  if (party.lobbyOpen) drawLobby();
  else tellPhones((device) => party.players.findIndex((p) => p.device === device));
});

export async function refreshLibrary() {
  try {
    party.library = await api('library');
    await records.load();
    drawMenus();
    drawLobby();
    if (party.lobbyOpen && party.library.challenges.some((c) => !c.ready && !c.error && !c.missing)) setTimeout(() => { void refreshLibrary(); }, 1000);
  } catch {
    $('lobby-note').textContent = 'Lost contact with the game server. Is it still running?';
  }
}

setInterval(() => {
  if (!party.lobbyOpen || party.naming) return;
  const before = party.players.length;
  const connected = readDevices();
  party.players = party.players.filter((p) => isBot(p) || connected.has(p.device));
  let changed = party.players.length !== before;
  for (const [device, mask] of presses.poll()) {
    const joined = party.players.some((p) => p.device === device);
    if (!joined && mask & JOIN) {
      if (join(device, names.get(device))) changed = true;
    } else if (joined && mask & BIT.select) {
      party.players = party.players.filter((p) => p.device !== device);
      changed = true;
    } else if (joined && mask & BIT.start && !$('start', 'button').disabled) {
      playMatch();
      return;
    } else if (joined && mask && device !== 'keyboard') { // a keyboard has Tab, and a mouse beside it
      steer($('lobby'), mask, $('start', 'button'));
      if (!party.lobbyOpen) return; // it pressed Start match
    }
  }
  if (changed) drawLobby();
}, 30);

$('start').onclick = () => playMatch();
$('board-level').onchange = drawBoards;
for (const id of ['rounds', 'seconds', 'difficulty', 'category', 'sound']) $(id).onchange = drawLobby;
for (const type of ['pointerup', 'keyup']) addEventListener(type, () => { if (party.lobbyOpen) drawNote(); }, { once: true });
for (const [button, which] of showButtons()) button.onclick = () => { show = which; justChanged = new Set(); drawLobby(); };
$('test-level').onchange = () => { $('test-play', 'button').disabled = !$('test-level', 'select').value; };

$('test-play').onclick = () => {
  const challenge = party.library.challenges.find((c) => c.id === $('test-level', 'select').value);
  if (!challenge) return;
  if (!party.players.length) join('keyboard');
  while (!fits(challenge, party.players.length) && party.players.length < MAX_PLAYERS) addBot();
  drawLobby();
  if (fits(challenge, party.players.length)) playMatch(challenge);
  else $('lobby-note').textContent = `That level is for ${challenge.seats?.length} players.`;
};

/** Opens the lobby for the first time. */
export function startLobby(play: Play) {
  playMatch = play;
  drawLobby();
  void refreshLibrary();
}
