// A match: draws up the rotation, plays its rounds, and goes back to the lobby.
import type { LevelInfo } from '../../../shared/api.ts';
import { ScoreKeeper } from '../../../shared/challenge.ts';
import { messageOf } from '../../../shared/text.ts';
import { startAudio } from '../devices/audio.ts';
import { fetchRom, fetchState } from '../devices/console.ts';
import { drawLobby, refreshLibrary } from '../lobby/lobby.ts';
import { playable } from '../lobby/game-list.ts';
import { freshMatch, MAX_PLAYERS, numberOf, party, presses, records } from '../party/party.ts';
import { ruleOn } from '../party/house-rules.ts';
import { favor } from '../party/records.ts';
import { boardLength, playLength, QUICK, settings } from '../party/settings.ts';
import { buildRotation } from '../rules/rotation.ts';
import { isPicked, makeRounds, planSpecials, type Round } from '../rules/rounds.ts';
import { getGhost } from '../ui/api.ts';
import { $, el } from '../ui/dom.ts';
import { countDown, sayTime, showBriefing } from './briefing.ts';
import { roundStrip, showCard, waitForContinue } from './cards.ts';
import { Ghost, scrapGhost } from './ghost.ts';
import { chooser, pickRound } from './picks.ts';
import { nameNewcomers, showFinal, showResults } from './results.ts';
import { runRound } from './round.ts';
import { buildSeats, consoleOf } from './seats.ts';

const draw = (from: LevelInfo[], count: number) => buildRotation(from, count, Math.random, ruleOn('votes') ? (levels) => favor(records.votes, levels) : undefined);

/** A new set of rounds, with whichever house rules are on. */
function planMatch() {
  const several = party.players.length > 1;
  const specials = planSpecials(settings.rounds, [...(ruleOn('twists') ? ['twist' as const] : []), ...(ruleOn('potato') && several ? ['potato' as const] : [])]);
  return makeRounds(draw(playable(), settings.rounds), specials, playable(), ruleOn('finale') && several ? 2 : 1);
}

/** @param only a single round to try out, instead of a rotation */
export async function playMatch(only?: Round<LevelInfo>) {
  if (!party.lobbyOpen) return;
  if (!party.players.length || !(only || playable().length)) return drawLobby(); // someone unplugged as Start was pressed
  party.lobbyOpen = false;
  party.teams = !only && ruleOn('teams') && party.players.length === MAX_PLAYERS;
  startAudio().catch(() => {});
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    if (only) await playRounds([only], 'Back to lobby');
    else while (await playRounds(planMatch(), 'Final standings') && await showFinal());
  } catch (e) {
    console.error(e);
    for (const p of party.players) { p.console?.speaker.clear(); p.console = undefined; } // a crashed emulator stays broken, so start fresh ones
    scrapGhost();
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
async function playRounds(rotation: Round<LevelInfo>[], after: string) {
  const pool = playable();
  const picks = ruleOn('picks') && rotation.length > 1;
  party.history = [];
  showCard(el('h2', { textContent: 'Plugging in' }));
  for (const p of party.players) {
    for (const system of new Set(rotation.map((r) => r.level.system))) await consoleOf(p).prepare(system); // so no round has to wait
    Object.assign(p, freshMatch());
  }
  for (let i = 0; i < rotation.length; i++) {
    const round = rotation[i];
    const { level: challenge } = round;
    const next = rotation.at(i + 1)?.level;
    const state = await setUp(round, i, rotation.length);
    if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // so they're here by then
    await showBriefing(round, i, rotation.length);
    await countDown();
    if (!await runRound(round, state, playLength(challenge))) return false;
    sayTime(330, 0.5);
    const picker = () => (picks && isPicked(i + 1, rotation.length) ? chooser() : undefined);
    await showResults(round, i, rotation.length, () => {
      const p = picker();
      return !next ? after : p ? `Next: P${numberOf(p) + 1} picks` : `Next: ${next.group}`;
    });
    const p = next && picker();
    if (p) rotation[i + 1] = await pickRound(p, rotation[i + 1], rotation.slice(0, i + 1).map((r) => r.level), pool.filter((c) => !rotation.some((r, j) => j > i && r.level === c)), draw);
    if (i + 1 === Math.floor(rotation.length / 2)) for (const p of party.players) p.halfway = p.total;
  }
  await nameNewcomers();
  return true;
}

/** Seats everyone and puts the game in, ready to go. Returns the level's starting point. */
async function setUp(round: Round<LevelInfo>, index: number, count: number) {
  const { level: challenge, special, twist } = round;
  $('bar-game').textContent = `${challenge.group}: ${challenge.title}`;
  $('bar-goal').textContent = challenge.goal;
  $('bar-round').textContent = [`Round ${index + 1} of ${count}`, special === 'potato' ? 'Hot potato' : twist?.name, round.worth > 1 && 'Double points'].filter(Boolean).join(' · ');
  $('bar-strip').replaceChildren(roundStrip(count, index));
  $('clock').textContent = String(playLength(challenge));
  $('clock').classList.remove('low');

  const [rom, state] = await Promise.all([fetchRom(challenge.rom), fetchState(challenge.id)]);
  for (const p of party.players) p.console?.speaker.clear(); // some sit this round out
  for (const p of party.players) await consoleOf(p).prepare(challenge.system); // it may have been picked just now
  buildSeats(round, index);
  for (const t of party.tables) {
    t.console.insert(challenge, rom);
    t.console.preview(state);
    if (special === 'potato') {
      t.shared = new ScoreKeeper(challenge);
      t.shared.sync(t.console.emu.ram);
    }
    for (const { player: p, ...rules } of t.seats) {
      if (!p) continue;
      p.keeper = new ScoreKeeper(t.shared ? {} : { ...challenge, ...rules }); // hot potato adds the points itself
      p.keeper.sync(t.console.emu.ram);
      p.hud.draw(p.keeper);
    }
  }
  party.tables[0].node?.append(...(await ghostFor(round, rom, state) ?? []));
  return state;
}

/** The record holder's run, when someone plays alone. Fetching it isn't worth holding up the game for. */
async function ghostFor({ level, special }: Round<LevelInfo>, rom: Uint8Array, state: Uint8Array) {
  party.ghost = undefined;
  if (!ruleOn('ghosts') || special || level.seats || party.players.length > 1 || QUICK) return;
  try {
    const best = await getGhost(level.id, boardLength(level));
    if (best) party.ghost = await Ghost.summon(level, best, rom, state);
  } catch (e) {
    scrapGhost();
    console.warn('No ghost:', e);
  }
  return party.ghost && [party.ghost.node];
}
