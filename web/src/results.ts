// After a round and after a match: standings, leaderboards, votes and stickers.
import type { LevelInfo } from '../../shared/types.ts';
import { matchStickers, roundStickers, type Award } from './awards.ts';
import { board, boardRows, choose, plate, reorder, roundStrip, showCard, stickerRow, timeBar, waitForContinue, type Row } from './cards.ts';
import { scoreText } from '../../shared/challenge.ts';
import { $, el, wait } from './dom.ts';
import { BIT } from '../../shared/buttons.ts';
import { ask, nameOf } from './namer.ts';
import { book, isBot, party, QUICK, RACE, records, type Player } from './party.ts';
import { places, roundPoints, roundsWon } from './rotation.ts';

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
async function saveScores(challenge: LevelInfo) {
  const seconds = challenge.finish ? RACE : Number($('seconds', 'select').value);
  const people = party.players.filter((p) => !isBot(p));
  const scored = challenge.seats && party.players.length > 1 && people.length < party.players.length ? [] : people.filter((p) => p.keeper.points > 0);
  const mine = new Map<string, number>();
  let before = 0;
  if (QUICK) return { before, mine, scored, board: [] };
  try {
    // before there were leaderboards, each browser kept one best score
    const key = `best:${challenge.id}:${seconds}`;
    const kept = Number(localStorage.getItem(key)) || 0;
    if (kept) { await records.add(challenge.id, seconds, [{ name: 'P1', score: kept }]); localStorage.removeItem(key); }
    before = records.board(challenge.id, seconds).at(0)?.score ?? 0;
    if (scored.length) {
      const added = await records.add(challenge.id, seconds, scored.map((p) => ({ name: nameOf(p), score: p.keeper.points })));
      added.forEach((id, i) => { if (id) { mine.set(id, party.players.indexOf(scored[i])); scored[i].entries.push(id); } });
    }
  } catch (e) { console.warn('Scores not saved:', e); }
  return { before, mine, scored, board: records.board(challenge.id, seconds) };
}

/** Asks anyone who made a leaderboard for their initials, unless they've given them. */
export async function nameNewcomers() {
  for (const p of party.players) {
    if (p.name || !p.entries.length) continue;
    const name = await ask(p, 'made a leaderboard!');
    if (name) await records.rename(p.entries, name).catch((e) => console.warn('Name not saved:', e));
  }
}

/** Thumbs for the round's game. Each person has one vote, by d-pad, and a mouse votes for the first of them. */
type Way = 'up' | 'down';
function ballot() {
  const votes = new Map<Player, Way>();
  const sides = ([['up', '👍', 'Up'], ['down', '👎', 'Down']] as const).map(([way, icon, label]) => {
    const who = el('span');
    const button = el('button', { ariaLabel: `Vote ${way}` }, `${icon} ${label} `, who);
    button.onclick = () => cast(party.players.find((p) => !isBot(p)), way);
    return { way, who, button };
  });
  const cast = (p: Player | undefined, way: Way) => {
    if (!p || isBot(p)) return;
    votes.set(p, way);
    for (const s of sides) s.who.replaceChildren(...[...votes].filter(([, w]) => w === s.way).map(([v]) => plate(party.players.indexOf(v))));
  };
  return {
    node: el('div', { className: 'ballot' }, el('span', { textContent: 'Keep this game? Vote with up or down' }), ...sides.map((s) => s.button)),
    press: (p: Player, mask: number) => { if (mask & BIT.up) cast(p, 'up'); else if (mask & BIT.down) cast(p, 'down'); },
    count: (way: Way) => [...votes.values()].filter((w) => w === way).length,
  };
}

/**
 * @param after what the button to move on says
 * @param stickers whether this round can earn any
 */
export async function showResults(challenge: LevelInfo, after: string, index: number, count: number, stickers: boolean) {
  const scores = party.players.map((p) => p.keeper.points);
  const top = Math.max(...scores);
  const solo = party.players.length === 1;
  const { before: oldBest, mine, scored, board: tops } = await saveScores(challenge);
  const newBest = Math.max(0, ...scored.map((p) => p.keeper.points));
  const people = party.players.filter((p) => !isBot(p));
  const points = roundPoints(scores, solo ? oldBest : 0);
  party.players.forEach((p, i) => { p.total += points[i]; });
  const given = stickers ? give(roundStickers({
    hard: challenge.difficulty === 3, race: Boolean(challenge.finish), oldBest: people.length === party.players.length ? oldBest : 0,
    players: party.players.map((p, i) => ({ score: scores[i], deaths: p.keeper.deaths, time: p.keeper.time, ledLate: p.ledLate })),
  })) : [];
  for (const p of party.players) p.deaths += p.keeper.deaths;
  const place = places(scores);
  party.history[index] = top > 0 ? party.players.map((_, i) => i).filter((i) => scores[i] === top && (!solo || top > oldBest)) : [];
  $('bar-strip').replaceChildren(roundStrip(count, index));

  const rows = party.players.map((p, i): Row => ({
    player: i, place: place[i], cells: [p.hud.scoreText(scores[i]), `+${points[i].toLocaleString()}`, p.total.toLocaleString()],
  })).sort((a, b) => a.place - b.place);
  const standings = board(['Score', 'Earned', 'Total'], rows);
  const go = el('button', { className: 'primary', textContent: after });
  const number = (n: number) => scoreText(challenge, n);
  const best = !newBest && !(solo && oldBest) ? ''
    : !oldBest ? `First record on this level. Next time, that is the ${challenge.finish ? 'one' : 'score'} to beat.`
    : challenge.finish ? (newBest > oldBest ? `New record! The old best was ${number(oldBest)}.` : `The best so far is ${number(oldBest)}.`)
    : newBest > oldBest ? `New record, ${number(newBest - oldBest)} better than the old best of ${number(oldBest)}.`
    : newBest === oldBest ? `Level with the best so far: ${number(oldBest)}.`
    : `${number(oldBest - newBest)} short of the best so far, ${number(oldBest)}.`;
  const rule = index || solo ? '' : challenge.finish ? 'First to the end earns 1,000, and the rest by how close they were.' : 'The best score earns 1,000. Half of it earns 500.';
  const title = el('h2', { textContent: `Round ${index + 1} complete` });
  const STAY = QUICK ? 1500 : 9000;
  const vote = ballot();
  const shown = tops.slice(0, 5);
  const columns = el('div', { className: 'columns' }, standings,
    ...(shown.length ? [el('section', { className: 'tops' }, el('h3', { textContent: 'Leaderboard' }), el('ol', { className: 'top' }, ...boardRows(challenge, shown, mine)))] : []));
  showCard(title, columns, ...(given.length ? [stickerRow(given)] : []), el('p', { textContent: [best, rule].filter(Boolean).join(' ') }), ...(people.length ? [vote.node] : []), timeBar(900 + STAY), go);
  const later = solo || !index ? undefined : setTimeout(() => {
    const totals = party.players.map((p) => p.total);
    const overall = places(totals);
    title.textContent = 'Standings';
    const order = rows.map((_, i) => i).sort((a, b) => overall[rows[a].player] - overall[rows[b].player]);
    reorder(standings.querySelector('ol')!, order, (i) => overall[rows[i].player]);
  }, 2000);
  await wait(900); // so mashing doesn't skip the scores
  await waitForContinue(go, STAY, { tick: (left) => { go.textContent = `${after} (${left})`; }, press: vote.press });
  const [up, down] = [vote.count('up'), vote.count('down')];
  if ((up || down) && !QUICK) records.vote(challenge.id, up, down).catch((e) => console.warn('Vote not saved:', e));
  clearTimeout(later);
}

/** Returns true for a rematch. */
export async function showFinal() {
  const given = give(matchStickers({
    history: party.history,
    players: party.players.map((p) => ({ bot: isBot(p), total: p.total, halfway: p.halfway, deaths: p.deaths, presses: p.presses, earned: p.stickers.length })),
  }));
  const totals = party.players.map((p) => p.total);
  const place = places(totals);
  const won = roundsWon(party.history, party.players.length);
  const rows = party.players.map((p, i): Row => ({ player: i, place: place[i], cells: [won[i], p.total.toLocaleString()] }))
    .sort((a, b) => a.place - b.place);
  const winners = rows.filter((r) => r.place === 1);
  const solo = party.players.length === 1;
  const runnerUp = rows.find((r) => r.place > 1);
  const margin = runnerUp ? totals[winners[0].player] - totals[runnerUp.player] : 0;
  const heading = el('h2', { className: 'champion' });
  if (solo) heading.textContent = `${totals[0].toLocaleString()} points`;
  else heading.append(...winners.map((r) => plate(r.player)), winners.length > 1 ? 'tie' : 'wins');
  const bests = solo && !isBot(party.players[0]);
  const detail = solo ? (bests ? `Out of a possible ${(1000 * party.history.length).toLocaleString()}, measured against your own bests.` : '')
    : winners.length > 1 ? 'Nothing between them.' : `By ${margin.toLocaleString()} ${margin === 1 ? 'point' : 'points'}.`;
  const again = el('button', { className: 'primary', textContent: 'Rematch' });
  const back = el('button', { textContent: 'Back to lobby' });
  const actions = el('div', { className: 'actions' }, again, back);
  showCard(roundStrip(party.history.length), heading, el('p', { textContent: detail }), board([bests ? 'Records' : 'Rounds won', 'Total'], rows),
    ...(given.length ? [stickerRow(given)] : []), actions);
  $('card').classList.add('finale');
  await wait(1800); // the reveal, and so mashing doesn't skip it
  return await choose(again, back) === again;
}
