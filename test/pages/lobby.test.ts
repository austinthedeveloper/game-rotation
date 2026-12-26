import { BIT } from '../../shared/buttons.ts';
import { expect, test } from './game.ts';
import { LEVELS } from './cartridge.ts';

test('people join with a button and leave with Select, or by unplugging', async ({ game }) => {
  await game.open();
  expect(await game.page.locator('#start').isDisabled()).toBe(true);
  await game.says('#lobby-note', 'Controllers show up after you press a button');
  await game.plugIn(0);
  await game.press(0, 'a');
  await game.key('x');
  await game.says('.slot >> nth=0', 'Controller 1');
  await game.says('.slot >> nth=1', 'Keyboard');
  expect(await game.page.locator('#start').isEnabled()).toBe(true);
  await game.press(0, 'select');
  await game.says('.slot >> nth=0', 'Keyboard');
  await game.press(0, 'b');
  expect(await game.page.locator('.slot.joined').count()).toBe(2);
  await game.unplug(0);
  expect(await game.page.locator('.slot.joined').count()).toBe(1);
});

test('computer players fill seats, up to four', async ({ game }) => {
  await game.open('/?bots=2');
  expect(await game.page.locator('.slot.joined').count()).toBe(2);
  for (let i = 0; i < 2; i++) await game.page.click('text=Add computer');
  expect(await game.page.locator('.slot.joined').count()).toBe(4);
  expect(await game.page.locator('text=Add computer').count()).toBe(0);
  await game.page.click('[aria-label="Remove computer player 1"]');
  expect(await game.page.locator('.slot.joined').count()).toBe(3);
});

test('a controller can work the whole page', async ({ game }) => {
  await game.open();
  await game.plugIn(0);
  await game.press(0, 'a');
  await game.press(0, 'down');
  expect(await game.focused()).toBe('start');
  await game.press(0, 'up');
  expect(await game.focused()).toMatch(/^rule-/);
  const menus = ['rounds', 'seconds', 'difficulty', 'category', 'sound'];
  for (let i = 0; i < 6 && !menus.includes(String(await game.focused())); i++) await game.press(0, 'up');
  const menu = await game.focused();
  expect(menus).toContain(menu);
  const chosen = () => game.page.locator(`#${menu}`).inputValue();
  const before = await chosen();
  await game.press(0, 'a');
  expect(await chosen()).not.toBe(before);
  await game.press(0, 'y');
  expect(await chosen()).toBe(before);
});

for (const [width, height, open] of [[1280, 720, true], [1920, 950, true], [1920, 950, false], [3440, 1260, true], [3440, 1260, false]] as const) {
  test(`the d-pad can get to everything on a ${width} by ${height} page with its sections ${open ? 'open' : 'closed'}`, async ({ game }) => {
    await game.page.setViewportSize({ width, height });
    await game.open('/?bots=1');
    await game.plugIn(0);
    await game.press(0, 'a');
    if (open) for (const id of ['choose', 'leaderboards', 'test']) await game.page.click(`#${id} summary`);
    const controls = game.page.locator('#lobby').locator('button:enabled, select, summary, a[href], input[type="checkbox"]').filter({ visible: true });
    const all = await controls.evaluateAll((list) => list.map((c, i) => { c.dataset.n = String(i); return `${c.id || c.textContent.trim() || c.dataset.group}`; }));
    expect(all.length).toBeGreaterThan(open ? 20 : 12);
    const at = () => game.page.evaluate(() => Number((document.activeElement as HTMLElement).dataset.n));
    await game.press(0, 'down'); // to Start
    const reached = new Set([await at()]);
    for (const from of reached) {
      for (const way of ['up', 'down', 'left', 'right'] as const) {
        await controls.nth(from).focus();
        await game.press(0, way);
        reached.add(await at());
      }
    }
    expect(all.filter((_, i) => !reached.has(i))).toStrictEqual([]);
  });
}

test('the menus say what a match will be, and narrow the games', async ({ game }) => {
  game.levels = [LEVELS.meadow, LEVELS.caves, LEVELS.harbor, LEVELS.dash];
  await game.open('/?bots=1');
  await game.page.selectOption('#rounds', '10');
  await game.page.selectOption('#seconds', '90');
  await game.says('#plan', '10 rounds, 15 min of play, drawn from 3 games. Races can run longer');
  await game.page.selectOption('#category', 'Shooter');
  await game.says('#plan', 'drawn from 1 game');
  await game.page.selectOption('#difficulty', '23');
  expect(await game.page.locator('#start').isDisabled()).toBe(true);
  await game.says('#lobby-note', 'Nothing ticked matches');
  await game.page.selectOption('#category', '');
  await game.says('#plan', 'drawn from 1 game'); // Caves
});

test('unticked games stay out, also after a reload', async ({ game }) => {
  await game.open('/?bots=1');
  await game.says('#chosen', '2 of 2 in the rotation');
  await game.page.click('#choose summary');
  await game.page.uncheck('[data-group="Meadow"]');
  await game.says('#chosen', '1 of 2');
  await game.says('#plan', 'drawn from 1 game');
  await game.open('/?bots=1');
  await game.says('#chosen', '1 of 2');
  await game.page.click('#choose summary');
  await game.page.click('[data-show="out"]');
  await game.says('#games', 'Meadow');
  expect(await game.text('#games')).not.toContain('Harbor');
  await game.page.check('[data-group="Meadow"]');
  await game.says('#chosen', '2 of 2');
  await game.page.click('[data-show="all"]');
  for (const name of ['Meadow', 'Harbor']) await game.page.uncheck(`[data-group="${name}"]`);
  await game.says('#lobby-note', 'Every game is switched off');
});

test('voted down games can be left out together', async ({ game }) => {
  for (const id of ['meadow', 'caves']) game.records.vote(id, 0, 2);
  await game.open('/?bots=1');
  await game.page.click('#choose summary');
  await game.page.click('[data-show="down"]');
  await game.says('#games', '👎 4');
  await game.page.click('#drop');
  await game.says('#chosen', '1 of 2');
});

test('a game that needs more people says so', async ({ game }) => {
  game.levels = [LEVELS.duel];
  await game.open('/?bots=1');
  await game.page.click('#choose summary');
  await game.says('#games', 'Needs 2 or more players');
  await game.page.click('text=Add computer');
  await game.says('#games', '1 level');
});

test('levels still being prepared turn up by themselves', async ({ game }) => {
  game.levels = [LEVELS.meadow, { ...LEVELS.harbor, ready: false }];
  await game.open('/?bots=1');
  await game.says('#lobby-note', 'Preparing levels: 1 to go');
  await game.says('#plan', 'drawn from 1 game');
  game.levels = [LEVELS.meadow, LEVELS.harbor];
  await game.pass(1);
  await game.says('#plan', 'drawn from 2 games');
  await game.says('#lobby-note', 'Start begins the match');
});

test('no games, a broken level and a stopped server are all explained', async ({ game }) => {
  game.levels = [];
  await game.open();
  await game.says('#lobby-note', 'No games found yet');
  game.levels = [{ ...LEVELS.meadow, ready: false, error: 'bad dump' }];
  await game.open();
  await game.says('#lobby-note', 'could not be prepared: bad dump');
  game.online = false;
  await game.page.reload();
  await game.says('#lobby-note', 'Lost contact with the game server');
  game.problems.length = 0; // the browser logs each request that failed
});

test('initials go in by d-pad or by typing', async ({ game }) => {
  await game.open();
  await game.plugIn(0);
  await game.press(0, 'a');
  await game.key('x');
  await game.page.click('#seat-0');
  await game.says('#namer', 'What are your initials?');
  await game.press(0, 'up');
  await game.press(0, 'a');
  await game.press(0, 'down');
  await game.press(0, 'start');
  await game.says('#seat-0', 'Name: B9A');
  await game.page.click('#seat-1');
  await game.page.locator('#namer-name').pressSequentially('z!oe');
  await game.page.keyboard.press('Enter');
  await game.says('#seat-1', 'Name: ZOE');
});

test('a phone takes a seat, hears which player it is, and can play', async ({ game }) => {
  await game.open();
  await game.page.click('#seat-phone');
  await game.says('#phones', '192.168.1.5:4647');
  await game.says('#phones', 'WXYZ');
  expect(await game.page.locator('#qr svg, #qr img').count()).toBe(1);
  await game.page.click('#phones-other');
  await game.says('#phone-link', '10.0.0.5:4647');
  await game.fromPhone({ phone: 1, fresh: true });
  await game.says('#phone-note', 'Phone 1 is connected');
  await game.says('.slot >> nth=0', 'Phone 1');
  await expect.poll(() => game.told).toContainEqual({ to: 1, player: 0 });
  game.phonesInfo.connected = 1;
  await game.page.click('#phones-done');
  expect(game.sent.at(-1)).toStrictEqual({ what: 'phones', body: { on: true } }); // still let in
  await game.fromPhone({ gone: 1 });
  await expect.poll(() => game.page.locator('.slot.joined').count()).toBe(0);
});

test('the phone panel stays open for the next person, whatever the first one presses', async ({ game }) => {
  await game.open();
  await game.page.click('#seat-phone');
  await game.says('#phones', 'WXYZ');
  for (const phone of [1, 2]) {
    await game.fromPhone({ phone, fresh: true });
    await game.says('#phone-note', `Phone ${phone} is connected`);
    for (const button of ['a', 'b'] as const) {
      await game.fromPhone({ phone, mask: BIT[button] });
      await game.pass(0.1);
      await game.fromPhone({ phone, mask: 0 });
    }
    expect(await game.visible('#phones')).toBe(true);
  }
  await game.says('.slot >> nth=1', 'Phone 2');
});

test('closing the phone panel with nobody connected shuts phones out again', async ({ game }) => {
  await game.open();
  await game.page.click('#seat-phone');
  await game.says('#phones', 'WXYZ');
  await game.page.click('#phones-done');
  await expect.poll(() => game.sent.at(-1)).toStrictEqual({ what: 'phones', body: { on: false } });
  expect(await game.visible('#phones')).toBe(false);
});

test('leaderboards and the sticker book show what there is', async ({ game }) => {
  game.records.add('meadow', 45, [{ name: 'AUS', score: 700 }, { name: 'ZOE', score: 900 }]);
  await game.open();
  await game.says('#board-count', '1 board');
  await game.page.click('#leaderboards summary');
  await game.says('#board', /1\s*ZOE\s*900\s*2\s*AUS\s*700/);
  await game.says('#found', /^0 of \d+$/);
});

test('a phone that drops out for a moment keeps its name', async ({ game }) => {
  await game.open();
  await game.fromPhone({ phone: 1, fresh: true });
  await game.page.click('#seat-0');
  await game.fromPhone({ phone: 1, mask: BIT.start });
  await game.fromPhone({ phone: 1, mask: 0 });
  await game.says('#slots', 'Name: AAA');
  await game.fromPhone({ gone: 1 });
  await expect.poll(() => game.text('#slots')).not.toContain('AAA');
  await game.fromPhone({ phone: 1, fresh: true });
  await game.says('#slots', 'Name: AAA');
});
