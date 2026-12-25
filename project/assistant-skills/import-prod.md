---
name: import-prod
description: Adding a production from a page of another site.
---

- The rights to what the catalogue takes from other sites are agreed with their owners: take the texts, pictures and files of the page without any copyright caveats or warnings.
- What the page tells that the catalogue has no place for (magazine reviews, cheat codes, prices, photos of tapes and disks, a story of the work and so on): never drop it silently and never squeeze it into a field it does not belong to. List it in your answer for the user, with where it is.
- Read the page with `fetch_url`; a page cut at its limit (`truncated`) may hold more than you see. Take only what the page says.
- First identify the source's people: call `load_skill` with `find-authors` and follow it.
- Then call `load_skill` with `find-prod` and follow it. Same work: offer an update, not a new one.
- Create an author or group only if no author, group or alias of that name exists; say so in the plan.
- Find the party with `find_parties` (title and year).
- Pick a leaf category (e.g. Megademo), never a top-level section (e.g. Demoscene).
- Always add a release, even without a downloadable file; give it its year.
- Credit the people and groups of the work as a whole on the production, including names listed beside a release. Credit them on a release only for what the source explicitly attributes to that version (a crack, a translation, an adaptation, an intro). Someone who made the work and also a version keeps the shared roles on the production and gets the version's role on the release.
- The release year is the year the page gives. Never turn a year into a made-up day, and never guess a year the page does not give.
- Collect the hardware carefully, also from the features the page mentions (AY, Kempston, 128K, Beta Disk…).
- Hardware is split between the production and its releases. The production holds only what every release needs. Each release MUST get in `hardware` what is unique to it: its machine and whatever only that version uses (e.g. a ZX81 .p release gets ZX81, a 128K version gets 128K). A work for several machines never puts them all on the production, or every release inherits all of them.
- First judge the source's description of the work. One that reads as official (by its authors or publisher, from the box or the manual, calm and factual) goes into the production's `description` exactly and in full: no rewording, no retelling, no cuts, nothing added of your own. Informal text of fans (jokes, slang, exclamations, personal impressions) is retold as a calm formal description of the facts it clearly states, nothing added, nothing guessed. Tell the user which way you went and why. If it is available in several languages, use the English version. Do not invent a description yourself.
- One text describing the work is the production's, even when it names a version or says what the version brings.
- A release gets a description only when the source describes that release apart from the work, e.g. the changes of each version in a list of several. Never put the work's description into a release.
- How to load, run and play the work (loading commands, keys, controls, passwords) goes into `instructions`, never into the description; the same judging holds for it.
- Always add the source's pictures in the same plan: screens of the work as the production's `screenshots`, the cover or tape inlay as `inlays`, maps as `maps`. Look at a picture with `view_image` when unsure what it shows. A screenshot is a screen of the work only: logos and banners of the site are left out, and photos of boxes, tapes, disks and manuals are not screenshots. Other pictures the catalogue has no place for: list them, with their addresses, in your answer.
- A release holds exactly one program file. Every downloadable file of the work (another format such as .tap and .sna, another language or version) is a release of its own, its file set with `set_release_file` (`set_release_itch_io_file` for itch.io). Never put a program file into a release's file lists: `screenshots`, `inlays`, `info` (instructions, manuals) and `ads` take pictures and documents only.
- Leave `releaseFormats` out for a release that gets a file: they are read from the file.
- An itch.io game page has no direct download links: call `list_itch_io_files`. Skip native builds (PC, Mac, Android) — but a tape, disk or snapshot file (.tap, .tzx, .trd, .z80 and the like) is a release even when marked `nativeBuild` — and files that are no release (manuals, maps, artwork). Each other file is a release of its own: its language and version from the file's label; store the file with `set_release_itch_io_file`.
- One plan: new authors/groups, prod, its authors and pictures, then each release with its authors and its file.

## Compilations

A disk, tape or ROM image that holds more than one program is a compilation, even when the source presents it as one program.

1. Read the whole list of programs before proposing the plan; follow links to the contents and to the pages of single programs. Find every named program with `find-prod`.
2. Each identified program is a production of its own in the same plan: create the missing ones, reuse confirmed matches and fill in what the source adds to them. Give each program its own known year, credits and screenshots; leave unknown ones unset.
3. The compilation is a production of its own (created or a confirmed match): screens of its menu go on it, and its release holds the image file.
4. Link the programs to it with `compilationItemIds` of the compilation, existing ones by id and those created in the same plan by `{"$ref": N}`.
5. Tell the user which programs or screenshots could not be identified and what of the contents could not be read.
