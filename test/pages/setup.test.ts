import type { Check } from '../../shared/api.ts';
import { expect, test } from './game.ts';

const check = (id: string, status: Check['status'], more?: Partial<Check>): Check => ({ id, title: id, status, found: `About ${id}`, ...more });
const FINE = [check('emulators', 'ok'), check('games', 'ok'), check('levels', 'ok', { playable: true })];

test('when all is well it says so, and tries the emulators in this browser', async ({ game }) => {
  game.checks = FINE;
  await game.open('/setup.html');
  await game.says('#checks', 'The emulators start here');
  await game.says('#summary', 'You\'re ready to play.');
});

test('a problem shows what to do, and goes away once it is fixed', async ({ game }) => {
  game.checks = [check('emulators', 'ok'), check('games', 'problem', { steps: ['Put games in `games/`'] }), check('levels', 'optional')];
  await game.open('/setup.html');
  await game.says('#summary', '1 thing needs fixing');
  await game.says('.check.problem code', 'games/');
  game.checks = FINE;
  await game.pass(3);
  await game.says('#summary', 'You\'re ready to play.');
  game.online = false;
  await game.pass(3);
  await game.says('#summary', 'Can\'t reach the game server');
  game.problems.length = 0; // the browser logs each request that failed
});

test('controllers light up what is pressed, and holding Start leaves', async ({ game }) => {
  game.checks = FINE;
  await game.open('/setup.html');
  await game.says('#checks', 'The emulators start here');
  await game.plugIn(0);
  await game.says('#testers', /Controller 1\s*Test pad/);
  await game.says('#checks', '1 connected');
  await game.hold(0, 'y');
  await game.hold(0, 'left');
  expect(await game.page.locator('#testers .on').allInnerTexts()).toStrictEqual(['Left', 'Y']);
  await game.plugIn(1, { mapping: '' });
  await game.says('#checks', 'doesn\'t recognize the button layout');
  await game.hold(0, 'start');
  await game.pass(1.2);
  await expect.poll(() => game.page.url()).toMatch(/\/$/);
});
