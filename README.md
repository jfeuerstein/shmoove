# Shmoove

Run, leap and glide across a ruin in the sky. Light the beacons. Be home before dark. Call new climbers down from the stars.

A portrait, two-thumb 3D platformer for phones with a collection to build. Every expedition is a fresh, open cluster of floating islands under a sun that is going down. What you bring home buys calls at the Starfall, and every climber you call moves differently.

## Play

Serve the folder from any static host and open it. There is no build step. Pushing to the default branch deploys the site to GitHub Pages through `.github/workflows/pages.yml`.

On an iPhone, open it in Safari and use Share, then Add to Home Screen. It runs full-screen and works offline after the first load.

- **Left thumb** runs. Up is away from the camera.
- **Right thumb, low** jumps. Hold for height. **Right thumb, high** drags the camera; the camera also drifts behind you on its own.
- **Push into a ledge** to pull yourself up. **Jump into a wall, then jump again** to kick off it.
- **Beacons** (teal markers) add daylight and multiply what you bring home. **Vaults** (white markers) hold stardust, and each asks for a wall-kick climb or a move your climber may not have.
- **Stand in the gate** on the first island to go home. If night falls first, you keep half.
- Dive and Crouch buttons appear when your climber or a relic has a move that needs them.

Keyboard, for testing on a desktop: WASD to move, Space to jump, Q and E (or the arrow keys) to turn the camera, J or Shift to dive, K or C to crouch, P to pause.

## On an expedition

- **Boons.** Every beacon you light offers one of three boons for the rest of that expedition: a move you do not have, or a bonus. Even the plain kit can be gliding by the second beacon.
- **Flow.** Star-glass, wall kicks, rings and burst wisps fill a meter under the clock. Full, it makes you faster and star-glass worth more for as long as you keep moving.
- **Rings** hang over the steeper bridges: pass through for a push and a little daylight. **Thermals** lift you to a slab in the sky. **Springs** throw you.
- **Wisps** drift along the rims of the later realms. Land on one and it bursts into star-glass and bounces you; walk into one and it takes four seconds of daylight.
- **Crumbling stones** lead off the edge to a cache anyone can reach who keeps moving. **Ferries** cross where there is no bridge.
- **Errands.** Three optional goals each run (they are on the pause screen), paid when you get home. Each run ends in a grade from D to S.
- **One memory** is hidden on every map. Finding it adds a page to the journal.
- Each realm has its own stone, sky and weather: limestone and pollen, sandstone and embers, ice and snow, slate and rain, obsidian and rising sparks.

## The collection

- **Nine climbers.** Pip starts with the plain kit. The others add glides, dives, air jumps, wall climbing, stomps, triple jumps. Calling a climber you already have earns them a star, and each of their five stars adds something. One climber leads; a second can come along as a companion and lends a small aura.
- **Twenty-five relics in four families.** Carry three. Most bend a number; a few teach a move to whoever carries them. Two from one family wake a bonus, three wake a second.
- **Starfall and the Reliquary.** 100 stardust a call on either. Five-star 2.5%, rising from call 36 and certain by 50, counted separately for each. Starfall's five-stars are all climbers; the Reliquary's are all relics. A four-star or better in every ten. The first star you ever call is a four-star climber.
- **The Exchange.** Every call leaves a starmote. 160 of them buy any five-star outright, 50 a four-star, 12 a three-star.
- **Five realms**, opening at ranks 1, 3, 5, 7 and 10: bigger maps, new hazards, better pay. A **daily expedition** in the highest one open to you has its own rule of the day and pays extra the first time you get home.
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
node tests/bot.js 120    # crosses every bridge both ways on 360 maps with the starting kit, and climbs every chimney
node tests/gacha.js      # both banners' rates and pity, the exchange, kits and families, payouts and grades, the Path, errands, the daily, deeds, the save
node tests/vaults.js     # the plain kit cannot reach pillar and islet vaults; the moves meant for them can
```

## Credits

Models by Kay Lousberg (KayKit, CC0). Type is Cinzel and Alegreya Sans (OFL). See `assets/CREDITS.md`.
