// The game itself: starts the lobby, and plays the matches it asks for.
import { startAudio } from './audio.js';
import { roundStrip, showCard, waitForContinue } from './cards.js';
import { ScoreKeeper, scoreText } from './challenge.js';
import { Console, fetchRom, fetchState } from './console.js';
import { $, el, wait } from './dom.js';
import { drawLobby, playable, refreshLibrary, startLobby } from './lobby.js';
import { party, presses, QUICK, RACE } from './party.js';
import { nameNewcomers, showFinal, showResults } from './results.js';
import { buildRotation } from './rotation.js';
import { buildSeats, drawHud, runRound, sayTime, showBriefing } from './round.js';

/** @param only a single level to try out, instead of a rotation */
async function playMatch(only) {
  if (!party.lobbyOpen) return;
  if (!party.players.length || !(only || playable().length)) return drawLobby(); // someone unplugged as Start was pressed
  party.lobbyOpen = false;
  startAudio().catch(() => {});
  const seconds = QUICK ? 5 : Number($('seconds').value);
  $('lobby').hidden = true;
  $('stage').hidden = false;
  try {
    let again = true;
    while (again) {
      const rotation = only ? [only] : buildRotation(playable(), Number($('rounds').value));
      party.history = [];
      showCard(el('h2', { textContent: 'Plugging in' }));
      for (const p of party.players) {
        p.console ??= new Console();
        for (const system of new Set(rotation.map((c) => c.system))) await p.console.prepare(system); // so no round has to wait
        Object.assign(p, { total: 0, halfway: 0, deaths: 0, presses: 0, stickers: [], entries: [] });
      }
      let finished = true;
      for (let i = 0; i < rotation.length && finished; i++) {
        finished = await playRound(rotation[i], i, rotation.length, seconds, rotation[i + 1], only && 'Back to lobby');
        if (i + 1 === Math.floor(rotation.length / 2)) for (const p of party.players) p.halfway = p.total;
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
  for (const p of party.players) p.console?.speaker.clear();
  $('card').hidden = true;
  $('stage').hidden = true;
  $('lobby').hidden = false;
  presses.poll();
  party.lobbyOpen = true;
  refreshLibrary();
}

/** Returns false if the match was quit. */
async function playRound(challenge, index, count, seconds, next, after = next ? `Next: ${next.group}` : 'Final standings') {
  const { group, title, goal } = challenge;
  if (challenge.finish && !QUICK) seconds = RACE;
  $('bar-game').textContent = `${group}: ${title}`;
  $('bar-goal').textContent = goal;
  $('bar-round').textContent = `Round ${index + 1} of ${count}`;
  $('bar-strip').replaceChildren(roundStrip(count, index));
  $('clock').textContent = seconds;
  $('clock').classList.remove('low');

  const [rom, state] = await Promise.all([fetchRom(challenge.rom), fetchState(challenge.id)]);
  for (const p of party.players) p.console.speaker.clear(); // some sit this round out
  buildSeats(challenge, index);
  for (const t of party.tables) {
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

startLobby(playMatch);
