# Chip data

A few SNES cartridges had an extra chip inside. The emulator needs a copy of the data on that chip to run them, and doesn't
come with it. It belongs to Nintendo, so it isn't in this project either: you need your own copy, dumped from a cartridge
you own.

| Chip | Games | Put one of these files in this folder |
| --- | --- | --- |
| DSP-1 | **Super Mario Kart**, Pilotwings | `dsp1b.data.rom` (2,048 bytes) or `dsp1b.rom` (8,192 bytes) |

1. Name the file exactly as in the table.
2. Open Setup from the lobby (http://localhost:4646/setup.html). It says whether the file is right. If you replaced a wrong one,
   restart the game (`npm start`) first.

Without it, everything else still works. The Super Mario Kart entries in the lobby just say they need the file.

Only this README is committed. Git ignores everything else in the folder.

The emulator can also use `dsp3.data.rom`, `dsp3.rom`, `st010.data.rom`, `st010.rom`, `st011.rom` and `st018.rom`, for a
handful of rarer games. No built-in challenge needs them.
