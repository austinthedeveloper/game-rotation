// Super Buster Bros. One byte picks the mode (0 is the world tour, 1 is Panic) and another where the tour starts.
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const busters = (id: string, title: string, goal: string, place?: number): Level => ({
  id: `busters-${id}`, rom: 'ea228ed04f101dfaf5d865d2aeb839bd509bd3ca', group: 'Super Buster Bros.', title, goal, block: ['start', 'select'],
  setup: ['300 3*(114 6:start) 100', { input: '14 6:start 100', hold: place === undefined ? { '00c0': 1 } : { '00c0': 0, '00c3': place } }, '120'],
  score: { addr: '0161', size: 3, format: 'bcd', order: 'le', scale: 10 }, lives: byte('00c7'),
  bot: { move: 'left left right right none', press: 'y none' },
});
const tour = (id: string, title: string, place: number) => busters(id, title, 'Pop every bubble without getting touched. Y shoots straight up', place);

export default [
  tour('1', 'World 1', 0),
  tour('5', 'World 5', 4),
  tour('9', 'World 9', 8),
  tour('14', 'World 14', 13),
  tour('20', 'World 20', 19),
  busters('panic', 'Panic Mode', 'Bubbles keep falling. Pop as many as you can. Y shoots straight up'),
] satisfies Level[];
