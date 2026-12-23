// How punishing each built-in challenge is for someone new to it: 1 easy, 2 medium, 3 hard.
// These are judgement calls. Move an id to another list to re-rate it.
/** An event in its versions for one to four players. */
const wacky = (event) => [1, 2, 3, 4].map((n) => `wacky-${n}-${event}`).join(' ');

const EASY = `
  sonic1-green-hill sonic2-emerald-hill sonic3-angel-island sonic3-icecap sonic3d-rusty-ruin sonic3d-spring-stadium animaniacs-tower animaniacs-lot
  sonic2versus-emerald-hill sonic3versus-azure-lake sonic3versus-balloon-park sonic3versus-desert-palace
  classics-pong classics-pong-barriers classics-hockey spinball-toxic-caves
  smb1-1-1 smb1-2-1 smb3-1-1 smw-plains smw-cave smw-hills
  finalfight-car finalfight-glass nbajam-suns nbajam-bulls nbajam-hornets kart-mario-1 kart-mario-1-shared kart-donut-1 kart-donut-1-shared
  court-4-suns court-4-nuggets court-3-suns court-3-nuggets court-2-suns court-2-nuggets court-team-suns court-team-nuggets
  dkc1-jungle dkc1-jungle-team dkc2-pirate dkc2-pirate-team dkc3-limbo dkc3-limbo-team dkc3-riverside dkc3-riverside-team
  battle-1-normal battle-2-normal battle-3-normal battle-4-normal buster-school wereback-parade
  ${wacky('icecream')} ${wacky('ski')} wacky-1-birdman`;
const MEDIUM = `
  sonic1-marble sonic1-spring-yard sonic1-star-light sonic2-chemical-plant sonic2-aquatic-ruin sonic2-casino-night sonic2-oil-ocean
  sonic3-hydrocity sonic3-marble-garden sonic3-carnival-night sonic3-launch-base sonic3d-diamond-dust sonic3d-volcano-valley sonic3d-gene-gadget
  sonic2versus-mystic-cave sonic2versus-casino-night sonic3versus-chrome-gadget sonic3versus-endless-mine
  spinball-lava-powerhouse spinball-machine classics-centipede classics-missiles-steady
  goldenaxe1-forest goldenaxe1-hillside goldenaxe1-stage-3 goldenaxe1-forest-team goldenaxe1-hillside-team goldenaxe1-stage-3-team
  goldenaxe1-stage-5-team goldenaxe1-duel goldenaxe2-village goldenaxe2-cave goldenaxe2-ruins goldenaxe2-village-team goldenaxe2-cave-team
  goldenaxe2-ruins-team goldenaxe2-gate-team goldenaxe2-duel goldenaxe3-wasteland goldenaxe3-wasteland-team
  goldenaxe3-duel-wasteland goldenaxe3-duel-cavern goldenaxe3-duel-sky goldenaxe3-duel-lakeside
  beast-graveyard beast-graveyard-team beast-swamp beast-swamp-team beast-palace-team beast-city-team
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
  sonic1-labyrinth sonic1-scrap-brain sonic2-hill-top sonic2-mystic-cave spinball-showdown classics-missiles-fast
  goldenaxe1-stage-4 goldenaxe1-stage-5 goldenaxe1-death-adder goldenaxe2-lava goldenaxe2-gate goldenaxe2-castle
  beast-cavern beast-cavern-team beast-palace beast-city
  smb1-6-2 smb1-8-1 lost-levels-1-1 rtype-asteroids rtype-mines gradius-desert
  empire-ice-cave empire-wampa-cave empire-rebel-base empire-at-at empire-hoth-base empire-dagobah empire-dagobah-2 empire-ugnaughts
  finalfight-west-side finalfight-bay-area finalfight-uptown
  dkc1-reptile dkc1-snow dkc2-topsail dkc2-lava dkc3-factory ewj1-lights ewj1-tubes ewj1-intestinal ewj1-heck ewj2-meat
  kart-bowser-1 kart-rainbow bomberman-4-1 buster-space`;

export const difficulty = Object.fromEntries(
  [EASY, MEDIUM, HARD].flatMap((ids, i) => ids.trim().split(/\s+/).map((id) => [id, i + 1])),
);
