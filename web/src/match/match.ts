// A match: draws up the rotation, plays its rounds, and goes back to the lobby.
import type { LevelInfo } from '../../../shared/api.ts';
import { ScoreKeeper } from '../../../shared/challenge.ts';
import { messageOf } from '../../../shared/text.ts';
import { startAudio } from '../devices/audio.ts';
import { fetchRom, fetchState } from '../devices/console.ts';
import { drawLobby, refreshLibrary } from '../lobby/lobby.ts';
import { playable } from '../lobby/game-list.ts';
import { freshMatch, party, presses } from '../party/party.ts';
import { playLength, settings } from '../party/settings.ts';
import { buildRotation } from '../rules/rotation.ts';
import { $, el } from '../ui/dom.ts';
import { countDown, sayTime, showBriefing } from './briefing.ts';
import { roundStrip, showCard, waitForContinue } from './cards.ts';
import { nameNewcomers, showFinal, showResults } from './results.ts';
import { runRound } from './round.ts';
import { buildSeats, consoleOf } from './seats.ts';

/** @param only a single level to try out, instead of a rotation */
export async function playMatch(only?: LevelInfo) {
  if (!party.lobbyOpen) return;
  if (!party.players.length || !(only || playable().length)) return drawLobby(); // someone unplugged as Start was pressed
  party.lobbyOpen = false;
  startAudio().catch(() => {});
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    if (only) await playRounds([only], 'Back to lobby');
    else while (await playRounds(buildRotation(playable(), settings.rounds), 'Final standings') && await showFinal());
  } catch (e) {
    console.error(e);
    for (const p of party.players) { p.console?.speaker.clear(); p.console = undefined; } // a crashed emulator stays broken, so start fresh ones
    const back = el('button', { className: 'primary', textContent: 'Back to lobby' });
    showCard(el('h2', { textContent: 'That game jammed' }), el('p', { textContent: messageOf(e) }), back);
    await waitForContinue(back);
  }
  for (const p of party.players) p.console?.speaker.clear();
  $('card').hidden = true;
  $('stage').hidden = true;
  $('lobby').hidden = false;
  presses.poll();
  party.lobbyOpen = true;
  void refreshLibrary();
}

/** Plays a whole rotation. Returns false if it was quit. `after` is what comes after the last round. */
async function playRounds(rotation: LevelInfo[], after: string) {
  party.history = [];
  showCard(el('h2', { textContent: 'Plugging in' }));
  for (const p of party.players) {
    for (const system of new Set(rotation.map((c) => c.system))) await consoleOf(p).prepare(system); // so no round has to wait
    Object.assign(p, freshMatch());
  }
  for (const [i, challenge] of rotation.entries()) {
    const next = rotation.at(i + 1);
    const state = await setUp(challenge, i, rotation.length);
    if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // so they're here by then
    await showBriefing(challenge, i, rotation.length);
    await countDown();
    if (!await runRound(challenge, state, playLength(challenge))) return false;
    sayTime(330, 0.5);
    await showResults(challenge, i, rotation.length, next ? `Next: ${next.group}` : after);
    if (i + 1 === Math.floor(rotation.length / 2)) for (const p of party.players) p.halfway = p.total;
  }
  await nameNewcomers();
  return true;
}

/** Seats everyone and puts the game in, ready to go. Returns the level's starting point. */
async function setUp(challenge: LevelInfo, index: number, count: number) {
  $('bar-game').textContent = `${challenge.group}: ${challenge.title}`;
  $('bar-goal').textContent = challenge.goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('bar-strip').replaceChildren(roundStrip(count, index));
  $('clock').textContent = String(playLength(challenge));
  $('clock').classList.remove('low');

  const [rom, state] = await Promise.all([fetchRom(challenge.rom), fetchState(challenge.id)]);
  for (const p of party.players) p.console?.speaker.clear(); // some sit this round out
  buildSeats(challenge, index);
  for (const t of party.tables) {
    t.console.insert(challenge, rom);
    t.console.preview(state);
    for (const { player: p, ...rules } of t.seats) {
      if (!p) continue;
      p.keeper = new ScoreKeeper({ ...challenge, ...rules });
      p.keeper.sync(t.console.emu.ram);
      p.hud.draw(p.keeper);
    }
  }
  return state;
}
