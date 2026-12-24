// The game itself: starts the lobby, and plays the matches it asks for.
import type { LevelInfo } from '../../shared/types.ts';
import { startAudio } from './audio.ts';
import { roundStrip, showCard, waitForContinue } from './cards.ts';
import { ScoreKeeper } from '../../shared/challenge.ts';
import { fetchRom, fetchState } from './console.ts';
import { $, el, messageOf, wait } from './dom.ts';
import { drawLobby, playable, refreshLibrary, startLobby } from './lobby.ts';
import { freshMatch, party, presses, QUICK, RACE } from './party.ts';
import { nameNewcomers, showFinal, showResults } from './results.ts';
import { buildRotation } from './rotation.ts';
import { buildSeats, consoleOf, drawHud, runRound, sayTime, showBriefing } from './round.ts';

/** @param only a single level to try out, instead of a rotation */
async function playMatch(only?: LevelInfo) {
  if (!party.lobbyOpen) return;
  if (!party.players.length || !(only || playable().length)) return drawLobby(); // someone unplugged as Start was pressed
  party.lobbyOpen = false;
  startAudio().catch(() => {});
  const seconds = QUICK ? 5 : Number($('seconds', 'select').value);
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    let again = true;
    while (again) {
      const rotation = only ? [only] : buildRotation(playable(), Number($('rounds', 'select').value));
      party.history = [];
      showCard(el('h2', { textContent: 'Plugging in' }));
      for (const p of party.players) {
        for (const system of new Set(rotation.map((c) => c.system))) await consoleOf(p).prepare(system); // so no round has to wait
        Object.assign(p, freshMatch());
      }
      let finished = true;
      for (let i = 0; i < rotation.length && finished; i++) {
        finished = await playRound(rotation[i], i, rotation.length, seconds, rotation[i + 1], only ? 'Back to lobby' : undefined);
        if (i + 1 === Math.floor(rotation.length / 2)) for (const p of party.players) p.halfway = p.total;
      }
      if (finished) await nameNewcomers();
      again = finished && !only && await showFinal();
    }
  } catch (e) {
    console.error(e);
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

/** Returns false if the match was quit. */
async function playRound(challenge: LevelInfo, index: number, count: number, seconds: number, next: LevelInfo | undefined, after = next ? `Next: ${next.group}` : 'Final standings') {
  const { group, title, goal } = challenge;
  if (challenge.finish && !QUICK) seconds = RACE;
  $('bar-game').textContent = `${group}: ${title}`;
  $('bar-goal').textContent = goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('bar-strip').replaceChildren(roundStrip(count, index));
  $('clock').textContent = String(seconds);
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
      drawHud(p);
    }
  }
  if (next) Promise.all([fetchRom(next.rom), fetchState(next.id)]).catch(() => {}); // warm the cache
  await showBriefing(challenge, index, count);
  const counter = el('div', { className: 'count' });
  showCard(counter);
  $('card').classList.add('clear'); // the screens show through, so everyone can find theirs
  for (const n of [3, 2, 1]) { counter.textContent = String(n); sayTime(440); await wait(800); }
  sayTime(880, 0.3);
  $('card').hidden = true;

  if (!await runRound(challenge, state, seconds)) return false;
  sayTime(330, 0.5);
  await showResults(challenge, after, index, count, count > 1);
  return true;
}

startLobby((only) => { void playMatch(only); });
