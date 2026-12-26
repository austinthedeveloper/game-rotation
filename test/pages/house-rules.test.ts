import { LEVELS } from './cartridge.ts';
import { expect, test, type Game } from './game.ts';

/** Plays one level in a certain way from the lobby. */
async function tryOut(game: Game, level: string, way: string) {
  await game.page.selectOption('#seconds', '20');
  await game.page.evaluate(() => { document.querySelector<HTMLDetailsElement>('#test')!.open = true; });
  await game.page.selectOption('#test-level', level);
  await game.page.selectOption('#test-way', way);
  await game.page.click('#test-play');
}
async function joinAll(game: Game, players: number) {
  for (let i = 0; i < players; i++) { await game.plugIn(i); await game.press(i, 'a'); }
}
const styleOf = (game: Game, property: string) => game.page.locator('canvas.screen').first().evaluate((c, p) => getComputedStyle(c).getPropertyValue(p), property);

test('each house rule can be switched off, all of them at once, and it stays that way', async ({ game }) => {
  await game.open('/', null);
  const on = () => game.page.locator('#rules [aria-pressed="true"]').count();
  expect(await on()).toBe(6); // all but teams
  await game.page.click('#rule-twists');
  await game.says('#rule-twists', 'Off');
  expect(await on()).toBe(5);
  await game.page.reload();
  await game.says('#rule-twists', 'Off');
  await game.page.click('#rules-off');
  expect(await on()).toBe(0);
  await game.page.reload();
  await game.says('#rule-finale', 'Off');
  expect(await on()).toBe(0);
});

test('mirrored, right still goes right on the screen', async ({ game }) => {
  game.levels = [LEVELS.dash];
  await game.open();
  await joinAll(game, 1);
  await tryOut(game, 'dash', 'mirror');
  await game.says('#card', 'Mirrored');
  await game.begin();
  expect(await styleOf(game, 'transform')).toBe('matrix(-1, 0, 0, 1, 0, 0)');
  await game.hold(0, 'right');
  await game.pass(1);
  await game.says('.hud', '0%');
  await game.hold(0, 'right', false);
  await game.hold(0, 'left'); // the level goes right, which is left now
  await game.pass(1);
  await game.says('.hud', /[1-9]\d*%/);
});

test('blackouts come and go, and the next round is back to normal', async ({ game }) => {
  await game.open();
  await joinAll(game, 1);
  await tryOut(game, 'meadow', 'blackout');
  await game.begin();
  await game.pass(1);
  expect(await styleOf(game, 'opacity')).toBe('1');
  await game.pass(4.2);
  expect(await styleOf(game, 'opacity')).toBe('0');
  await game.pass(1);
  expect(await styleOf(game, 'opacity')).toBe('1');
  await game.pass(5);
  expect(await styleOf(game, 'opacity')).toBe('0');
  await game.key('Escape');
  await game.page.click('text=Quit to lobby');
  await tryOut(game, 'meadow', '');
  await game.begin();
  expect(await styleOf(game, 'opacity')).toBe('1');
});

test('with one life the score stops, the round ends when all are out, and it stays off the leaderboard', async ({ game }) => {
  await game.open();
  await joinAll(game, 2);
  await tryOut(game, 'meadow', 'life');
  await game.begin();
  await game.press(0, 'a', 2);
  await game.press(0, 'x');
  await game.says('.flash.stay', 'Out');
  await game.press(0, 'a', 3);
  await game.press(1, 'a', 1);
  await game.says('.hud >> nth=0', '20');
  await game.press(1, 'x');
  await game.says('#card h2', 'Round 1 complete');
  await game.says('.board li >> nth=0', /P1\s*20/);
  await game.says('#card', 'stay off the leaderboards');
  expect(game.records.data.boards).toStrictEqual({});
});

test('hot potato passes one game around, and everyone keeps what they score', async ({ game }) => {
  await game.open();
  await joinAll(game, 2);
  await tryOut(game, 'meadow', 'potato');
  await game.says('#card', 'Pass it on every 10 seconds');
  await game.begin();
  expect(await game.page.locator('canvas.screen').count()).toBe(1);
  await game.press(0, 'a', 3);
  await game.press(1, 'a', 5); // not their turn
  await game.says('.hud >> nth=0', '30');
  await game.says('.hud >> nth=1', /\b0$/);
  await game.pass(9.5);
  await game.says('.flash >> nth=1', 'P2, go!');
  await game.press(1, 'a', 2);
  await game.press(1, 'x');
  await game.press(0, 'a', 4);
  await game.says('.hud >> nth=0', /[^\d]30$/);
  await game.says('.hud >> nth=1', /1 retry[^]*20$/);
  await game.finish(1, 10);
  await game.says('.board li >> nth=0', /P1\s*30/);
});

test('whoever is behind picks the next game, and the last round pays double', async ({ game }) => {
  game.levels = [LEVELS.meadow, LEVELS.harbor, LEVELS.dash, { ...LEVELS.meadow, id: 'moor', group: 'Moor', rom: 'moor' }, { ...LEVELS.meadow, id: 'fen', group: 'Fen', rom: 'fen' }];
  await game.open('/', ['picks', 'finale']);
  await game.page.selectOption('#category', 'Platformer'); // not the race
  await game.start(2);
  for (const round of [1, 2]) {
    await game.begin(round);
    await game.press(0, 'a', 2);
    await game.press(1, 'a', 1);
    await game.finish(round);
    if (round === 2) await game.says('#card', 'Next: P2 picks');
    await game.pass(1);
    await game.press(0, 'a');
  }
  await game.says('#card h2', /P2\s*picks/);
  await game.press(0, 'a'); // it isn't up to them
  await game.press(1, 'right');
  const chosen = await game.page.evaluate(() => document.activeElement!.querySelector('strong')!.textContent);
  await game.press(1, 'a');
  await game.says('#card', 'Double finale');
  await game.says('#card h2', chosen);
  await game.begin(3);
  await game.press(1, 'a', 2);
  await game.press(0, 'a', 1);
  await game.finish(3);
  await game.says('.board li >> nth=0', /P2\s*20\s*\+2,000\s*3,000/);
  await game.says('.board li >> nth=1', /P1\s*10\s*\+1,000\s*3,000/);
});

test('teams of two add their scores together and win together', async ({ game }) => {
  await game.open('/', ['teams']);
  await joinAll(game, 4);
  await game.says('.slot >> nth=3', 'team 2');
  await game.start(0);
  for (const round of [1, 2, 3]) {
    await game.begin(round);
    await game.press(0, 'a', 1);
    await game.press(1, 'a', 4);
    await game.press(2, 'a', 3);
    await game.finish(round);
    await game.says('.board li >> nth=0', /1\s*P1\s*Team 1\s*10\s*\+1,000/);
    await game.says('.board li >> nth=2', /2\s*P3\s*Team 2\s*30\s*\+600/);
    await game.pass(1);
    await game.press(0, 'a');
  }
  for (const player of [0, 1, 2]) { await game.says('#namer', `P${player + 1}`); await game.press(player, 'select'); }
  await game.says('#card .champion', /P1\s*P2\s*win$/);
  await game.says('#card', 'By 1,200 points.');
});

test('alone, the record holder\'s run plays along until the switch is off', async ({ game }) => {
  game.levels = [LEVELS.meadow];
  await game.open('/', ['ghosts']);
  await joinAll(game, 1);
  await tryOut(game, 'meadow', '');
  await game.begin();
  expect(await game.page.locator('.ghost').count()).toBe(0); // no record yet
  await game.press(0, 'a', 2);
  await game.press(0, 'x');
  await game.press(0, 'a', 1);
  await game.finish();
  await game.pass(1);
  await game.press(0, 'a');
  await game.says('#namer', 'made a leaderboard');
  await game.press(0, 'select');
  await expect.poll(() => game.visible('#lobby')).toBe(true);

  await tryOut(game, 'meadow', '');
  await game.begin();
  await game.says('.ghost', /P1 (0|10)$/);
  await game.pass(2);
  await game.says('.ghost', 'P1 30');
  await game.says('.hud', /\b0$/);
  await game.key('Escape');
  await game.page.click('text=Quit to lobby');
  await game.page.click('#rule-ghosts');
  await tryOut(game, 'meadow', '');
  await game.begin();
  expect(await game.page.locator('.ghost').count()).toBe(0);
});
