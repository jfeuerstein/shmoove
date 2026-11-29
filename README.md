# Shmoove

Run, leap and glide across a ruin in the sky. Light the beacons. Be home before dark. Call new climbers down from the stars.

A portrait, two-thumb 3D platformer for phones with a collection to build. Every expedition is a fresh, open cluster of floating islands under a sun that is going down. What you bring home buys calls at the Starfall, and every climber you call moves differently.

## Play

Serve the folder from any static host and open it. There is no build step. Pushing to the default branch deploys the site to GitHub Pages through `.github/workflows/pages.yml`.

On an iPhone, open it in Safari and use Share, then Add to Home Screen. It runs full-screen and works offline after the first load.

- **Left thumb** runs. Up is away from the camera.
- **Right thumb, low** jumps. Hold for height. **Right thumb, high** drags the camera; the camera also drifts behind you on its own.
- **Push into a ledge** to pull yourself up. **Jump into a wall, then jump again** to kick off it.
- **Beacons** (teal drops) add daylight and make everything you bring home worth more. **Vaults** (white squares) hold stardust, and each kind asks for something: wall kicks up a chimney, height for a pillar, distance for an islet, a stomp for a sealed one, a climb for a spire.
- **Stand in the gate** (the gold ring) on the first island to go home. If night falls first, you keep exactly half. Daylight you bring home pays a little extra.
- Dive and Crouch buttons appear when your climber or a relic has a move that needs them.

Keyboard, for testing on a desktop: WASD to move, Space to jump, Q and E (or the arrow keys) to turn the camera, J or Shift to dive, K or C to crouch, P to pause.

## On an expedition

- **Boons.** Every beacon you light offers one of three boons for the rest of that expedition. One of them may be a move, but only a move someone in your company already knows, and only once a run: a wider roster makes a wider draft.
- **Flow.** Star-glass, wall kicks, rings and burst wisps fill a meter under the clock. Full, it makes you faster, and star-glass taken while it lasts counts half again at the gate.
- **Rings** hang over the steeper bridges: pass through for a push and a little daylight. **Thermals** lift you to a slab in the sky. **Springs** throw you.
- **Wisps** drift along the rims of the later realms, never where a bridge lands. Land on one and it bursts into star-glass and bounces you; walk into one and it takes four seconds of daylight. In the two highest realms the wind **gusts**: a second of warning, then it leans on anyone in the air.
- **Crumbling stones** lead off the edge to a cache anyone can reach who keeps moving. **Ferries** cross where there is no bridge.
- **Errands.** Three optional goals each run, named as you set out and listed on the pause screen, paid when you get home. Each run ends in a grade from D to S.
- **One memory** is hidden on every map. Finding it adds a page to the journal.
- Each realm has its own stone, sky and weather: limestone and pollen, sandstone and embers, ice and snow, slate and rain, obsidian and rising sparks.

## The collection

- **Nine climbers.** Pip starts with the plain kit. The others add glides, dives, air jumps, wall climbing, stomps, triple jumps, and each has one thing only a leader brings: Pip's beacons pay more, Wren's errands, Bram's vaults, and so on. Calling a climber you already have earns them a star; each of five stars adds something. A second climber comes along as a companion and lends an aura.
- **Twenty-five relics in four families.** Carry three. Most bend a number; a few teach a move to whoever carries them. Two from one family wake a bonus, three wake a second.
- **Starfall and the Reliquary.** 100 stardust a call on either, 900 for ten. Five-star 2.5%, rising from call 36 and certain by 50 (about 4% all told), counted separately for each sky; a four-star or better in every ten (about 16% all told). Exactly half of each sky's five-stars are its featured star. The first star you ever call is a four-star climber, and they take the lead. Nothing is for sale.
- **The Exchange.** Every call leaves a starmote. 160 of them buy any five-star outright, 50 a four-star, 12 a three-star.
- **Five realms**, opening at ranks 1, 4, 7, 11 and 16: bigger maps, new hazards, less daylight to spare, somewhat better pay. Light every beacon in a realm and its next **ascent** opens, five to a realm: less daylight, more wisps, more pay. A **daily expedition** in the highest realm open to you runs under one rule of the day, from rank 3.
- **The Path.** Every rank gives something: stardust, star-glass, starmotes, a trail to wear, and at a few ranks a relic or climber of your choosing.
- **Deeds, a daily gift, a journal.** Deeds pay for things done once and for three things a day. The gift is a seven-day round that waits if you miss a day. The journal keeps your marks, your numbers and the memories you find.
- Nothing is for sale. Stardust, star-glass and starmotes come only from playing.

## How it is put together

| File | What it does |
| --- | --- |
| `js/sim.js` | The character controller: a kinematic, fixed-step (120 Hz) state machine with no dependencies. |
| `js/world.js` | The archipelago generator. Islands on a loose grid, a spanning tree of broken bridges that rise as they leave the gate, beacons on the far islands, vaults, and the extras: rings, thermals, wisps, crumbling paths, ferries, springs, star-glass, one memory. Five sizes. Seeded and deterministic. |
| `js/data.js` | Climbers, relics and their families, realms, the two banners and their pity, the exchange, the Path, errands, the daily expedition, payouts and grades, deeds, lore, the save. |
| `js/gfx.js` | Rendering with three.js: day-to-night sky, cloud sea, hewn-stone geometry built from the generator's boxes, rigged climbers, particles, card art rendered from the models. |
| `js/game.js` | The run, the camera, touch and keyboard input, the HUD, and the 3D side of the menus. |
| `js/ui.js` | Home, the climber and relic sheets, the banners and their reveal, the exchange, deeds, the Path, the journal, settings, the daily gift, the tally. |
| `js/audio.js` | All sound and music, synthesised with Web Audio. |
| `offline.js` | The service worker that caches the game for offline play. |
| `sw.js` | Not a cache. It removes the service worker left by the game that used to live at this address. |

Every bridge can be crossed both ways with the starting kit. Other moves are faster lines and the keys to vaults, never requirements for getting home.

## Tuning

- Controller numbers live in `DEFAULT_T` in `js/sim.js`; what each climber and relic changes is in `js/data.js`.
- Map size, beacon and vault counts, gap widths and how steeply the islands rise are the `TIERS` table in `js/world.js`.
- Daylight per realm is `REALMS` in `js/data.js`; payouts are `settle()` there.
- The sky's colours through the day are the `KEYS` table in `js/gfx.js`.

## Checks

```
node tests/bot.js 120    # every bridge both ways with the starter kit as built, again in a gust where gusts blow; chimneys, spring beacons, ferries, determinism
node tests/vaults.js     # each vault kind is out of reach of the plain kit (including the known exploits) and within reach of the move it asks for
node tests/gacha.js      # rates and pity, payouts measured on real maps, dates that only roll forward, the Path, ascents, the save
node tests/files.js      # every file the page loads exists, is cached for offline play and is copied by the deploy step
node tests/smoke.js      # the real game in headless Chromium: first visit, a run, context loss, the tally, a call (needs Playwright)
```

`REVIEW.md` is a critical review of the game: what was found, and what was done about it.

## Credits

Models by Kay Lousberg (KayKit, CC0). Type is Cinzel and Alegreya Sans (OFL). See `assets/CREDITS.md`.
