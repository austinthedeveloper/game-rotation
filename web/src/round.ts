// One round: seating everyone, the briefing, and running the game against the clock.
import type { LevelInfo } from '../../shared/types.ts';
import { beep } from './audio.ts';
import { computerPlayer } from '../../shared/bot.ts';
import { plate, showCard, steerCard, timeBar, waitForContinue } from './cards.ts';
import { playerButtons, scoreText } from '../../shared/challenge.ts';
import { Checkpoints } from './checkpoints.ts';
import { Console, runLoop } from './console.ts';
import { $, el, messageOf } from './dom.ts';
import { BIT } from '../../shared/buttons.ts';
import { readDevices } from './input.ts';
import { COLORS, freshRound, isBot, LEVELS, newHud, party, QUICK, RACE, records, type Player, type Table } from './party.ts';
import { seatPlayers } from './rotation.ts';

const LAST_CALL = 15; // and how long the others get once someone finishes

/** A player's own screen and speaker. They keep it for as long as they stay. */
export const consoleOf = (p: Player) => (p.console ??= new Console());

/** Seats everyone for a round: usually a screen each, sometimes one between them. */
export function buildSeats(challenge: LevelInfo, round: number) {
  party.tables = seatPlayers(challenge, party.players, round).map((group) => ({
    console: consoleOf(group[0]),
    seats: (challenge.seats ?? [{ pad: 1 }]).map((seat, i) => ({ ...seat, player: group[i] ?? null, bot: computerPlayer(challenge.bot) })),
  }));
  $('screens').dataset.count = String(party.tables.length);
  $('screens').style.setProperty('--rows', String(Math.ceil(party.tables[0].seats.length / 2)));
  $('screens').replaceChildren(...party.tables.map((table) => {
    const flashes = el('div', { className: 'flashes' });
    const huds = table.seats.map(({ player: p, name }) => {
      const hud = newHud(name, (points) => scoreText(challenge, points));
      const number = indexOf(p);
      hud.node.append(el('span', {}, plate(number), hud.note), hud.score);
      if (p) {
        for (const node of [hud.node, hud.flash]) node.style.setProperty('--c', COLORS[number]);
        flashes.append(hud.flash);
        p.hud = hud;
      } else hud.score.textContent = '';
      return hud.node;
    });
    const tv = el('div', { className: 'tv' }, table.console.canvas, el('div', { className: 'huds' }, ...huds), flashes);
    const here = table.seats.filter((s) => s.player);
    const seat = el('section', { className: 'seat', ariaLabel: here.map((s) => `Player ${indexOf(s.player) + 1}`).join(', ') }, tv);
    if (here.length === 1 && table.seats.length === 1) seat.style.setProperty('--c', COLORS[indexOf(here[0].player)]);
    return seat;
  }));
  const sound = $('sound', 'select').value;
  for (const t of party.tables) {
    const first = t.seats.some((s) => s.player === party.players[0]);
    const share = sound === 'mix' ? 1 / Math.sqrt(party.tables.length) : sound === 'p1' && first ? 1 : 0;
    t.console.speaker.setVolume((challenge.volume ?? 1) * share);
  }
}

/** A player's place in the list, or -1 for a computer filling a seat. */
const indexOf = (p: Player | null) => (p ? party.players.indexOf(p) : -1);

function flash({ hud }: Player, text: string) {
  hud.flash.textContent = text;
  hud.flash.classList.remove('on');
  void hud.flash.offsetWidth; // restart the animation
  hud.flash.classList.add('on');
}

export const sayTime = (pitch: number, seconds?: number) => { if ($('sound', 'select').value !== 'off') beep(pitch, seconds); };
const BRIEFING = QUICK ? 500 : 5000;

/** What the game is, what pays, which buttons matter and who sits where. */
export async function showBriefing({ id, group, title, goal, difficulty, finish }: LevelInfo, index: number, count: number) {
  const skip = el('button', { textContent: 'Skip (Start)' });
  const best = records.board(id, finish ? RACE : Number($('seconds', 'select').value)).at(0);
  const named = new Set<string>(goal.match(/\b[ABXY]\b/g));
  const detail = el('div', { className: 'brief' });
  if (named.size) detail.append(buttonMap(named));
  if (party.players.length > 1) detail.append(seatMap());
  showCard(el('p', { textContent: `Round ${index + 1} of ${count}` }), el('h2', { textContent: group }),
    el('h3', {}, title, el('span', { className: 'level', textContent: LEVELS[difficulty ?? 2] })),
    el('p', { className: 'goal', textContent: goal }), ...(best ? [el('p', { textContent: `To beat: ${scoreText({ finish }, best.score)} by ${best.name}` })] : []), detail, timeBar(BRIEFING), skip);
  await waitForContinue(skip, BRIEFING, { buttons: BIT.start }); // not A or B: people mash those
}

/** Where the named buttons are, since the letters printed on controllers differ. Keys too, if someone's on the keyboard. */
function buttonMap(named: Set<string>) {
  const keys: Partial<Record<string, string>> = party.players.some((p) => p.device === 'keyboard') ? { B: 'Z', A: 'X', Y: 'A', X: 'S' } : {};
  const map = el('div', { className: 'pad', role: 'img', ariaLabel: `Buttons used: ${[...named].join(', ')}` },
    ...['X', 'Y', 'A', 'B'].map((b) => el('span', { className: `pad-${b}${named.has(b) ? ' used' : ''}`, textContent: b })));
  const hint = [...named].filter((b) => keys[b]).map((b) => `${b} is ${keys[b]}`).join(', ');
  return el('figure', {}, map, el('figcaption', { textContent: hint ? `On the keyboard: ${hint}` : 'By position on your controller' }));
}

/** The screens as they're laid out behind the card, with who is at each. */
function seatMap() {
  const map = el('div', { className: 'seatmap' }, ...party.tables.map((t) => el('div', {}, ...t.seats.map(({ player, name }) =>
    el('span', {}, plate(indexOf(player)), name ?? '')))));
  map.dataset.count = String(party.tables.length);
  return el('figure', {}, map, el('figcaption', { textContent: 'Who plays where' }));
}

export function drawHud({ keeper, hud }: Player) {
  const { points, deaths } = keeper;
  if (hud.shown === `${points}/${deaths}`) return;
  hud.shown = `${points}/${deaths}`;
  hud.score.textContent = hud.scoreText(points);
  hud.note.textContent = [hud.seatName, deaths && `${deaths} ${deaths === 1 ? 'retry' : 'retries'}`].filter(Boolean).join(', ');
}

/** Marks whoever has the most points right now. */
function drawLead() {
  const top = Math.max(...party.players.map((p) => p.keeper.points));
  for (const p of party.players) p.hud.node.classList.toggle('lead', party.players.length > 1 && top > 0 && p.keeper.points === top);
}

/** Plays the round. Resolves to false if it was quit. */
export function runRound(challenge: LevelInfo, state: Uint8Array, seconds: number) {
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
  for (const p of party.players) Object.assign(p, freshRound());
  /** Someone got to the end of a race: freeze their screen, and hurry the others along. */
  const crossLine = (t: Table, p: Player) => {
    t.done = true;
    t.console.speaker.clear();
    finishers++;
    p.hud.flash.textContent = `${['1st', '2nd', '3rd', '4th'][finishers - 1]} in ${p.keeper.time?.toFixed(1)} s`;
    p.hud.flash.classList.add('stay');
    if (finishers > 1) return;
    total = Math.min(total, frames + Math.round(LAST_CALL * fps));
    for (const o of party.players) if (!o.keeper.time) flash(o, `${LAST_CALL} seconds left!`);
  };
  /**
   * What a player's buttons mean to the game. Select waits until it's let go, then counts as a tap,
   * because holding it might be the start of a pause.
   */
  const heldBy = (p: Player, devices: Map<string, number>) => {
    const all = devices.get(p.device) ?? 0;
    p.ignored &= all;
    const held = all & ~p.ignored;
    if (held & BIT.select) p.choosing = true;
    else if (p.choosing) { p.choosing = false; p.tapping = 6; }
    return (held & ~BIT.select) | (p.tapping > 0 && p.tapping-- ? BIT.select : 0);
  };
  return new Promise<boolean>((resolve, reject) => {
    const finish = (completed: boolean) => {
      stop();
      stopSteering();
      removeEventListener('keydown', onKey);
      resolve(completed);
    };
    const pause = (heading: string, detail: string) => {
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
    const onKey = (e: KeyboardEvent) => {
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
          const inputs: number[] = [];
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
            if (!p || !event) continue;
            if (event === 'finished') { crossLine(t, p); break; }
            restart = true;
            flash(p, event === 'won' ? `${challenge.winText ?? (challenge.seats ? 'Knockout!' : 'Cleared!')} +${challenge.winBonus ?? 0}` : 'Try again');
          }
          if (restart) {
            t.console.emu.loadState(t.checkpoints?.restart() ?? state);
            for (const { player: p } of t.seats) p?.keeper.sync(t.console.emu.ram);
          } else if (t.checkpoints && !t.done) t.checkpoints.update(t.seats[0].player?.keeper.points ?? 0, () => t.console.emu.saveState());
        }
        // nobody has to watch a computer finish
        const racing = party.players.filter((p) => !p.keeper.time);
        if (++frames >= total || (finishers && racing.every(isBot))) finish(true);
      } catch (e) {
        reject(e instanceof Error ? e : new Error(messageOf(e))); // first, because finish() resolves
        finish(false);
      }
    }, () => {
      const left = Math.ceil((total - frames) / fps);
      if ($('clock').textContent !== String(left)) {
        $('clock').textContent = String(left);
        $('clock').classList.toggle('low', left <= 10);
      }
      for (const t of party.tables) t.console.draw();
      for (const p of party.players) drawHud(p);
      drawLead();
    }, fps);
  });
}
