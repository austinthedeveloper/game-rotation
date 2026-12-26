// Who sits where: usually a screen each, sometimes one between them.
import { computerPlayer } from '../../../shared/bot.ts';
import { scoreText } from '../../../shared/challenge.ts';
import type { LevelInfo } from '../../../shared/api.ts';
import { Console } from '../devices/console.ts';
import { COLORS, numberOf, party, type Player, type Table } from '../party/party.ts';
import { settings } from '../party/settings.ts';
import { seatPlayers } from '../rules/rotation.ts';
import { seatTeams } from '../rules/teams.ts';
import { Recording } from '../rules/recording.ts';
import type { Round } from '../rules/rounds.ts';
import { $, el } from '../ui/dom.ts';
import { plate } from './cards.ts';
import { Hud } from './hud.ts';

/** A player's own screen and speaker. They keep it for as long as they stay. */
export const consoleOf = (p: Player) => (p.console ??= new Console());

/** Seats everyone for a round, and puts their screens on the page. */
export function buildSeats({ level: challenge, special, twist }: Round<LevelInfo>, round: number) {
  const bot = () => computerPlayer(challenge.bot);
  if (special === 'potato') {
    // everyone holds the same controller, in turns, and someone else starts each time
    const { players } = party;
    const order = players.map((_, i) => players[(round + i) % players.length]);
    party.tables = [{ console: consoleOf(players[0]), seats: order.map((player) => ({ pad: 1, player, bot: bot() })) }];
  } else {
    const together = challenge.group.endsWith(': Team');
    const groups = party.teams && challenge.seats && challenge.pairs ? seatTeams(together, party.players, round) : seatPlayers(challenge, party.players, round);
    party.tables = groups.map((group) => ({
      console: consoleOf(group[0]),
      seats: (challenge.seats ?? [{ pad: 1 }]).map((seat, i) => ({ ...seat, player: group[i] ?? null, bot: bot() })),
      ...(!challenge.seats && !special && { recording: new Recording() }),
    }));
  }
  $('screens').dataset.count = String(party.tables.length);
  $('screens').style.setProperty('--rows', String(Math.ceil(party.tables[0].seats.length / 2)));
  $('screens').replaceChildren(...party.tables.map((table) => screen(table, challenge)));
  $('screens').dataset.twist = twist?.id ?? '';
  $('screens').classList.remove('dark');
  setVolumes(challenge.volume ?? 1);
}

function screen(table: Table, challenge: LevelInfo) {
  const messages = el('div', { className: 'flashes' });
  const huds = table.seats.map(({ player, name }) => {
    const hud = new Hud(name, (points) => scoreText(challenge, points));
    const number = numberOf(player);
    hud.assign(plate(number), COLORS[number]);
    if (player) {
      messages.append(hud.message);
      player.hud = hud;
    }
    return hud.node;
  });
  const tv = el('div', { className: 'tv' }, table.console.canvas, el('div', { className: 'huds' }, ...huds), messages);
  const here = table.seats.flatMap((s) => (s.player ? [numberOf(s.player)] : []));
  const seat = el('section', { className: 'seat', ariaLabel: here.map((n) => `Player ${n + 1}`).join(', ') }, tv);
  table.node = seat;
  if (table.seats.length === 1) seat.style.setProperty('--c', COLORS[here[0]]);
  return seat;
}

function setVolumes(volume: number) {
  for (const t of party.tables) {
    const first = t.seats.some((s) => s.player === party.players[0]);
    const share = settings.sound === 'mix' ? 1 / Math.sqrt(party.tables.length) : settings.sound === 'p1' && first ? 1 : 0;
    t.console.speaker.setVolume(volume * share);
  }
}
