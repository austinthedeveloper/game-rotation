// The optional rules, each with its own switch in the lobby. Remembered in this browser. See docs/party-rules.md.
const KEY = 'game-rotation:rules';

export const RULES = [
  { id: 'twists', name: 'Twist rounds', how: 'Now and then the picture flips, the lights go out, or you get one life', on: true },
  { id: 'potato', name: 'Hot potato', how: 'Now and then everyone shares one game and takes turns. 2 or more players', on: true },
  { id: 'picks', name: 'Last place picks', how: 'Whoever is behind chooses some of the games. 2 or more players', on: true },
  { id: 'finale', name: 'Double finale', how: 'The last round is worth twice as much. 2 or more players', on: true },
  { id: 'votes', name: 'Vote for favorites', how: 'Games with thumbs up come up more, and with thumbs down less', on: true },
  { id: 'ghosts', name: 'Ghosts', how: 'Alone, the record holder\'s run plays along beside yours', on: true },
  { id: 'teams', name: 'Teams', how: 'Players 1 and 2 against 3 and 4. Exactly 4 players', on: false },
] as const;
export type RuleId = (typeof RULES)[number]['id'];

let chosen: Partial<Record<RuleId, boolean>> = {};
try { chosen = (JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}) as typeof chosen; } catch { /* start as they come */ }

export const ruleOn = (id: RuleId) => chosen[id] ?? RULES.some((r) => r.id === id && r.on);

export function setRules(ids: RuleId[], on: boolean) {
  for (const id of ids) chosen[id] = on;
  try { localStorage.setItem(KEY, JSON.stringify(chosen)); } catch { /* still applies until reload */ }
}
