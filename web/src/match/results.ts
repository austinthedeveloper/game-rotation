// After a round and after a match: standings, leaderboards, votes and stickers.
import { BIT } from '../../../shared/buttons.ts';
import { scoreText } from '../../../shared/challenge.ts';
import type { LevelInfo } from '../../../shared/api.ts';
import { ask, nameOf } from '../party/namer.ts';
import { book, isBot, numberOf, party, people, records, roundScores, type Player } from '../party/party.ts';
import type { Round } from '../rules/rounds.ts';
import { teamOf } from '../rules/teams.ts';
import { boardLength, QUICK } from '../party/settings.ts';
import { count as plural } from '../../../shared/text.ts';
import { matchStickers, roundStickers, type Award } from '../rules/awards.ts';
import { places, ranks, roundPoints, roundsWon } from '../rules/rotation.ts';
import { $, el, wait } from '../ui/dom.ts';
import { board, boardRows, choose, plate, reorder, roundStrip, showCard, stickerRow, timeBar, waitForContinue, type Row } from './cards.ts';

/** Hands out stickers. Only people's go in the book. */
function give(stickers: Award[]) {
  return stickers.map(({ player, id }) => {
    const fresh = !isBot(party.players[player]) && !QUICK && book.add(id);
    party.players[player].stickers.push(id);
    return { player, id, fresh };
  });
}

/**
 * Puts everyone's score on the level's leaderboard. On a shared screen it only counts against people, or alone, because
 * beating the computer is too easy. Returns the best from before, and which entries are whose.
 */
async function saveScores({ level: challenge, special }: Round<LevelInfo>) {
  const seconds = boardLength(challenge);
  const humans = people();
  const scored = challenge.seats && party.players.length > 1 && humans.length < party.players.length ? [] : humans.filter((p) => p.keeper.points > 0);
  const mine = new Map<string, number>();
  let before = 0;
  if (QUICK) return { before, mine, scored, board: [] };
  if (special) return { before: records.board(challenge.id, seconds).at(0)?.score ?? 0, mine, scored: [], board: [] }; // it was no ordinary round
  try {
    // before there were leaderboards, each browser kept one best score
    const key = `best:${challenge.id}:${seconds}`;
    const kept = Number(localStorage.getItem(key)) || 0;
    if (kept) { await records.add(challenge.id, seconds, [{ name: 'P1', score: kept }]); localStorage.removeItem(key); }
    before = records.board(challenge.id, seconds).at(0)?.score ?? 0;
    if (scored.length) {
      const added = await records.add(challenge.id, seconds, scored.map((p) => ({ name: nameOf(p), score: p.keeper.points })));
      added.forEach((id, i) => { if (id) { mine.set(id, numberOf(scored[i])); scored[i].entries.push(id); } });
      const best = mine.get(records.board(challenge.id, seconds).at(0)?.id ?? '');
      const recording = best === undefined ? undefined : party.tables.find((t) => t.seats[0].player === party.players[best])?.recording;
      if (recording) await records.record(challenge.id, seconds, records.board(challenge.id, seconds)[0].id, recording.run);
    }
  } catch (e) { console.warn('Scores not saved:', e); }
  return { before, mine, scored, board: records.board(challenge.id, seconds) };
}

/** Asks anyone who made a leaderboard for their initials, unless they've given them. */
export async function nameNewcomers() {
  for (const p of party.players) {
    if (p.name || !p.entries.length) continue;
    const name = await ask(p, 'made a leaderboard!');
    if (name) await records.rename(p.entries, name).catch((e: unknown) => console.warn('Name not saved:', e));
  }
}

/** Thumbs for the round's game. Each person has one vote, by d-pad, and a mouse votes for the first of them. */
type Way = 'up' | 'down';
function ballot() {
  const votes = new Map<Player, Way>();
  const sides = ([['up', '👍', 'Up'], ['down', '👎', 'Down']] as const).map(([way, icon, label]) => {
    const who = el('span');
    const button = el('button', { ariaLabel: `Vote ${way}` }, `${icon} ${label} `, who);
    button.onclick = () => cast(people().at(0), way);
    return { way, who, button };
  });
  const cast = (p: Player | undefined, way: Way) => {
    if (!p || isBot(p)) return;
    votes.set(p, way);
    for (const s of sides) s.who.replaceChildren(...[...votes].filter(([, w]) => w === s.way).map(([v]) => plate(numberOf(v))));
  };
  return {
    node: el('div', { className: 'ballot' }, el('span', { textContent: 'Keep this game? Vote with up or down' }), ...sides.map((s) => s.button)),
    press: (p: Player, mask: number) => { if (mask & BIT.up) cast(p, 'up'); else if (mask & BIT.down) cast(p, 'down'); },
    count: (way: Way) => [...votes.values()].filter((w) => w === way).length,
  };
}

/** How the round compares with the best score there was. */
function recordText(challenge: LevelInfo, oldBest: number, newBest: number, solo: boolean) {
  const number = (n: number) => scoreText(challenge, n);
  if (!newBest && !(solo && oldBest)) return '';
  if (!oldBest) return `First record on this level. Next time, that is the ${challenge.finish ? 'one' : 'score'} to beat.`;
  if (challenge.finish) return newBest > oldBest ? `New record! The old best was ${number(oldBest)}.` : `The best so far is ${number(oldBest)}.`;
  if (newBest > oldBest) return `New record, ${number(newBest - oldBest)} better than the old best of ${number(oldBest)}.`;
  return newBest === oldBest ? `Level with the best so far: ${number(oldBest)}.` : `${number(oldBest - newBest)} short of the best so far, ${number(oldBest)}.`;
}

/** Everyone's place, going by totals like these. */
const standing = (totals: number[]) => (party.teams ? ranks : places)(totals);

/** Adds the round to everyone's match. Returns what to show of it, best first. */
function addRound(own: number[], index: number, oldBest: number, worth: number) {
  const scores = roundScores();
  const solo = scores.length === 1;
  const top = Math.max(...scores);
  const points = roundPoints(scores, solo ? oldBest : 0).map((n) => n * worth);
  const place = standing(scores);
  party.players.forEach((p, i) => { p.total += points[i]; p.deaths += p.keeper.deaths; });
  party.history[index] = top > 0 ? [...scores.keys()].filter((i) => scores[i] === top && (!solo || top > oldBest)) : [];
  return party.players.map((p, i): Row => ({
    player: i, place: place[i], cells: [p.hud.scoreText(own[i]), `+${points[i].toLocaleString()}`, p.total.toLocaleString()],
  })).sort((a, b) => a.place - b.place);
}

/** The stickers this round earned. */
const roundAwards = (challenge: LevelInfo, scores: number[], oldBest: number) => give(roundStickers({
  hard: challenge.difficulty === 3, race: Boolean(challenge.finish), oldBest: people().length === party.players.length ? oldBest : 0,
  players: party.players.map((p, i) => ({ score: scores[i], deaths: p.keeper.deaths, time: p.keeper.time, ledLate: p.ledLate })),
}));

/** Turns the round's scores into the match's standings, sliding the rows into their new order. */
function showStandings(title: HTMLElement, standings: HTMLElement, rows: Row[]) {
  const overall = standing(party.players.map((p) => p.total));
  title.textContent = 'Standings';
  const order = [...rows.keys()].sort((a, b) => overall[rows[a].player] - overall[rows[b].player]);
  reorder(standings, order, (i) => overall[rows[i].player]);
}

const STAY = QUICK ? 1500 : 9000; // how long the scores stay up

/** @param after what comes next, for the button */
export async function showResults(round: Round<LevelInfo>, index: number, count: number, afterwards: () => string) {
  const { level: challenge, special, worth } = round;
  const solo = party.players.length === 1;
  const scores = party.players.map((p) => p.keeper.points);
  const { before: oldBest, mine, scored, board: tops } = await saveScores(round);
  const newBest = Math.max(0, ...scored.map((p) => p.keeper.points));
  const given = count > 1 ? roundAwards(challenge, scores, special ? 0 : oldBest) : []; // testing a level earns none
  const rows = addRound(scores, index, oldBest, worth);
  const after = afterwards();
  $('bar-strip').replaceChildren(roundStrip(count, index));

  const title = el('h2', { textContent: `Round ${index + 1} complete` });
  const standings = board(['Score', 'Earned', 'Total'], rows);
  const leaders = tops.slice(0, 5);
  const columns = el('div', { className: 'columns' }, standings.node);
  if (leaders.length) columns.append(el('section', { className: 'tops' }, el('h3', { textContent: 'Leaderboard' }), el('ol', { className: 'top' }, ...boardRows(challenge, leaders, mine))));
  const rule = index || solo ? '' : challenge.finish ? 'First to the end earns 1,000, and the rest by how close they were.' : 'The best score earns 1,000. Half of it earns 500.';
  const kept = special ? 'Special rounds stay off the leaderboards.' : recordText(challenge, oldBest, newBest, solo);
  const text = [kept, party.teams && !index ? 'Partners add their scores together.' : '', rule].filter(Boolean).join(' ');
  const vote = ballot();
  const go = el('button', { className: 'primary', textContent: after });
  showCard(title, columns, ...(given.length ? [stickerRow(given)] : []), el('p', { textContent: text }), ...(people().length ? [vote.node] : []), timeBar(900 + STAY), go);
  const later = solo || !index ? undefined : setTimeout(() => showStandings(title, standings.list, rows), 2000);
  await wait(900); // so mashing doesn't skip the scores
  await waitForContinue(go, STAY, { tick: (left) => { go.textContent = `${after} (${left})`; }, press: vote.press });
  clearTimeout(later);
  const [up, down] = [vote.count('up'), vote.count('down')];
  if ((up || down) && !QUICK) records.vote(challenge.id, up, down).catch((e: unknown) => console.warn('Vote not saved:', e));
}

/** Returns true for a rematch. */
export async function showFinal() {
  const given = give(matchStickers({
    history: party.history,
    players: party.players.map((p) => ({ bot: isBot(p), total: p.total, halfway: p.halfway, deaths: p.deaths, presses: p.presses, earned: p.stickers.length })),
  }));
  const totals = party.players.map((p) => p.total);
  const place = standing(totals);
  const won = roundsWon(party.history, party.players.length);
  const rows = party.players.map((p, i): Row => ({ player: i, place: place[i], cells: [won[i], p.total.toLocaleString()] }))
    .sort((a, b) => a.place - b.place);
  const winners = rows.filter((r) => r.place === 1);
  const tied = winners.length > 1 && !(party.teams && winners.every((r) => teamOf(r.player) === teamOf(winners[0].player)));
  const solo = party.players.length === 1;
  const runnerUp = rows.find((r) => r.place > 1);
  const margin = runnerUp ? totals[winners[0].player] - totals[runnerUp.player] : 0;
  const heading = el('h2', { className: 'champion' });
  if (solo) heading.textContent = `${totals[0].toLocaleString()} points`;
  else heading.append(...winners.map((r) => plate(r.player)), tied ? 'tie' : winners.length > 1 ? 'win' : 'wins');
  const bests = solo && !isBot(party.players[0]);
  const detail = solo ? (bests ? `Out of a possible ${(1000 * party.history.length).toLocaleString()}, measured against your own bests.` : '')
    : tied ? 'Nothing between them.' : `By ${plural(margin, 'point')}.`;
  const again = el('button', { className: 'primary', textContent: 'Rematch' });
  const back = el('button', { textContent: 'Back to lobby' });
  const actions = el('div', { className: 'actions' }, again, back);
  showCard(roundStrip(party.history.length), heading, el('p', { textContent: detail }), board([bests ? 'Records' : 'Rounds won', 'Total'], rows).node,
    ...(given.length ? [stickerRow(given)] : []), actions);
  $('card').classList.add('finale');
  await wait(1800); // the reveal, and so mashing doesn't skip it
  return await choose([again, back]) === again;
}
