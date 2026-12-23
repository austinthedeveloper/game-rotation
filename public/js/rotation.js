// Pure game rules: which challenge comes next, and how raw scores become round points.

/** Picks `count` challenges. Games take turns before repeating; levels don't repeat until all are used. */
export function buildRotation(challenges, count, random = Math.random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const groups = new Map();
  for (const c of challenges) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
  if (!groups.size) return [];
  const left = new Map([...groups].map(([g, list]) => [g, [...list]]));
  const plays = new Map([...groups.keys()].map((g) => [g, 0]));
  const rotation = [];
  while (rotation.length < count) {
    const last = rotation.at(-1)?.group;
    let options = [...groups.keys()].filter((g) => g !== last || groups.size === 1);
    const fewest = Math.min(...options.map((g) => plays.get(g)));
    options = options.filter((g) => plays.get(g) === fewest);
    const group = pick(options);
    if (!left.get(group).length) left.set(group, [...groups.get(group)]);
    const challenge = pick(left.get(group));
    left.set(group, left.get(group).filter((c) => c !== challenge));
    plays.set(group, plays.get(group) + 1);
    rotation.push(challenge);
  }
  return rotation;
}

/**
 * Games score on wildly different scales, so the best score in a round earns 1000 and everyone
 * else earns a proportional share. Playing solo, you're measured against your own best.
 */
export function roundPoints(scores, target = 0) {
  const best = Math.max(target, ...scores);
  return scores.map((s) => (best > 0 ? Math.round((1000 * s) / best) : 0));
}

/** 1-based places; ties share a place. */
export function places(totals) {
  return totals.map((t) => 1 + totals.filter((o) => o > t).length);
}
