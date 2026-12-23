// How punishing each built-in challenge is for someone new to it: 1 easy, 2 medium, 3 hard.
// These are judgement calls. Move an id to another list to re-rate it.
/** An event in its versions for one to four players. */
const wacky = (event) => [1, 2, 3, 4].map((n) => `wacky-${n}-${event}`).join(' ');

const EASY = `
  smb1-1-1 smb1-2-1 smb3-1-1 smw-plains smw-cave smw-hills
  finalfight-car finalfight-glass nbajam-suns nbajam-bulls nbajam-hornets kart-mario-1 kart-mario-1-shared kart-donut-1 kart-donut-1-shared
  court-4-suns court-4-nuggets court-3-suns court-3-nuggets court-2-suns court-2-nuggets court-team-suns court-team-nuggets
  dkc1-jungle dkc1-jungle-team dkc2-pirate dkc2-pirate-team dkc3-limbo dkc3-limbo-team dkc3-riverside dkc3-riverside-team
  battle-1-normal battle-2-normal battle-3-normal battle-4-normal buster-school wereback-parade
  ${wacky('icecream')} ${wacky('ski')} wacky-1-birdman`;
const MEDIUM = `
  smb1-2-2 smb1-3-1 smb1-4-1 smb1-5-1 smw-sky smw-bridge smw-forest smw-sea smw-logs smw-rhino smw-volcano
  rtype-launch gradius-launch empire-speeder empire-speeder-3d ninjaboy-brawl
  finalfight-slums finalfight-hideout finalfight-subway zelda-house zelda-sanctuary
  mk3-sindel mk3-kano mk3-liu-kang versus-sindel-kano versus-jax-liu-kang versus-liu-kang-cyrax paperboy-monday paperboy-far-side
  dkc1-ropey dkc1-ropey-team dkc1-coral dkc1-coral-team dkc1-forest dkc2-mainbrace dkc2-gangplank dkc2-gangplank-team
  dkc2-lockjaw dkc2-lockjaw-team dkc3-mill dkc3-snow dkc3-snow-team dkc3-tree dkc3-reef dkc3-waterfall
  ewj1-junk ewj2-tangerines ewj2-paper ewj2-soil ewj2-villi ewj2-flying
  sf2-ryu sf2-honda sf2-guile sf2versus-ryu-ken sf2versus-blanka-chunli sf2versus-guile-dhalsim
  kart-ghost-1 kart-ghost-1-shared kart-koopa-1 kart-koopa-1-shared kart-choco-1 kart-vanilla-1
  kart-battle-1 kart-battle-2 kart-battle-3 kart-battle-4
  bomberman-1-1 bomberman-1-1-coop bomberman-2-1 bomberman-2-1-coop
  battle-2-bomb battle-3-bomb battle-4-bomb battle-2-belt battle-3-belt battle-4-belt
  wereback-manhattan wereback-subway wereback-balloons wereback-park wereback-zoo wereback-circus
  buster-west buster-saloon buster-mansion ${wacky('obstacle-1')} ${wacky('obstacle-3')}`;
const HARD = `
  smb1-6-2 smb1-8-1 lost-levels-1-1 rtype-asteroids rtype-mines gradius-desert
  empire-ice-cave empire-wampa-cave empire-rebel-base empire-at-at empire-hoth-base empire-dagobah empire-dagobah-2 empire-ugnaughts
  finalfight-west-side finalfight-bay-area finalfight-uptown
  dkc1-reptile dkc1-snow dkc2-topsail dkc2-lava dkc3-factory ewj1-lights ewj1-tubes ewj1-intestinal ewj1-heck ewj2-meat
  kart-bowser-1 kart-rainbow bomberman-4-1 buster-space`;

export const difficulty = Object.fromEntries(
  [EASY, MEDIUM, HARD].flatMap((ids, i) => ids.trim().split(/\s+/).map((id) => [id, i + 1])),
);
