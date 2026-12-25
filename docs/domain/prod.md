## Production

### Purpose
A piece of software for the ZX Spectrum — a game, a demo, a utility, a magazine
issue. A production is the abstract work; the files it actually consists of live
in its releases, and one production may have many.

### Main Fields
- **title**, **altTitle** — the work's name, and the other name it is known by
- **year** — the year it was made
- **description** — description
- **instructions** — how to play or use it
- **youtubeId** — a video of it
- **tags** — its tags
- **language** — the interface languages it is available in
- **externalLink** — the work's own page elsewhere

### Legal status
A production records whether it may be distributed at all, and that decides
whether its releases can be downloaded:

- **unknown** — nothing is known about it
- **allowed** — freely distributable; **allowedzxart** — allowed here in
  particular
- **forbidden** — not distributable; **forbiddenzxart** — not allowed here in
  particular
- **insales** — currently sold, so never downloadable here
- **mia** — known to exist but lost
- **unreleased** — never published
- **recovered** — lost and found again
- **donationware** — free, but the authors ask for support

A work offered for a minimum price of zero, which the buyer may pay as much as
they want for, is donationware.

A production that is sold or asks for donations offers a button to buy or donate
rather than only a plain link to its site.

### Relations with Other Entities

#### Authorship
The people who made it, each with the role they had — code, graphics, music and
so on.

#### Groups and Publishers
The groups that developed it and the publishers that released it. Either may
differ from those of an individual release.

#### Hardware
A production states the hardware shared by all its releases, so the same
requirements are not repeated on every one of them. What is shown about the work
as a whole is that set together with everything its releases add.

#### Categories
The categories the production belongs to. Categories are what the software
section is browsed by, so a production is never without one: at least one must be
given, and a production submitted without any is filed under miscellaneous.

The production's page shows the whole chain it is filed under, from the section
down to the precise category, and each step of it browses the software section by
that category.

A production that has lost all its categories has no page, and neither do its
releases. Every list of productions and releases — an author's, a group's, the
first-page selections — leaves such items out, so a page of a list is always
full and its total counts only what can be opened.

#### Compilations and series
A production may be a compilation, listing the works it collects, or be part of
one. It may likewise be a series, listing its parts, or be part of one. A
production cannot be both a compilation and part of that same compilation.

#### Party
The party it was released at, the compo it ran in and the place it took.

#### Press
The articles written under it, and separately the articles elsewhere that merely
mention it — a magazine's own contents and its coverage of other people's work
are different things and are shown apart.

#### Files and Media
Screenshots, covers and inlays, maps, and recorded playthroughs. Covers of a
production include the covers and advertising material of its releases, so
everything printed for the work is in one place.

A screenshot is either a picture or a native machine screen. A native screen
has no mark of its format and may look like any other kind of file, so the
screenshot list takes a file of any kind; covers, inlays and maps take only
pictures.

Screenshot thumbnails in software lists always occupy a 256×192 frame. A
classic screen at its original scale is cropped to that visible area, which
removes an outer border. Enlarged screenshots and screens from machines with a
different display size are proportionally resized to fill the frame and may be
cropped at its edges.

A production known to Spectrum Computing can take its loading, opening and
running screens from there: an editor asks for them from the production's add menu, and
the screens its entries publish are added to the gallery — loading screens
first, then opening, then running ones. A screen the gallery
already holds is not added twice, and when Spectrum Computing offers the same
screen both as a native Spectrum screen and as a picture, the native one is taken.

#### Releases
The concrete published versions. A production can be marked as showing only its
releases, when the production itself is nothing more than their common heading.

A production whose website is its itch.io page can take its releases from there:
an editor asks for them from the production's add menu, and every file the page
offers that is a release for some machine becomes an original release of the
production's year, named by the creator's label. Games asking for a donation are
handled as a visitor who declines it. Builds for PCs, Macs or phones are never
taken — though a tape, disk or snapshot is taken even when its creator marked it
for those platforms, as some do because it runs there in an emulator — nor an
archive holding only maps, manuals or artwork, and a file one of the production's
releases already holds is not added twice.

A production whose releases run in the browser offers "Play online" at its top:
it starts the release people play most, the first of them when several are
played alike. Every playable release can still be started from its own row or
card; on a touch screen a release card shows its play button at once, since
there is nothing to hover over.

#### Music and graphics
The tunes and pictures made for the production. Whoever may upload works can add
several of them at once from the production's add menu; the production is then
chosen for all of them already.

### Voting and Comments
- **votes**, **votesAmount** — average rating and how many people voted
- **denyVoting** — voting is closed for this production
- **commentsAmount**, **denyComments** — comments and whether they are closed

### Metadata
- **dateAdded** — when it was added
- **userId** — the visitor who added it

Downloads and plays are counted on releases; a production shows the totals of
its own, since it holds no files itself. For a production on sale neither the
totals nor the per-release counts are shown.

### Special Operations
Two productions that turn out to be the same work can be merged, and one
production that turns out to be several can be split. A split picks out what
belongs to the other work: the title, the year and the video are copied to the
new production, and the chosen credits, publishers, developer groups, releases,
screenshots and links to other sites move to it, leaving the rest where it is. The
site can also be asked to generate a production's summary text, its introduction
and its categories again.

### Browsing productions
The software section is one page, filtered by category, year, hardware, language,
legal status, format, type, first letter, tags and country, and ordered as the
visitor chooses. Every filter is part of the address, so a filtered catalogue can
be linked to and shared.

On a phone the filters fold away under one button that shows how many are in
use (the category, the order and the page do not count); the order and the
layout of the list stay in view. A computer always shows the filters.

The year filter also understands "this year", which the front page's "view more"
links use. It means the current year only, except in January, when the previous
year is included too, because the new year has hardly anything in it yet.

Browsing a category makes that category the subject of the page: it names the
heading and the document title, and the trail shows the chain it sits in.

Registered visitors can add productions in bulk from the catalogue, and from an
author's, group's or party's page — in which case the works are attached to
whatever they were added from, and the shared fields are prefilled from it. The
same applies to adding pictures and music, to adding releases to a production,
and to adding press articles under one.

### Constraints and Rules
1. A production is an abstraction; concrete files live in its releases.
2. A production may collect other productions or be collected by them, and the
   same for series — but never both ways round with the same work.
3. The legal status decides whether files may be distributed.
4. A production marked as releases-only is not shown itself; only its releases
   are.

How it is built: [../features/prod.md](../features/prod.md)
