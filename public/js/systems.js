// The consoles we can emulate. Everything that differs between them is here, so the rest of the code doesn't care which is running.
//   package, core  the npm package with the emulator, and the name of its file in wasm/
//   romPath        what to call the game: the Genesis core works out the console from the ending
//   needsFile      the core opens romPath itself instead of taking the bytes
//   swapped        each pair of memory bytes comes out reversed, so put them back
//   multitap       the adapter that more than two controllers need: which port it goes in, and the core's number for it.
//                  `fits` says whether a game knows about it. Some have the extra sockets on the cartridge instead
// Buttons go by SNES names everywhere. On a Genesis y, b, a are its A, B, C; l, x, r are X, Y, Z; and select is Mode.
export const SYSTEMS = {
  snes: { package: 'romdev-platform-snes', core: 'snes9x_libretro', romPath: '/game.sfc', multitap: { port: 1, device: 0x101, fits: () => true } },
  genesis: {
    package: 'romdev-core-gpgx', core: 'genesis_plus_gx_libretro', romPath: '/game.md', needsFile: true, swapped: true,
    multitap: { port: 0, device: 0x601, fits: (rom) => rom.subarray(0x190, 0x1a0).includes(0x34) }, // a 4 among the devices it lists
  },
};
