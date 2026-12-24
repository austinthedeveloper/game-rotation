import type { WebSocketRoute } from 'playwright-core';
import { BIT } from '../../shared/buttons.ts';
import type { FromPhone, ToPhone } from '../../shared/api.ts';
import { expect, test, type Game } from './game.ts';

/** Stands in for the phone server. */
async function answer(game: Game, greet: (code: string | null) => ToPhone) {
  const line: { sockets: WebSocketRoute[]; masks: number[]; say(message: ToPhone): void } = {
    sockets: [], masks: [], say(message) { this.sockets.at(-1)?.send(JSON.stringify(message)); },
  };
  await game.page.routeWebSocket(/\/play\?/, (socket) => {
    line.sockets.push(socket);
    socket.onMessage((text) => { const { mask } = JSON.parse(String(text)) as FromPhone; if (mask !== undefined) line.masks.push(mask); });
    line.say(greet(new URL(socket.url()).searchParams.get('code')));
  });
  await game.page.setViewportSize({ width: 800, height: 380 });
  return line;
}

test('the code in the address joins, and the page takes on the player\'s number and color', async ({ game }) => {
  const line = await answer(game, () => ({ player: -1 }));
  await game.open('/phone.html#wxyz');
  await game.says('#hint', 'Press any button to join');
  expect(new URL(line.sockets[0].url()).searchParams.get('code')).toBe('WXYZ');
  line.say({ player: 1 });
  await game.says('#player', 'P2');
  expect(await game.page.evaluate(() => [document.body.className, document.body.style.getPropertyValue('--c')])).toStrictEqual(['joined', '#4f7bff']);
});

test('presses are sent as they change, and between two directions counts as both', async ({ game }) => {
  const line = await answer(game, () => ({ player: 0 }));
  await game.open('/phone.html#WXYZ');
  await game.says('#player', 'P1');
  const { mouse } = game.page;
  const arrows = (await game.page.locator('#arrows').boundingBox())!;
  const touch = async (x: number, y: number) => { await mouse.move(arrows.x + arrows.width * x, arrows.y + arrows.height * y); };
  await touch(0.9, 0.5);
  await mouse.down();
  await expect.poll(() => line.masks.at(-1)).toBe(BIT.right);
  await touch(0.8, 0.2);
  await expect.poll(() => line.masks.at(-1)).toBe(BIT.right | BIT.up);
  await mouse.up();
  await expect.poll(() => line.masks.at(-1)).toBe(0);
  await game.page.hover('[data-keys="start"]');
  await mouse.down();
  await expect.poll(() => line.masks.at(-1)).toBe(BIT.start);
  expect(await game.page.locator('[data-keys="start"].held').count()).toBe(1);
  await mouse.up();
});

test('a wrong code asks for another', async ({ game }) => {
  await answer(game, (code) => (code === 'WXYZ' ? { player: 2 } : { sorry: 'code' }));
  await game.open('/phone.html');
  await game.says('#ask-title', 'Join the game');
  await game.page.fill('#code', 'nope');
  await game.page.click('#ask button');
  await game.says('#ask-title', 'That code didn\'t work');
  await game.page.fill('#code', 'wxyz');
  await game.page.click('#ask button');
  await game.says('#player', 'P3');
});

test('a dropped connection comes back by itself', async ({ game }) => {
  const line = await answer(game, () => ({ player: 0 }));
  await game.open('/phone.html#WXYZ');
  await game.says('#player', 'P1');
  await line.sockets[0].close();
  await game.says('#hint', 'Reconnecting');
  await game.pass(1);
  await game.says('#player', 'P1');
  expect(line.sockets.length).toBe(2);
});
