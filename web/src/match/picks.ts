// Last place picks: whoever is behind chooses the next game out of three.
import type { LevelInfo } from '../../../shared/api.ts';
import { DIFFICULTIES, isBot, numberOf, party, type Player } from '../party/party.ts';
import { QUICK } from '../party/settings.ts';
import { makeRound, suits, type Round } from '../rules/rounds.ts';
import { el } from '../ui/dom.ts';
import { choose, plate, showCard, timeBar } from './cards.ts';

const CHOICES = 3;
const STAY = QUICK ? 1000 : 10000;

/** Who gets to choose: the person furthest behind, unless it's level or a computer is last. */
export function chooser(): Player | undefined {
  const least = Math.min(...party.players.map((p) => p.total));
  if (party.players.every((p) => p.total === least)) return undefined;
  return party.players.find((p) => p.total === least && !isBot(p));
}

/** Lets a player swap the level that was drawn for a round. `played` has the levels before it. `draw` gives other levels to choose from, out of those it's passed. */
export async function pickRound(p: Player, drawn: Round<LevelInfo>, played: LevelInfo[], pool: LevelInfo[], draw: (from: LevelInfo[], count: number) => LevelInfo[]) {
  const others = pool.filter((c) => suits(drawn.special, c) && c.group !== drawn.level.group && c.group !== played.at(-1)?.group);
  const fresh = others.filter((c) => !played.includes(c));
  const from = new Set(fresh.map((c) => c.group)).size < CHOICES - 1 ? others : fresh; // with few games, old ones are better than no choice
  const options = [drawn.level, ...new Map(draw(from, CHOICES - 1).map((c) => [c.group, c])).values()];
  if (options.length < 2) return drawn;
  const buttons = options.map(({ group, title, categories, difficulty }) => el('button', {}, el('strong', { textContent: group }), el('span', { textContent: title }),
    el('small', { textContent: `${categories.filter((c) => c !== 'Multiplayer').join(', ')} · ${DIFFICULTIES[difficulty]}` })));
  const twist = drawn.special === 'potato' ? 'It will be played as hot potato.' : drawn.special ? 'There will be a twist.' : '';
  showCard(el('h2', { className: 'champion' }, plate(numberOf(p)), 'picks'), el('p', { textContent: `You're behind, so the next game is up to you. ${twist}` }), el('div', { className: 'picks' }, ...buttons), timeBar(STAY));
  const at = buttons.indexOf(await choose(buttons, { by: p, ms: STAY }));
  return at ? makeRound(options[at], drawn.special, drawn.worth) : drawn;
}
