// One round: seating everyone, the briefing, and running the game against the clock.
import { beep } from './audio.js';
import { computerPlayer } from './bot.js';
import { plate, showCard, steerCard, timeBar, waitForContinue } from './cards.js';
import { playerButtons, scoreText } from './challenge.js';
import { Checkpoints } from './checkpoints.js';
import { runLoop } from './console.js';
import { $, el } from './dom.js';
import { BIT } from './emulator.js';
import { readDevices } from './input.js';
import { COLORS, isBot, LEVELS, party, QUICK, RACE, records } from './party.js';
import { seatPlayers } from './rotation.js';

const LAST_CALL = 15; // and how long the others get once someone finishes

/** Seats everyone for a round: usually a screen each, sometimes one between them. */
export function buildSeats(challenge, round) {
  party.tables = seatPlayers(challenge, party.players, round).map((group) => ({
    console: group[0].console,
    seats: (challenge.seats ?? [{ pad: 1 }]).map((seat, i) => ({ ...seat, player: group[i] ?? null, bot: computerPlayer(challenge.bot) })),
  }));
  $('screens').dataset.count = party.tables.length;
  $('screens').style.setProperty('--rows', Math.ceil(party.tables[0].seats.length / 2));
  $('screens').replaceChildren(...party.tables.map((table) => {
    const flashes = el('div', { className: 'flashes' });
    const huds = table.seats.map(({ player: p, name }) => {
      const nameEl = el('span', {}, plate(party.players.indexOf(p)), el('small', { textContent: name ?? '' }));
      const scoreEl = el('span', { textContent: p ? '0' : '' });
      const hud = el('div', { className: 'hud' }, nameEl, scoreEl);
      if (p) {
        hud.style.setProperty('--c', COLORS[party.players.indexOf(p)]);
        p.flashEl = el('div', { className: 'flash' });
        p.flashEl.style.setProperty('--c', COLORS[party.players.indexOf(p)]);
        flashes.append(p.flashEl);
        Object.assign(p, { hud, nameEl, scoreEl, seatName: name ?? '', shown: null });
      }
      return hud;
    });
    const tv = el('div', { className: 'tv' }, table.console.canvas, el('div', { className: 'huds' }, ...huds), flashes);
    const here = table.seats.filter((s) => s.player);
    const seat = el('section', { className: 'seat', ariaLabel: here.map((s) => `Player ${party.players.indexOf(s.player) + 1}`).join(', ') }, tv);
    if (here.length === 1 && table.seats.length === 1) seat.style.setProperty('--c', COLORS[party.players.indexOf(here[0].player)]);
    return seat;
  }));
  const sound = $('sound').value;
  for (const t of party.tables) {
    const first = t.seats.some((s) => s.player === party.players[0]);
    t.console.speaker.setVolume((challenge.volume ?? 1) * { mix: 1 / Math.sqrt(party.tables.length), p1: first ? 1 : 0, off: 0 }[sound]);
  }
}

function flash(p, text) {
  p.flashEl.textContent = text;
  p.flashEl.classList.remove('on');
  void p.flashEl.offsetWidth; // restart the animation
  p.flashEl.classList.add('on');
}

export const sayTime = (pitch, seconds) => { if ($('sound').value !== 'off') beep(pitch, seconds); };
const BRIEFING = QUICK ? 500 : 5000;

/** What the game is, what pays, which buttons matter and who sits where. */
export async function showBriefing({ id, group, title, goal, difficulty, finish }, index, count) {
  const skip = el('button', { textContent: 'Skip (Start)' });
  const [best] = records.board(id, finish ? RACE : Number($('seconds').value));
  const named = new Set(goal.match(/\b[ABXY]\b/g));
  const detail = el('div', { className: 'brief' });
  if (named.size) detail.append(buttonMap(named));
  if (party.players.length > 1) detail.append(seatMap());
  showCard(el('p', { textContent: `Round ${index + 1} of ${count}` }), el('h2', { textContent: group }),
    el('h3', {}, title, el('span', { className: 'level', textContent: LEVELS[difficulty ?? 2] })),
    el('p', { className: 'goal', textContent: goal }), ...(best ? [el('p', { textContent: `To beat: ${scoreText({ finish }, best.score)} by ${best.name}` })] : []), detail, timeBar(BRIEFING), skip);
  await waitForContinue(skip, BRIEFING, { buttons: BIT.start }); // not A or B: people mash those
}

/** Where the named buttons are, since the letters printed on controllers differ. Keys too, if someone's on the keyboard. */
function buttonMap(named) {
  const keys = party.players.some((p) => p.device === 'keyboard') ? { B: 'Z', A: 'X', Y: 'A', X: 'S' } : {};
  const map = el('div', { className: 'pad', role: 'img', ariaLabel: `Buttons used: ${[...named].join(', ')}` },
    ...['X', 'Y', 'A', 'B'].map((b) => el('span', { className: `pad-${b}${named.has(b) ? ' used' : ''}`, textContent: b })));
  const hint = [...named].filter((b) => keys[b]).map((b) => `${b} is ${keys[b]}`).join(', ');
  return el('figure', {}, map, el('figcaption', { textContent: hint ? `On the keyboard: ${hint}` : 'By position on your controller' }));
}

/** The screens as they're laid out behind the card, with who is at each. */
function seatMap() {
  const map = el('div', { className: 'seatmap' }, ...party.tables.map((t) => el('div', {}, ...t.seats.map(({ player, name }) =>
    el('span', {}, plate(party.players.indexOf(player)), name ?? '')))));
  map.dataset.count = party.tables.length;
  return el('figure', {}, map, el('figcaption', { textContent: 'Who plays where' }));
}

export function drawHud(p) {
  const { points, deaths } = p.keeper;
  if (p.shown === `${points}/${deaths}`) return;
  p.shown = `${points}/${deaths}`;
  p.scoreEl.textContent = p.scoreText(points);
  p.nameEl.lastChild.textContent = [p.seatName, deaths && `${deaths} ${deaths === 1 ? 'retry' : 'retries'}`].filter(Boolean).join(', ');
}

/** Marks whoever has the most points right now. */
function drawLead() {
  const top = Math.max(...party.players.map((p) => p.keeper.points));
  for (const p of party.players) p.hud.classList.toggle('lead', party.players.length > 1 && top > 0 && p.keeper.points === top);
}

export function runRound(challenge, state, seconds) {
  const pressed = playerButtons(challenge);
  const { fps } = party.tables[0].console.emu;
  let total = Math.round(seconds * fps);
  let frames = 0;
  let finishers = 0;
  if (challenge.finish) for (const t of party.tables) t.checkpoints = new Checkpoints(state);
  let paused = false;
  let stopSteering = () => {};
  const unpause = () => {
    stopSteering();
    const devices = readDevices();
    for (const p of party.players) p.ignored = devices.get(p.device) ?? 0; // what's held is for the menu, not the game
    paused = false;
    $('card').hidden = true;
  };
  for (const p of party.players) Object.assign(p, { ignored: 0, choosing: false, tapping: 0, ledLate: null, pressing: 0 });
  /** Someone got to the end of a race: freeze their screen, and hurry the others along. */
  const crossLine = (t, p) => {
    t.done = true;
    t.console.speaker.clear();
    finishers++;
    p.flashEl.textContent = `${['1st', '2nd', '3rd', '4th'][finishers - 1]} in ${p.keeper.time.toFixed(1)} s`;
    p.flashEl.classList.add('stay');
    if (finishers > 1) return;
    total = Math.min(total, frames + Math.round(LAST_CALL * fps));
    for (const o of party.players) if (!o.keeper.time) flash(o, `${LAST_CALL} seconds left!`);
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
        const missing = party.players.findIndex((p) => !isBot(p) && !devices.has(p.device));
        if (missing >= 0) {
          const phone = party.players[missing].device.startsWith('phone');
          return pause(`Player ${missing + 1} ${phone ? 'lost connection' : 'unplugged'}`,
            phone ? 'Wake the phone and go back to its controller page, then resume.' : 'Reconnect the controller, press a button on it, then resume.');
        }
        for (const p of party.players) {
          if (isBot(p)) continue;
          p.held = heldBy(p, devices);
          if (!p.choosing || !(p.held & BIT.start)) continue;
          p.choosing = false;
          return pause('Paused', `Player ${party.players.indexOf(p) + 1} stopped the clock.`);
        }
        if (frames === total - Math.round(5 * fps) && !challenge.finish) {
          const top = Math.max(...party.players.map((p) => p.keeper.points));
          for (const p of party.players) p.ledLate = p.keeper.points === top;
        }
        for (const t of party.tables) {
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
        const racing = party.players.filter((p) => !p.keeper.time);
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
      for (const t of party.tables) t.console.draw();
      for (const p of party.players) drawHud(p);
      drawLead();
    }, fps);
  });
}
