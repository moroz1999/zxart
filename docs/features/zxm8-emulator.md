# ZX-M8XXX emulator — implementation

The Spectrum, SAM Coupé and Sinclair QL emulator of the site: every release
in a Spectrum format goes to it, the SAM's in the formats its SAM core opens
(MGT, SAD, DSK, TAP, TZX), and the QL's (MDV, WIN, a QL floppy IMG). Those for
a machine only another emulator has stay there: ZX80/81, TSConf, ZX Spectrum
Next, ATM Turbo, Profi, ZX Evolution, Sprinter, and a SAM release only in
another floppy format (MAME).

## Where it lives

- The player: `htdocs/libs/zxm8/`, built from the ZX-M8XXX repository
  (https://github.com/Bedazzle/ZX-M8XXX) with `python build-player.py OUT`.
  Its documentation is `docs/player.md` there.
- The engine: `Zxm8Engine` (`ng-zxart/src/app/features/emulator/engines/zxm8.engine.ts`).
- The choice: `EmulatorResolverService` (`'zxm8'`).

## How it starts

The engine opens `/libs/zxm8/player.html` in a frame inside the dialog, with:

- `url` — the release file, whole (`servesWholeArchive('zxm8')`): a ZIP, a
  disk, a tape or a snapshot;
- `hw` — the release's effective hardware codes;
- `launch` — the launch file inside the archive, if there is one.

The player sets the machine and its interfaces up from the codes (the 48K or
128K, Pentagon, Scorpion, Timex, TK90X, Didaktik; Beta Disk, +D, DISCiPLE,
Opus, Interface 1; AY, TurboSound, TurboSound FM, General Sound, SAA, Covox,
DMA USC; joysticks, the Kempston mouse, ULAplus, turbo), picks what to run
and starts it, with its own boot menu for a disk without one. A SAM or QL
release (by its code, or a SAD, MDV or WIN file) it plays on that machine's
own core: the SAM with its SAA, Quazar Surround and mouse, the QL with QSound
and a mouse. The player has its own on-screen joystick and keyboard (the
Spectrum's and the SAM's) for touch screens.

`mdv` and `win` are new release formats, the QL's cartridge and hard disk.

## Messages

The frame and the engine talk over `postMessage`:

- from the player: `{zxm8: 'status', text, kind}`, `kind` being `info`,
  `error` or `ready`. `ready` resolves `start()`; an `error` with
  `HTTP nnn` in it becomes `emulator.error.download`.
- from the player: `{zxm8: 'key', key: 'F2'}`. The keyboard stays in the
  frame, so the dialog never hears F2 itself; the engine passes it on through
  `onScreenshotKey`.
- the player puts the keyboard focus on its own screen, or on its menu of
  programs, and the page must not focus the frame after that: it would take the
  focus off them, and the menu hears keys only while it has it.
- to the player: `{zxm8: 'restart'}`, and `{zxm8: 'screenshot', type}`,
  answered with `{zxm8: 'screenshot', blob}`.

## Screenshots

A Spectrum screenshot is the native screen, never a picture of the canvas, so
it is stored as a screen file like any other on the site. The dialog offers the
choice the engine names in `screenSelections`:

| Choice | Player type | Uploaded as |
| --- | --- | --- |
| the screen shown | `scr` | `standard` (6912 bytes) |
| 48 — page 5 | `scr5` | `standard` |
| 128 — page 7 | `scr7` | `standard` |
| giga | `giga` | `gigascreen` (pages 5 and 7, 13824 bytes) |

"The screen shown" follows the machine's own screen switch, so it is the
default. The SAM and the QL have screens of their own, which none of these
formats is, and offer no screenshot.

## On a phone

The emulator dialog is `bare` everywhere — no title — with an `overlay` close
button floating over the emulator's corner and a tight footer of its own, so
the 960px of a Spectrum picture at 3x fits under a 1080p screen's dialog.

A touch screen narrower than a laptop or as low as a phone held sideways
(`PHONE_SCREEN_QUERY`) opens the emulator over the whole screen without that
footer, and the tap that opened it asks the browser for full screen, which a
phone without the Fullscreen API (the iPhone) simply goes without. The
player's own bar keeps sound, joystick, keyboard, restart and full screen,
wrapping onto a second row rather than losing buttons on a narrow screen.

## Picture size

The player shows the usual border, 32 pixels round the screen (the core's
`normal` preset), not all the machine draws.

The picture is only ever drawn at a whole multiple of the machine's own
pixels, counted in device pixels, so every pixel of the machine is as wide as
every other: the largest multiple that fits the frame, with black around it.
A Timex hi-res or SAM mode 3 picture, whose finest pixel is half of one, keeps
the multiple even; the QL's 2 x 3 pixel keeps whole multiples of 1024 x 768.
Only a frame smaller than the picture itself scales it by a fraction.

## Changes of ours in the player

Added here on top of the built player, to be carried over by a rebuilt one
until ZX-M8XXX takes them itself:

- `scr5`, `scr7` and `giga` (`ui/player.js`, `screenshot()`);
- the F2 message (`player.html`);
- the whole-multiple picture size (`ui/whole-pixels.js`, used by
  `ui/player.js`, `ui/sam-player.js`, `ui/ql-player.js`; `css/player.css`).
- the HC-2000: the codes `hc2000`, `hcif1` and `hccpm` pick the machine,
  and a DSK goes to its HC IF1 instead of a +3 (`core/zxart-hardware.js`);
  an HC IF1 disk starts with RUN, which loads its "run" (`ui/player.js`);
  its BASIC is a 48K's, with no menu before it (`ui/player.js`,
  `ui/auto-loader.js`).
- the `normal` border (`ui/player.js`), and the bar's buttons wrapping
  (`css/player.css`);
- the start does not wait for the sound, which a browser may hold until a
  click: F2 and the page's messages work from the start, and the "Click for
  sound" button shows (`ui/player.js`);
- ULAplus, and Radastan on it, switched on from the start (`ui/player.js`):
  the core reads that setting on a machine change only, and the player builds
  it as its machine already.

Fullscreen is asked for by the dialog on the frame itself, since the click
that allows it is the dialog's.
