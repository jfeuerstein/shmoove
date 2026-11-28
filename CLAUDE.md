# Shmoove

Portrait mobile 3D platformer with a gacha collection, installed as a PWA. Static site, no build step, no package manager. Open `index.html` from a static server (the models load over HTTP, so `file://` will not do).

## Layout

- `index.html` holds all markup and CSS. Scripts load in order: `vendor/three.min.js`, `vendor/meshopt_decoder.js`, `vendor/GLTFLoader.js`, then `js/sim.js`, `world.js`, `data.js`, `audio.js`, `gfx.js`, `game.js`, `ui.js`.
- `js/sim.js` is the character controller. Pure logic, no DOM, runs in Node. `Sim.step(player, world, cfg, input, dt)` advances one fixed step. `cfg.m` switches moves on and off, `cfg.t` holds tuning numbers.
- `js/world.js` generates an expedition map. `World.Isles(seed, tier, opts)` returns `{ solids, shards, decor, isles, bridges, beacons, vaults, chimneys, rings, drafts, wisps, crumbles, movers, memory, gate, spawn, killY, seaY }`; `tier` is the realm id (0 to 4). Solids are axis-aligned boxes `{x0,x1,z0,z1,y0,y1,c}`; `c` is the class the renderer dresses it by (`isle`, `pad`, `column`, `step`, `tower`, `pillar`, `spring`, `ramp`, `crumble`, `mover`, `prop`, ...). Pure logic, runs in Node.
- `js/data.js` is the collection and its rules: climbers, relics, realms, the banner (rates, pity), levelling, run payouts, missions, the save. `Data.build(save, Sim)` folds a climber, their stars and three relics into a controller config. Pure logic, runs in Node.
- `js/gfx.js` draws: renderer, sky and cloud sea by time of day, bevelled masonry built from the solids, rigs and animation, particles, and the card art (rendered from the models at load).
- `js/game.js` is the run loop, camera, input, HUD, and the 3D side of the home screen and the starfall. Things that move or react live here, not in the controller: thermals, rings, wisps, ferries, crumbling stones, flow, the boon draft (`BOONS`), errands. `js/ui.js` is the menus. They meet at `window.Game`.
- `js/audio.js` is all sound, synthesised (`window.Sfx`). There are no audio files.
- `assets/` holds the models and fonts; `assets/CREDITS.md` says whose they are. All CC0 or OFL.
- `tests/` has Node scripts. Run them after touching `sim.js`, `world.js` or `data.js`.
- `offline.js` is the service worker that caches the game. Bump its `VERSION` and its file list when a file the game loads is added or renamed.
- `sw.js` only exists to remove the previous game's service worker. Do not turn it into a cache.
- `.github/workflows/pages.yml` copies the static files to GitHub Pages on a push to the default branch. A new top-level file or folder the game loads must be added to its `cp` line.

## Rules for changes

- Units are metres and seconds. y is up. The player position is the feet.
- Every bridge must be crossable both ways with the starting kit: run, jump, ledge grab, wall kick. `node tests/bot.js 120` must report `fails 0`. Vaults are the only things allowed to ask for more, and a chimney vault must still be climbable by wall kicks alone. `node tests/vaults.js` checks that pillar and islet vaults stay out of reach of a plain jump and within reach of the moves meant for them.
- Rings, thermals, wisps, ferries, crumbling paths and boons are extras. Nothing on the way from the gate to a beacon and back may need them, and wisps never patrol the gate island.
- A realm's look is one entry in `THEMES` in `gfx.js` (stone, turf, crystal, sky tint, weather); its size and what it holds is one row of `TIERS` in `world.js`; its name, rank and pay are in `REALMS` in `data.js`. Keep the three in step.
- A tall step must be a solid block down past the ledge below it, or the player walks under it.
- The same seed and tier must always give the same map.
- The controller is fixed-step. Never scale `dt` inside `Sim.step`; call it more or fewer times.
- No new buttons without a strong reason. New verbs come from state plus an existing button.
- Touch first. Anything added to the HUD must respect the safe-area insets and stay out of the bottom third, where the thumbs are.
- Nothing is sold. Stardust comes only from playing. `node tests/gacha.js` checks the published rates and pity; if you change them, change the text in the Starfall sheet too.
- One visual world: KayKit's chunky low-poly models, pale hewn stone, gold inlay, teal star-glass, and a sky that is the clock. No placeholder art, no photo textures, no emoji as icons.
- Colours passed to the built-in materials are linear (`lin(hex)` in `gfx.js`); colours passed to the custom shaders are display values.
