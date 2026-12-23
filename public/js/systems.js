// The consoles we can emulate. Everything that differs between them is here, so the rest of the code doesn't care which is running.
//   package, core  the npm package with the emulator, and the name of its file in wasm/
//   romPath        what to call the game: the Genesis core works out the console from the ending
//   needsFile      the core opens romPath itself instead of taking the bytes
//   swapped        each pair of memory bytes comes out reversed, so put them back
//   multitap       more than two controllers need an adapter plugged in
// Buttons go by SNES names everywhere. On a Genesis y, b, a are its A, B, C; l, x, r are X, Y, Z; and select is Mode.
export const SYSTEMS = {
  snes: { package: 'romdev-platform-snes', core: 'snes9x_libretro', romPath: '/game.sfc', multitap: true },
  genesis: { package: 'romdev-core-gpgx', core: 'genesis_plus_gx_libretro', romPath: '/game.md', needsFile: true, swapped: true },
};
