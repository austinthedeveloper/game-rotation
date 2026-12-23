// How punishing each built-in challenge is for someone new to it: 1 easy, 2 medium, 3 hard.
// These are judgement calls. Move an id to another list to re-rate it.
const EASY = `
  smb1-1-1 smb1-2-1 smb3-1-1 smw-plains smw-cave smw-hills
  finalfight-car finalfight-glass nbajam-suns nbajam-bulls nbajam-hornets
  court-4-suns court-4-nuggets court-3-suns court-3-nuggets court-2-suns court-2-nuggets court-team-suns court-team-nuggets`;
const MEDIUM = `
  smb1-2-2 smb1-3-1 smb1-4-1 smb1-5-1 smw-sky smw-bridge smw-forest smw-sea smw-logs smw-rhino smw-volcano
  rtype-launch gradius-launch empire-speeder empire-speeder-3d ninjaboy-brawl
  finalfight-slums finalfight-hideout finalfight-subway zelda-house zelda-sanctuary
  mk3-sindel mk3-kano mk3-liu-kang versus-sindel-kano versus-jax-liu-kang versus-liu-kang-cyrax paperboy-monday paperboy-far-side`;
const HARD = `
  smb1-6-2 smb1-8-1 lost-levels-1-1 rtype-asteroids rtype-mines gradius-desert
  empire-ice-cave empire-wampa-cave empire-rebel-base empire-at-at empire-hoth-base empire-dagobah empire-dagobah-2 empire-ugnaughts
  finalfight-west-side finalfight-bay-area finalfight-uptown`;

export const difficulty = Object.fromEntries(
  [EASY, MEDIUM, HARD].flatMap((ids, i) => ids.trim().split(/\s+/).map((id) => [id, i + 1])),
);
