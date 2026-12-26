import { expect, test } from './game.ts';
import { LEVELS } from './cartridge.ts';

test('a whole match: briefing, scores, standings, votes, initials, winner and a rematch', async ({ game }) => {
  await game.open();
  await game.start(2);
  for (const round of [1, 2, 3]) {
    await game.says('#card', 'Press A to score');
    await game.begin(round);
    await game.press(0, 'a', 5);
    await game.press(1, 'a', 2);
    await game.says('.hud >> nth=0', '50');
    await game.says('.hud >> nth=1', '20');
    await game.finish(round);
    await game.says('.board li >> nth=0', /P1\s*50\s*\+1,000/);
    await game.says('.board li >> nth=1', /P2\s*20\s*\+400/);
    await game.says('#card .top', /P1\s*50/);
    await game.press(1, 'a'); // still mashing, which mustn't skip the scores
    await game.pass(1);
    await game.says('#card h2', `Round ${round} complete`);
    if (round === 1) await game.press(1, 'down');
    await game.press(0, 'a');
  }
  // everyone who made a leaderboard is asked once
  await game.says('#namer', /P1\s*made a leaderboard!/);
  await game.press(0, 'up');
  await game.press(0, 'start');
  await game.says('#namer', /P2\s*made a leaderboard!/);
  await game.press(1, 'select'); // would rather not
  await game.says('#card .champion', /P1\s*wins/);
  await game.says('#card', 'By 1,800 points.');
  const boards = Object.values(game.records.data.boards);
  expect(boards.length).toBeGreaterThanOrEqual(2); // two levels, or three
  for (const board of boards) expect(board.map((e) => [e.name, e.score])).toStrictEqual([['BAA', 50], ['P2', 20]]);
  expect(Object.values(game.records.data.votes)).toStrictEqual([{ up: 0, down: 1 }]);

  await game.pass(2);
  await game.press(0, 'start');
  await game.begin();
  await game.says('.hud >> nth=0', /\b0$/);
});

test('the picture is always the current game\'s, with nothing around it to tell the consoles apart', async ({ game }) => {
  await game.open();
  await game.start(1); // the three rounds alternate between a SNES and a Genesis game
  const looks: string[] = [];
  for (const round of [1, 2, 3]) {
    await game.begin(round);
    await game.press(0, 'a');
    await game.says('.hud', '10');
    const pixel = await game.page.locator('canvas.screen').evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(5, 5, 1, 1).data]);
    const genesis = (await game.text('#bar-game')).startsWith('Harbor');
    expect(pixel).toStrictEqual(genesis ? [0, 0, 255, 255] : [0, 255, 0, 255]);
    looks.push(await game.page.locator('.seat').evaluate((s) => s.outerHTML));
    await game.finish(round);
    await game.pass(1);
    await game.press(0, 'a');
  }
  expect(new Set(looks).size).toBe(1);
});

test('wide screens put everyone in a row, and the briefing shows the same', async ({ game }) => {
  await game.open();
  await game.start(4);
  await game.says('#card', 'Who plays where');
  /** How many rows and columns these are laid out in. */
  const layout = (selector: string) => game.page.locator(selector).evaluateAll((list) => {
    const boxes = list.map((e) => e.getBoundingClientRect());
    return [new Set(boxes.map((b) => Math.round(b.top))).size, new Set(boxes.map((b) => Math.round(b.left))).size];
  });
  for (const [width, height, shape] of [[1920, 950, [2, 2]], [3440, 1260, [1, 4]]] as const) {
    await game.page.setViewportSize({ width, height });
    expect(await layout('.seat')).toStrictEqual(shape);
    expect(await layout('.seatmap > div')).toStrictEqual(shape);
  }
});

test('dying starts the level again and keeps the points, and winning pays a bonus', async ({ game }) => {
  game.levels = [LEVELS.meadow];
  await game.open();
  await game.start(1);
  await game.begin();
  await game.press(0, 'a', 3);
  await game.press(0, 'x');
  await game.says('.hud', /1 retry[^]*30/);
  await game.says('.flash', 'Try again');
  await game.press(0, 'a');
  await game.says('.hud', '40');
  await game.press(0, 'y');
  await game.says('.flash', 'Cleared! +500');
  await game.says('.hud', '540');
});

test('pausing stops the clock, and quitting goes back to the lobby', async ({ game }) => {
  await game.open();
  await game.start(1);
  await game.begin();
  await game.pass(5);
  await game.hold(0, 'select');
  await game.press(0, 'start');
  await game.hold(0, 'select', false);
  await game.says('#card', 'Player 1 stopped the clock');
  const left = await game.text('#clock');
  await game.pass(10);
  expect(await game.text('#clock')).toBe(left);
  await game.press(0, 'start');
  expect(await game.visible('#card')).toBe(false);
  await game.pass(2);
  expect(Number(await game.text('#clock'))).toBe(Number(left) - 2);
  await game.key('Escape');
  await game.says('#card', 'Paused');
  await game.page.click('text=Quit to lobby');
  await expect.poll(() => game.visible('#lobby')).toBe(true);
  expect(game.records.data.boards).toStrictEqual({});
  await game.says('.slot >> nth=0', 'Controller 1');
});

test('an unplugged controller pauses the round until it is back', async ({ game }) => {
  await game.open();
  await game.start(2);
  await game.begin();
  await game.unplug(1);
  await game.says('#card', 'Player 2 unplugged');
  await game.plugIn(1);
  await game.press(1, 'start');
  await game.press(1, 'a');
  await game.says('.hud >> nth=1', '10');
});

test('the first to the end of a race gives the others fifteen seconds', async ({ game }) => {
  game.levels = [LEVELS.dash];
  await game.open();
  await game.start(2);
  await game.begin();
  await game.hold(1, 'right');
  await game.pass(1);
  await game.says('.hud >> nth=1', /\d+%/);
  await game.pass(3);
  await game.says('.flash.stay', /1st in 3\.\d s/);
  await game.says('.flash >> nth=0', '15 seconds left!');
  expect(Number(await game.text('#clock'))).toBeLessThanOrEqual(15);
  await game.finish(1, 15);
  await game.says('.board li >> nth=0', /P2\s*3\.\d s\s*\+1,000/);
});

test('a shared screen seats two players, and scores each of them', async ({ game }) => {
  game.levels = [LEVELS.duel];
  await game.open();
  await game.start(2);
  await game.says('#card', 'Who plays where');
  await game.begin();
  expect(await game.page.locator('canvas.screen').count()).toBe(1);
  await game.press(0, 'a', 2);
  await game.press(1, 'a', 3);
  await game.says('.hud >> nth=0', /P1\s*Left\s*20/);
  await game.says('.hud >> nth=1', /P2\s*Right\s*30/);
  await game.press(1, 'y');
  await game.says('.hud >> nth=1', '530');
  await game.says('.flash >> nth=1', 'Knockout! +500');
});

test('testing one level fills the other seats with computers, and plays just that round', async ({ game }) => {
  game.levels = [LEVELS.meadow, LEVELS.duel];
  await game.open('/?level=duel');
  await game.page.selectOption('#seconds', '20');
  await game.page.click('#test-play');
  await game.says('#card', 'Round 1 of 1');
  await game.says('#bar-game', 'Duel: Level 1');
  await game.key('Enter');
  await game.pass(2.5);
  await game.key('x');
  await game.says('.hud >> nth=0', '10');
  await game.pass(20);
  await game.says('#card', 'Back to lobby');
  await game.pass(12); // nobody presses anything
  await expect.poll(() => game.visible('#lobby')).toBe(true);
  expect(game.records.data.boards).toStrictEqual({}); // beating the computer on a shared screen doesn't count
});

test('?quick has short rounds and keeps nothing', async ({ game }) => {
  await game.open('/?quick');
  await game.start(1);
  await game.begin();
  await game.press(0, 'a', 3);
  await game.finish(1, 5);
  await game.pass(1);
  expect(game.sent).toStrictEqual([]);
});

test('playing alone is measured against your own best', async ({ game }) => {
  game.levels = [LEVELS.meadow];
  game.records.add('meadow', 20, [{ name: 'AUS', score: 100 }]);
  await game.open();
  await game.start(1);
  await game.says('#card', 'To beat: 100 by AUS');
  await game.begin();
  await game.press(0, 'a', 5);
  await game.finish();
  await game.says('.board li', '+500');
  await game.says('#card', '50 short of the best so far, 100.');
});

test('a game that will not load says why and goes back to the lobby', async ({ game }) => {
  game.levels = [LEVELS.meadow];
  await game.open();
  await game.page.route('**/state/**', (route) => route.fulfill({ status: 404, json: { error: 'Start state is not ready' } }));
  await game.start(1);
  await game.says('#card', 'That game jammed');
  await game.says('#card', 'Start state is not ready');
  await game.press(0, 'a');
  await expect.poll(() => game.visible('#lobby')).toBe(true);
  expect(game.problems.length).toBeGreaterThan(0);
  game.problems.length = 0;
});

test('after a game jams, the others still play', async ({ game }) => {
  game.levels = [LEVELS.meadow, LEVELS.dash];
  game.bad.add('dash');
  await game.open();
  await game.plugIn(0);
  await game.press(0, 'a');
  const tryOut = async (level: string) => {
    await game.page.evaluate(() => { document.querySelector<HTMLDetailsElement>('#test')!.open = true; });
    await game.page.selectOption('#test-level', level);
    await game.page.click('#test-play');
  };
  for (const jams of [false, true, false]) {
    await tryOut(jams ? 'dash' : 'meadow');
    if (jams) {
      await game.says('#card', 'That game jammed');
      await game.press(0, 'a');
    } else {
      await game.begin();
      await game.press(0, 'a', 2);
      await game.says('.hud', '20');
      await game.key('Escape');
      await game.page.getByText('Quit to lobby').click();
    }
    await expect.poll(() => game.visible('#lobby')).toBe(true);
  }
  expect(game.problems.length).toBeGreaterThan(0); // from the jam
  game.problems.length = 0;
});
