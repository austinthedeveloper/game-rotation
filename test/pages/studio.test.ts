import type { CustomLevel } from '../../shared/api.ts';
import { readValue } from '../../shared/challenge.ts';
import { LEVELS } from './cartridge.ts';
import { expect, test } from './game.ts';

test('a level can be made by playing and searching for the score, then deleted', async ({ game }) => {
  await game.open('/studio.html');
  await game.says('#mine', 'None yet');
  await game.page.selectOption('#rom', { label: 'Meadow' });
  await game.says('#note', 'Controller or keyboard');
  await game.plugIn(0);
  await game.page.click('#mark');
  await game.says('#mark-out', 'Start marked');
  const search = async (text: string) => { await game.page.fill('#score', text); await game.page.click('#score-form button'); };
  await game.press(0, 'a', 7);
  await search('7');
  await game.says('#score-out', 'Best guess reads 7');
  expect(await game.page.locator('#save').isDisabled()).toBe(true); // one number could be a coincidence
  await game.press(0, 'a', 4);
  await search('11');
  await game.says('#score-out', 'Best guess reads 11');
  await game.page.fill('#title', 'My level');
  await game.page.click('#save');
  await game.says('#note', 'Saved "My level"');
  const saved = game.sent.at(-1)?.body as CustomLevel;
  expect(saved).toMatchObject({ rom: 'meadow', group: 'Meadow', title: 'My level', difficulty: 2 });
  expect(readValue(Uint8Array.from([0, 11, 0, 0, 0, 0, 0, 0]), saved.score!)).toBe(11); // where the game counts
  expect(Buffer.from(saved.state, 'base64')[1]).toBe(0); // from before the points

  await game.says('#mine', 'Meadow: My level');
  game.page.on('dialog', (dialog) => { void dialog.accept(); });
  await game.page.click('#mine button');
  await game.says('#mine', 'None yet');
});

test('a game that won\'t load doesn\'t spoil the one before it', async ({ game }) => {
  game.levels = [LEVELS.meadow, LEVELS.dash];
  game.bad.add('dash');
  await game.open('/studio.html');
  await game.plugIn(0);
  for (const [name, note] of [['Meadow', 'Controller or keyboard'], ['Dash', 'could not load'], ['Meadow', 'Controller or keyboard']]) {
    await game.page.selectOption('#rom', { label: name });
    await game.says('#note', note);
    expect(await game.page.locator('#mark').isDisabled()).toBe(name === 'Dash');
    await game.press(0, 'a', 2);
  }
  await game.page.fill('#score', '2');
  await game.page.click('#score-form button');
  await game.says('#score-out', 'Best guess reads 2');
});
