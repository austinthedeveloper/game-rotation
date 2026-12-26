// How punishing each built-in challenge is for someone new to it: 1 easy, 2 medium, 3 hard.
// These are judgement calls. Move an id to another list to re-rate it.
import type { Difficulty } from '../shared/level.ts';

/** An event in its versions for one to four players. */
const wacky = (event: string) => [1, 2, 3, 4].map((n) => `wacky-${n}-${event}`).join(' ');

const EASY = `
  sonic1-green-hill sonic2-emerald-hill sonic3-angel-island sonic3-icecap sonic3d-rusty-ruin sonic3d-spring-stadium
  sonic2versus-emerald-hill sonic3versus-azure-lake sonic3versus-balloon-park sonic3versus-desert-palace
  classics-pong classics-pong-barriers classics-hockey spinball-toxic-caves
  smb1-1-1 smb1-2-1 smb3-1-1 smw-plains smw-cave smw-hills
  finalfight-car finalfight-glass nbajam-suns nbajam-bulls nbajam-hornets kart-mario-1 kart-donut-1
  court-4-suns court-4-nuggets court-3-suns court-3-nuggets court-2-suns court-2-nuggets court-team-suns court-team-nuggets
  dkc1-jungle dkc1-jungle-team dkc2-pirate dkc2-pirate-team dkc3-limbo dkc3-limbo-team dkc3-riverside dkc3-riverside-team
  battle-1-normal battle-2-normal battle-3-normal battle-4-normal buster-school wereback-parade
  ${wacky('icecream')} ${wacky('ski')} wacky-1-birdman
  sor2-street sor2-street-team sor2-duel tmnthh-sewer tmnthh-sewer-team tmnthh-alley tmnthh-alley-team sunset-town sunset-town-team sunset-versus
  snowbros-1 snowbros-1-team snowbros-5 snowbros-5-team gunstar-forest-team megabomb-2-grass megabomb-3-grass megabomb-4-grass
  micro2-2-coaster micro2-3-coaster micro2-4-coaster dashin-city meanbean-arms meanbean-versus
  smashtv-arena-team acme-soccer acme-basketball acme-soccer-versus acme-basketball-versus sonick-mushroom worldillusion-forest worldillusion-forest-team castle-forest ristar-1-1 toejam2-funky-forest-team toejam2-homey-street-team toejam2-snowy-street-team toejam2-lower-funkytown-team aladdin-agrabah aladdin-desert headdy-2-1 rocketknight-village
  acme-soccer-doubles acme-basketball-doubles
  tmnt4-big-apple tmnt4-big-apple-team tmnt4-alleycat-team tmnt4-sewer-team zombies-panic zombies-panic-team zombies-aisle-team
  busters-1 megamanx-highway rangers-street rangers-street-team rangers-market-team joemac-meadow joemac-meadow-team punchout-gabby tetrisattack-endless tetrisattack-trial
  bustamove-1 bustamove-versus kirbystar-breeze kirbystar-gourmet bomberman2-2-1 bomberman2-3-1 bomberman2-4-1 lionking-pridelands
  uniracers-dragster uniracers-dragster-versus fzero-mute-city offroad-fandango rocknroll-chem
  topgear2-auckland topgear2-loch-ness topgear2-banff streetracer-helmut-1 streetracer-surf-1 streetracer-raphael-1 streetracer-helmut-1-versus streetracer-sumo-san-1-versus streetracer-hodja-1-versus streetracer-frank-1-versus streetracer-suzulu-1-versus streetracer-biff-1-versus
  finalfight2-hong-kong-team finalfight3-streets finalfight3-streets-team finalfight3-alley-team commando-wall commando-wall-team commando-museum-team dragons-road dragons-road-team knights-village-team blastman-street-team
  mspacman-mini mspacman-mini-versus mspacman-arcade-versus mspacman-big-versus mspacman-arcade-team mspacman-strange-team mrdo-battle arkanoid-1 twinbee-woods-team`;
const MEDIUM = `
  sonic1-marble sonic1-spring-yard sonic1-star-light sonic2-chemical-plant sonic2-aquatic-ruin sonic2-casino-night sonic2-oil-ocean
  sonic3-hydrocity sonic3-marble-garden sonic3-carnival-night sonic3-launch-base sonic3d-diamond-dust sonic3d-volcano-valley sonic3d-gene-gadget
  sonic2versus-mystic-cave sonic2versus-casino-night sonic3versus-chrome-gadget sonic3versus-endless-mine
  spinball-lava-powerhouse spinball-machine classics-centipede classics-missiles-steady
  goldenaxe1-forest goldenaxe1-hillside goldenaxe1-stage-3 goldenaxe1-forest-team goldenaxe1-hillside-team goldenaxe1-stage-3-team
  goldenaxe1-stage-5-team goldenaxe2-village goldenaxe2-cave goldenaxe2-ruins goldenaxe2-village-team goldenaxe2-cave-team
  goldenaxe2-ruins-team goldenaxe2-gate-team goldenaxe3-wasteland goldenaxe3-wasteland-team  beast-graveyard beast-graveyard-team beast-swamp beast-swamp-team beast-palace-team beast-city-team
  smb1-2-2 smb1-3-1 smb1-4-1 smb1-5-1 smw-sky smw-bridge smw-forest smw-sea smw-logs smw-rhino smw-volcano
  rtype-launch gradius-launch empire-speeder empire-speeder-3d ninjaboy-brawl
  finalfight-slums finalfight-hideout finalfight-subway zelda-house zelda-sanctuary
  mk3-sindel mk3-kano mk3-liu-kang versus-sindel-kano versus-jax-liu-kang versus-liu-kang-cyrax paperboy-monday paperboy-far-side
  dkc1-ropey dkc1-ropey-team dkc1-coral dkc1-coral-team dkc1-forest dkc2-mainbrace dkc2-gangplank dkc2-gangplank-team
  dkc2-lockjaw dkc2-lockjaw-team dkc3-mill dkc3-snow dkc3-snow-team dkc3-tree dkc3-reef dkc3-waterfall
  ewj1-junk ewj2-tangerines ewj2-paper ewj2-soil ewj2-villi ewj2-flying
  sf2-ryu sf2-honda sf2-guile sf2versus-ryu-ken sf2versus-blanka-chunli sf2versus-guile-dhalsim
  kart-ghost-1 kart-koopa-1 kart-choco-1 kart-vanilla-1
  kart-battle-1 kart-battle-2 kart-battle-3 kart-battle-4
  bomberman-1-1 bomberman-1-1-coop bomberman-2-1 bomberman-2-1-coop
  battle-2-bomb battle-3-bomb battle-4-bomb battle-2-belt battle-3-belt battle-4-belt
  wereback-manhattan wereback-subway wereback-balloons wereback-park wereback-zoo wereback-circus
  buster-west buster-saloon buster-mansion ${wacky('obstacle-1')} ${wacky('obstacle-3')}
  sor2-bridge sor2-bridge-team sor2-park sor2-park-team sor2-stadium sor2-ship-team sor2-beach-team tmnthh-ghost-ship-team tmnthh-garden-team
  gunstar-forest gunstar-mine gunstar-mine-team gunstar-airship-team gunstar-fortress-team sunset-train sunset-train-team sunset-cliffs-team
  snowbros-11 snowbros-11-team snowbros-15 snowbros-21-team megabomb-1-grass megabomb-1-ice megabomb-2-ice megabomb-3-ice megabomb-4-ice megabomb-2-mine megabomb-3-mine megabomb-4-mine
  micro2-2-treehouse micro2-3-treehouse micro2-4-treehouse micro2-2-garage micro2-3-garage micro2-4-garage dashin-desert dashin-jungle dashin-ruins meanbean-frankly meanbean-coconuts
  smashtv-arena sonick-flying-battery sonick-sandopolis sonick-lava-reef sonick-sky-sanctuary vectorman-terraport vectorman-tidal-surge vectorman-absolute-zero vectorman-arctic-ridge vectorman-bamboo-mill worldillusion-sky worldillusion-sky-team worldillusion-sea worldillusion-sea-team worldillusion-library worldillusion-library-team worldillusion-garden worldillusion-garden-team castle-deep-forest castle-webs castle-toyland castle-toyland-2 ristar-1-2 ristar-2-1 ristar-3-1 toejam2-slammin-slopes-team toejam2-pesky-place-team aladdin-rooftops aladdin-dungeon aladdin-cave headdy-2-2 headdy-3-1 rocketknight-woods rocketknight-castle rocketknight-cavern
  tmnt4-alleycat tmnt4-sewer tmnt4-neon tmnt4-dinosaur tmnt4-dinosaur-team tmnt4-pirates-team tmnt4-train-team contra3-city-team contra3-highway-team
  castlevania4-1-1 castlevania4-2-1 castlevania4-6-1 zombies-aisle zombies-hedgemaze zombies-hedgemaze-team zombies-pyramid zombies-pyramid-team zombies-toddler-team zombies-mall zombies-mall-team zombies-ants-team
  wildguns-carson wildguns-carson-team wildguns-saloon-team wildguns-desert-team wildguns-canyon-team wildguns-depot-team busters-5 busters-9 busters-panic
  megamanx-penguin megamanx-octopus megamanx-armadillo megamanx-eagle rangers-market rangers-harbour rangers-snow rangers-snow-team
  joemac-forest joemac-forest-team joemac-ice joemac-ice-team joemac-bones joemac-bones-team joemac-volcano-team joemac-belly-team pocky-shrine pocky-shrine-team
  punchout-bear punchout-piston bustamove-computer bomberman2-1-1 bomberman2-1-3 bomberman2-1-5 bomberman2-2-3 bomberman2-2-5 bomberman2-3-3 bomberman2-3-5 bomberman2-4-3 bomberman2-4-5
  lionking-king lionking-hakuna uniracers-switcher uniracers-switcher-versus uniracers-wario uniracers-wario-versus fzero-big-blue fzero-death-wind fzero-sand-ocean
  topgear2-abu-simbel topgear2-bavaria topgear2-athens topgear2-hiroshima topgear2-las-vegas streetracer-sumo-san-1 streetracer-hodja-1 streetracer-frank-1 streetracer-suzulu-1 streetracer-biff-1 bikermice-square-town-versus chasehq-seaside
  finalfight2-hong-kong finalfight3-alley finalfight3-diner finalfight3-bus finalfight3-junkyard finalfight3-pier finalfight3-bus-team finalfight3-junkyard-team finalfight3-chinatown-team finalfight3-restaurant-team
  commando-museum commando-old-town commando-circus commando-harbor commando-old-town-team commando-circus-team commando-harbor-team commando-aquarium-team commando-factory-team
  knights-village knights-desperate knights-desperate-team knights-fort-team knights-tournament-team knights-expedition-team dragons-old-castle dragons-peak dragons-hydra dragons-peak-team dragons-hydra-team dragons-norde-team dragons-giant-team dragons-castle-team
  ninjawarriors-city ninjawarriors-docks ninjawarriors-subway doubledragon-casino doubledragon-casino-team doubledragon-airport-team doubledragon-runway-team doubledragon-chinatown-team doubledragon-truck-team
  blastman-street blastman-mall blastman-waterfront blastman-waterfront-team blastman-harbor-team blastman-jungle-team battlemaniacs-mountain battlemaniacs-mountain-team magicsword-village magicsword-floor-5 magicsword-floor-9
  mspacman-arcade mspacman-big mspacman-strange mrdo-1 mrdo-2 mrdo-4 arkanoid-2 arkanoid-3 arkanoid-5 twinbee-woods parodius-space`;
const HARD = `
  sonic1-labyrinth sonic1-scrap-brain sonic2-hill-top sonic2-mystic-cave spinball-showdown classics-missiles-fast
  goldenaxe1-stage-4 goldenaxe1-stage-5 goldenaxe1-death-adder goldenaxe2-lava goldenaxe2-gate goldenaxe2-castle
  beast-cavern beast-cavern-team beast-palace beast-city
  smb1-6-2 smb1-8-1 lost-levels-1-1 rtype-asteroids rtype-mines gradius-desert
  empire-ice-cave empire-wampa-cave empire-rebel-base empire-at-at empire-hoth-base empire-dagobah empire-dagobah-2 empire-ugnaughts
  finalfight-west-side finalfight-bay-area finalfight-uptown
  dkc1-reptile dkc1-snow dkc2-topsail dkc2-lava dkc3-factory ewj1-lights ewj1-tubes ewj1-intestinal ewj1-heck ewj2-meat
  kart-bowser-1 kart-rainbow bomberman-4-1 buster-space
  sor2-ship sor2-beach sor2-factory tmnthh-ghost-ship tmnthh-garden tmnthh-dojo gunstar-airship gunstar-fortress sunset-cliffs snowbros-8 snowbros-31 snowbros-31-team meanbean-ffuzzy meanbean-scratch
  sonick-death-egg vectorman-death-alley vectorman-hydroponic-lab castle-toy-soldiers ristar-4-1 ristar-5-1 aladdin-escape rocketknight-canyon rocketknight-keep
  tmnt4-technodrome tmnt4-pirates tmnt4-train tmnt4-starbase contra3-city contra3-factory contra3-highway contra3-lair contra3-factory-team contra3-lair-team
  castlevania4-3-1 castlevania4-3-2 castlevania4-4-3 castlevania4-7-1 castlevania4-9-1 zombies-toddler zombies-ants
  wildguns-saloon wildguns-desert wildguns-canyon wildguns-depot wildguns-armory wildguns-mine wildguns-armory-team wildguns-mine-team busters-14 busters-20
  megamanx-chameleon megamanx-mammoth megamanx-kuwanger joemac-volcano joemac-belly punchout-bull punchout-dragon punchout-sandman punchout-clown punchout-macho
  lionking-graveyard lionking-exile fzero-silence fzero-white-land
  aerofighters-coast arkanoid-8 arkanoid-10 commando-aquarium commando-factory commando-ship finalfight3-chinatown finalfight3-restaurant finalfight3-base finalfight3-furnace dragons-norde dragons-giant dragons-trent dragons-castle dragons-fort dragons-cave knights-fort knights-tournament knights-expedition knights-strange knights-castle knights-strange-team magicsword-floor-13 magicsword-floor-22 magicsword-floor-26 magicsword-floor-30 magicsword-floor-33 mrdo-7 mrdo-10 mspacman-arcade-7 ninjawarriors-tower ninjawarriors-rooftop ninjawarriors-mansion ninjawarriors-snow ninjawarriors-lift ninjawarriors-base blastman-harbor blastman-jungle blastman-cave blastman-base doubledragon-airport doubledragon-runway doubledragon-chinatown doubledragon-dojo doubledragon-truck doubledragon-slums doubledragon-forest doubledragon-hideout doubledragon-slums-team doubledragon-forest-team`;

export const difficulty: Record<string, Difficulty> = Object.fromEntries(
  [EASY, MEDIUM, HARD].flatMap((ids, i) => ids.trim().split(/\s+/).map((id) => [id, (i + 1) as Difficulty])),
);
