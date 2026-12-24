// What's chosen in the lobby's menus, for the rest of the game to read.
import { RACE_LENGTH } from '../../../shared/api.ts';
import type { Finish } from '../../../shared/level.ts';
import { $ } from '../ui/dom.ts';

/** ?quick is for trying things out: rounds last five seconds, cards don't stay long, and no scores, votes or stickers are kept. */
export const QUICK = new URLSearchParams(location.search).has('quick');

const chosen = (id: string) => $(id, 'select').value;

export const settings = {
  get rounds() { return Number(chosen('rounds')); },
  get seconds() { return Number(chosen('seconds')); },
  /** The ratings that are wanted, such as "12" for easy and medium. */
  get difficulties() { return chosen('difficulty'); },
  /** Empty for any. */
  get category() { return chosen('category'); },
  get sound() { return chosen('sound') as 'mix' | 'p1' | 'off'; },
};

/** Which of a level's leaderboards a round counts for: races have their own length. */
export const boardLength = ({ finish }: { finish?: Finish }) => (finish ? RACE_LENGTH : settings.seconds);
/** How long a round of a level lasts. */
export const playLength = (level: { finish?: Finish }) => (QUICK ? 5 : boardLength(level));
