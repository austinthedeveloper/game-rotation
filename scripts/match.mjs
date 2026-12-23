// node scripts/match.mjs <dump prefix> <final score per seed, comma separated>: finds score specs that fit every bot run
import fs from 'node:fs';
import { findValue, readValue } from '../public/js/challenge.js';
const [prefix, list] = process.argv.slice(2);
const want = list.split(',').map(Number);
const rams = want.map((_, i) => fs.readFileSync(`${prefix}-${i + 1}.ram`));
const first = want.findIndex((v) => v > 0);
const hits = findValue(rams[first], want[first]).filter((s) => want.every((v, i) => readValue(rams[i], s) === v));
console.log(prefix.split('/').pop(), hits.map((h) => JSON.stringify(h)).slice(0, 14).join('\n   '));
