## Release

### Purpose
A concrete published version of a production, holding the files that version
actually consists of. A release always belongs to one production; a production
with no release is a work the archive knows of but does not hold.

### Main Fields
- **title** — release title. It may be left empty: the release is then named
  after the file it was uploaded with, and a release uploaded without a file
  after the production it belongs to.
- **version** — which version it is
- **year** — the year it was published
- **description** — description
- **file**, **fileName** — the release file itself

### Relations with Other Entities

#### Parent Production
Every release belongs to exactly one production. Unlike the other works there is
no sensible fallback for a missing one, so a release without a production is
refused rather than filed somewhere arbitrary.

#### Authorship
A release names its own authors with their roles — code, graphics, music and so
on. They may differ from the production's, which is what a port or a conversion
is.

#### Publishers
A release names its own publishers, which may likewise differ from the
production's.

#### Compilations
A release records the compilations that include it.

### Technical Characteristics

#### Release Type
The kind of file the release is: a TR-DOS disk, a TAP or TZX tape, a Z80 or SNA
snapshot, an SCL disk, a ZX81 program, a TSConf SPG, a disk image, and so on.

#### Release Format
A release can be published in more than one format at once, and which formats
those are is read from the file itself: the file handed over, and anything beside
it in a folder or an archive.

What is *inside* a disk or a tape does not count. A tape image holding a program
called `PLANET.P` is a tape, not a tape and a ZX81 program — the names in a
catalogue are that medium's contents, not separate publications.

#### Hardware Requirements
A release states only the hardware it needs **beyond** what its production
already states, so the same requirements are not repeated on every release. What
actually decides behaviour — whether it can be launched, which files are
playable — is the two sets together.

Hardware is also filled in from the release's file format whenever it is saved,
so an obviously implied requirement is never missing.

#### Languages
The interface languages the release is available in.

### Files and Media
Besides the release file itself a release carries screenshots, inlays and covers,
information files and advertising material. Covers are grouped by kind and shown
one section per kind. As on a production, screenshots take a file of any kind,
since a native machine screen may look like anything.

The contents of the release archive are listed, and single files inside it can be
previewed or downloaded on their own — but only when the release itself may be
downloaded at all. Tape files inside it can also be played back as sound.

Disks, tapes and archives are opened alike: TR-DOS disks and SCL archives, +3DOS
and CP/M disks, IS-DOS floppies, Opus Discovery disks, DISCiPLE and +D disks,
SAM Coupé disks, Didaktik D40 and D80 disks, TAP and TZX tapes, TAR distribution
trees, and ordinary ZIP and RAR archives. The systems that keep real folders — an
IS-DOS disk, a TAR tree — are listed with them; the flat ones list everything at
once. A container nobody recognises stays a single file. Names are shown as the
machine that wrote them would have shown them, Russian catalogues included, and a
tokenized BASIC program is previewed as a listing whichever system saved it.

### Downloading
Whether a release may be downloaded follows the legal status of its production:

- A production that is forbidden, or currently on sale, is not downloadable.
- A demo version is always downloadable, whatever the production's status.
- A production explicitly marked as freely downloadable is downloadable.
- A registered visitor may download an otherwise restricted release when the
  production is known to be more than twenty years old — but never when it is on
  sale.

A release nobody may download offers no download at all, and neither its file
nor the contents of its archive are listed. A production that is on sale or asks
for donations offers a link to buy or to donate instead.

### Running in the browser
A release can be launched in an emulator when its file type is one that can be
started and the hardware it needs — its own plus its production's — can be
emulated:

- **ZX Spectrum and its clones** — the 16K to the +3, Pentagons, Scorpions,
  Timex TC2048 and TC2068, TK90X, Didaktik, HC-2000: TAP, TZX, SNA, Z80, SZX,
  TRD, SCL, UDI, DSK, MGT, OPD, OPU, D80, D40, MDR, KDI and Timex cartridges
  (DCK). The machine and its add-ons — disk interfaces, sound cards, joysticks,
  mouse — are set up from the hardware the release names.
- **SAM Coupé**: MGT, SAD, DSK, TAP, TZX, and on SAM hardware its other floppy
  formats too.
- **Sinclair QL**: Microdrive cartridges (MDV) and hard disks (WIN), and floppy
  images (IMG) on QL hardware.
- **ZX81**: TZX, P, O, on ZX81 hardware
- **ZX80**: on ZX80 hardware
- **TSConf**: SPG, IMG, TRD, SCL, on TSConf hardware
- **ATM Turbo, Profi, ZX Evolution (BaseConf), Sprinter**: TRD, SCL,
  on that machine's hardware. A disk is what these machines boot; in any other
  format the release is an ordinary Spectrum release and is played as one.
- **Multiboard**: TAR, on Multiboard hardware
- **ZX Spectrum Next**: on Next hardware, whatever the file type

A Next or TSConf release is not opened as a single file: the whole release is
placed on an SD card first, with its file names and folders intact, so a
program finds the data files it loads while it runs. A TSConf release that
carries a ready-made card of its own, or that is a TR-DOS disk, is played as
that card or that disk instead.

A Next release starts by itself when what it runs is a Next program or a
NextZXOS command. In any other form the machine comes up in NextZXOS and the
release is opened from its file browser — which is what lets a tape belonging
to a Next release run as a Next release rather than turning the machine into an
ordinary 128K.

A release holding several files the machine can start asks the visitor which of
them to run, with the recommended one at the top of the list; nothing starts
before the choice. This includes the disks of a multi-disk release, which cannot
be told from separate programs. A file inside an archive that is itself inside
the release is left out where the machine is given the release whole. A release
with one such file starts at once.

Which file is recommended is not simply the first one found: a
Next program wins over a NextBASIC program, which wins over a tape; a TSConf
program wins over a TR-DOS disk, which wins over a whole card image; and a file
near the top of the release wins over one buried deeper, so a game's own
program is chosen over a loader in its source tree. Entries inside a tape or a
disk belong to that medium and are never chosen. A release holding nothing the
machine can start is not offered for playing.

A machine none of the emulators can be — today the Pentagon 2.666 — makes a
release unplayable when it is the only machine it runs on. Where the release
also names a machine that can be emulated, only that version is out of reach.

General Sound plays on every Spectrum and clone, and on TSConf, Profi, ZX
Evolution and Sprinter — not on the ATM Turbo, the ZX80/81, the SAM or the
Next. A release whose General Sound
track is its only sound, on any other machine, would run mute and is not
offered for playing. Where the release also names another sound chip it can
still be heard, so it stays playable and only the General Sound track is
missing.

The emulator window names the emulator it runs and links to its home page. On
a phone the emulator opens over the whole screen, with only a close button
around it.

A screenshot (F2) of a Spectrum is its native screen: the one the machine
shows, either of the two 128K screens, or both together as a gigascreen, as
chosen in the window. A ZX81 screenshot is its text screen. The SAM and the QL
take none.

A screenshot taken while playing is filed with whatever was launched: with the
release when launched from the release, and with the production when launched
from the production's list of releases.

### Usage Statistics
- **downloads** — how often the release has been downloaded
- **plays** — how often it has been launched in an emulator

### Voting and Comments
- **votes**, **votesAmount** — average rating and how many people voted
- **denyVoting** — voting is closed for this release
- **commentsAmount**, **denyComments** — comments and whether they are closed

### Metadata
- **dateAdded** — when it was added
- **userId** — the visitor who added it
- **parsed** — whether the release file has been read into its contents

### Adding releases
A production can be given several releases in one go: as many files as are handed
over, that many releases are created, each carrying the same values entered once.
It is how a version published in several formats, or a batch of files belonging
to the same work, is filed without repeating the form. The screenshots, inlays
and other files added alongside belong to every release created that way, not to
one of them.

### Cloning
A release can be copied under the same production, carrying over its hardware,
languages, publishers and authorship, and starting its download and play counts
from zero. It is how a second format or a second publisher of the same version is
recorded without typing everything again. Whoever added a release may clone it;
the copy counts as added by whoever cloned it, at the moment of cloning.

### Constraints and Rules
1. A release always belongs to a production.
2. A release holds a concrete file; the production it belongs to is the abstract
   work.
3. One production may have many releases — versions, platforms, publishers.
4. A release may have its own authors and publishers, different from the
   production's.
5. Whether a release can be launched follows from its file type and hardware.

How it is built: [../features/release.md](../features/release.md)
