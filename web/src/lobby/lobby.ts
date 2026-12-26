// The lobby: draws its parts, lets controllers in, and starts matches.
import type { LevelInfo } from '../../../shared/api.ts';
import { BIT } from '../../../shared/buttons.ts';
import { count } from '../../../shared/text.ts';
import { deviceName, kindOf, type Device } from '../devices/device.ts';
import { readDevices } from '../devices/input.ts';
import { steer } from '../devices/menu.ts';
import { connectPhones, tellPhones } from '../devices/phones.ts';
import { names } from '../party/namer.ts';
import { addBot, CONFIRM, isBot, join, leave, MAX_PLAYERS, party, playerOn, presses, records } from '../party/party.ts';
import { settings } from '../party/settings.ts';
import { fits } from '../rules/rotation.ts';
import { get } from '../ui/api.ts';
import { $, option } from '../ui/dom.ts';
import { drawCategories, drawGames, everythingOff, playable } from './game-list.ts';
import { welcome } from './phone-panel.ts';
import { TWISTS, makeRound, suits, twistsFor, type Round } from '../rules/rounds.ts';
import { startRules } from './rules-panel.ts';
import { drawSeats } from './seats.ts';
import { drawBoards, drawBook, drawTestMenu, testLevel } from './shelf.ts';

/** Starts a match: of one round if it's given one. */
type Play = (only?: Round<LevelInfo>) => void;
let playMatch: Play; // what Start does, from match.ts
const JOIN = CONFIRM | BIT.x | BIT.y | BIT.start;

const waiting = (c: LevelInfo) => !c.ready && !c.error && !c.missing;
const needsClick = () => settings.sound !== 'off' && !navigator.userActivation.hasBeenActive;
const playTime = (s: number) => [s >= 60 && `${Math.floor(s / 60)} min`, s % 60 && `${s % 60} s`].filter(Boolean).join(' ');

/** The line under the Start button: what's wrong, or what to press. */
function drawNote() {
  const { roms, challenges } = party.library;
  const { players } = party;
  const broken = challenges.filter((c) => c.error);
  const building = challenges.filter(waiting).length;
  $('lobby-note').classList.toggle('bad', broken.length > 0);
  $('lobby-note').textContent = !roms.length ? 'No games found yet. The Setup page, linked here, says what to do.'
    : broken.length ? `${broken.length} challenges could not be prepared: ${broken[0].error}. The Setup page, linked here, has more.`
    : building ? `Preparing levels: ${building} to go. You can start with the ones that are ready.`
    : everythingOff() ? 'Every game is switched off. Switch at least one on to play.'
    : players.length && !playable().length ? 'Nothing ticked matches this difficulty, category and number of players.'
    : players.some((p) => ['pad', 'phone'].includes(kindOf(p.device))) && needsClick() ? 'To hear the games, click this page or press a key once.'
    : players.length ? 'Start begins the match, Select leaves. A controller\'s d-pad moves around this page.'
    : 'Controllers show up after you press a button. On a keyboard, press X to join and Enter to start.';
}

/** The Start button, and what it would start. */
function drawPlan() {
  const ready = playable();
  const { rounds, seconds } = settings;
  const games = new Set(ready.map((c) => c.group)).size;
  $('start', 'button').disabled = !party.players.length || !games;
  $('plan').textContent = !games ? ''
    : `${rounds} rounds, ${playTime(rounds * seconds)} of play, drawn from ${count(games, 'game')}${ready.some((c) => c.finish) ? '. Races can run longer' : ''}`;
}

export function drawLobby() {
  const focused = document.activeElement?.id;
  drawSeats(drawLobby);
  tellPhones(playerOn);
  drawPlan();
  drawNote();
  drawBook();
  drawBoards();
  drawGames(drawLobby);
  if (focused?.startsWith('seat-')) (document.getElementById(focused) ?? $('start')).focus(); // the seats were just drawn again
}

export async function refreshLibrary() {
  try {
    party.library = await get('library');
    await records.load();
    drawCategories();
    drawTestMenu();
    drawLobby();
    if (party.lobbyOpen && party.library.challenges.some(waiting)) setTimeout(() => { void refreshLibrary(); }, 1000);
  } catch {
    $('lobby-note').textContent = 'Lost contact with the game server. Is it still running?';
  }
}

/** Lets people join, leave and start with their controllers, and move around the page. */
function watchDevices() {
  if (!party.lobbyOpen || party.naming) return;
  const connected = readDevices();
  const gone = party.players.filter((p) => !isBot(p) && !connected.has(p.device));
  gone.forEach(leave);
  let changed = gone.length > 0;
  for (const [device, mask] of presses.poll()) {
    const player = party.players.find((p) => p.device === device);
    if (!player) {
      if (mask & JOIN && join(device, names.get(device))) changed = true;
    } else if (mask & BIT.select) {
      leave(player);
      changed = true;
    } else if (mask & BIT.start && !$('start', 'button').disabled) {
      playMatch();
      return;
    } else if (mask && device !== 'keyboard') { // a keyboard has Tab, and a mouse beside it
      steer($('lobby'), mask, $('start', 'button'));
      if (!party.lobbyOpen) return; // it pressed Start match
    }
  }
  if (changed) drawLobby();
}

function phoneChanged(id: Device, here: boolean) {
  // scanning the code is asking to play, so take a seat straight away
  if (here && party.lobbyOpen && playerOn(id) < 0) join(id, names.get(id));
  if (here) welcome(deviceName(id));
  if (party.lobbyOpen) drawLobby(); else tellPhones(playerOn);
}

/** Tries out one level, with computer players in any seats it needs filled. */
function playTest() {
  const challenge = testLevel();
  if (!challenge) return;
  const way = $('test-way', 'select').value;
  const twist = twistsFor(challenge).find((t) => t.id === way);
  const special = way === 'potato' ? way : twist ? 'twist' : null;
  if ((way && !special) || !suits(special, challenge)) { $('lobby-note').textContent = 'That level can\'t be played that way.'; return; }
  if (!party.players.length) join('keyboard');
  while ((!fits(challenge, party.players.length) || (special === 'potato' && party.players.length < 2)) && party.players.length < MAX_PLAYERS) addBot();
  drawLobby();
  if (fits(challenge, party.players.length)) playMatch({ ...makeRound(challenge, special), twist });
  else $('lobby-note').textContent = `That level is for ${challenge.seats?.length} players.`;
}

/** Opens the lobby for the first time. */
export function startLobby(play: Play) {
  playMatch = play;
  // ?bots=2 starts with computer players already in it
  const bots = Math.min(MAX_PLAYERS, Number(new URLSearchParams(location.search).get('bots')) || 0);
  for (let i = 0; i < bots; i++) addBot();
  startRules(drawLobby);
  $('test-way').append(...TWISTS.map((t) => option(t.id, t.name)), option('potato', 'Hot potato'));
  $('start').onclick = () => playMatch();
  $('test-play').onclick = playTest;
  for (const id of ['rounds', 'seconds', 'difficulty', 'category', 'sound']) $(id).onchange = drawLobby;
  for (const type of ['pointerup', 'keyup'] as const) addEventListener(type, () => { if (party.lobbyOpen) drawNote(); }, { once: true });
  connectPhones(phoneChanged);
  setInterval(watchDevices, 30);
  drawLobby();
  void refreshLibrary();
}
