// Mega Man X. No score, so new ground pays. One byte picks the stage.
import { byte } from '../helpers.ts';
import type { Level } from '../../shared/level.ts';

const stage = (id: string, title: string, n: number, wait = 700): Level => ({
  id: `megamanx-${id}`, rom: 'c65216760ba99178100a10d98457cf11496c2097', group: 'Mega Man X', title,
  goal: 'Get as far as you can. B jumps, hold Y to charge a shot, push into a wall to climb it', block: ['start', 'select'],
  setup: ['300 4*(114 6:start) 60', { input: '54 6:start 200', hold: { '1f7a': n } }, String(wait)],
  explore: { x: { addr: '0bad', size: 2, order: 'le' }, y: { addr: '0bb0', size: 2, order: 'le' }, cell: 64, points: 50 }, lives: byte('1f80'),
});

export default [
  stage('highway', 'The Highway', 0),
  stage('octopus', 'Launch Octopus', 1),
  stage('chameleon', 'Sting Chameleon', 2),
  stage('armadillo', 'Armored Armadillo', 3),
  stage('mammoth', 'Flame Mammoth', 4),
  stage('eagle', 'Storm Eagle', 5),
  stage('kuwanger', 'Boomer Kuwanger', 7),
  stage('penguin', 'Chill Penguin', 8),
] satisfies Level[];
