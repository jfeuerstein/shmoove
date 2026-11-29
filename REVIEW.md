# Shmoove: critical review

Reviewed at commit `736d47f`. Written to be acted on: every finding has evidence and an action, and the actions are collected and ordered at the end.

## Status after the fixes

This section was added after the review was acted on. Everything below it is the review as first written, at commit `736d47f`, and is kept as the record of what was found.

The two reviews that had not finished were completed. The code review found 14 further defects plus service-worker and test gaps (listed in "Found by the completed code review" below); the visual review's findings are in "Found by the completed visual review".

**Still true, and still the most important thing:** nobody has played this on a phone. Every fix below was verified in headless Chromium and by the Node tests, not by a thumb.

### What changed

| Area | Before | After |
| --- | --- | --- |
| Everything maxed (simulated typical player) | 1.9 h | about 5.6 h |
| Calls per hour (typical, after the first hour) | 680–780 | 120–155 |
| A competent first-realm clear | 3.9 calls | 1.6 calls |
| Pay, last realm against first | 7.6× | 2.8× |
| Daylight at the start, realms 2 to 5 | 160 / 165 / 170 / 180 s | 115 / 120 / 140 / 150 s |
| Realms open at rank | 1 / 3 / 5 / 7 / 10 | 1 / 4 / 7 / 11 / 16 |
| GPU texture memory | 84 MB | 5 MB |
| Automated checks | 3 Node scripts | 4 Node scripts and a browser smoke test, all in CI |

### Action items

| # | Action | Status |
| --- | --- | --- |
| 1 | Deploy and play on a real iPhone | **Open.** Needs a decision on how to publish |
| 2 | Clear the camera offset at run start (B1) | Done; asserted by the smoke test |
| 3 | Vault gating (B2, B3) | Done. No footing stands near a pillar vault; islets sit 8 m out. Tests try the two-step, +25% speed, and 14 late-jump timings with Pip's real kit |
| 4 | Daily pay multiplier on replays (B4) | Done. The mutator's pay applies once; the button reads "Practice" afterwards |
| 5 | Daylight clamp and nightfall copy (B5, B6) | Done. Gains are never discarded; night keeps exactly half |
| 6 | "+1 air jump", the nudge, the hidden Pause (B7–B9) | Done |
| 7 | WebGL context loss (B11) | Done. three.js restores the context itself (confirmed); the run now pauses while it is gone. Whether iOS always fires the restore needs a device |
| 8 | Finish the two reviews | Done |
| 9 | Rebalance income (D1, B13) | Done, to the pace first asked for: a call or two per good run. The collection still finishes in about 5.6 h, short of the 30–50 h the review suggested; see "Open" |
| 10 | Tighter daylight; pay for daylight left (D3) | Done: +1% per 10 s brought home, up to 10% |
| 11 | Limit move boons; climber signatures (D4) | Done. One move a run, only one the company knows. Each climber has a payout only a leader brings |
| 12 | Flow, five-stars, auras, Gilded hands (D5) | Mostly done. Star-glass taken in flow counts half again; Tidecaller raises that; Nyx's aura no longer pays stardust; Gilded hands is 10% under the cap. Other five-star relics still pay only through the vaults their moves open |
| 13 | Maxed three-stars, ten-call perk, effective rates (D6) | Done. The featured star is exactly half |
| 14 | Wisps off bridge mouths (W3) | Done. No telegraph was added |
| 15 | Tap targets, text, clock plate, marker shapes (§6, A3) | Done; re-measured |
| 16 | Guided first run, auto-equip, hold the gift and daily (§4) | Done. First visit: a Begin button into a run with a beacon one bridge away; the first climber called takes the lead; new relics fill empty slots; the gift waits for the first run and the daily for rank 3 |
| 17 | Browser smoke test in CI (T2) | Done: `tests/smoke.js` |
| 18 | Quality tiers, atlases, typed arrays (T1, T5, B10) | Done, except lazy card art. Quality steps down when the frame rate stays under about 48 fps and is remembered |
| 19 | Service worker (B12) | Done, with the code review's additions: timeout to cache, fallback on error pages, per-file install |
| 20 | Move-specific lines (W1) | **Partly.** Two new vault kinds: sealed (a stomp) and spire (a climb). Dive, triple jump and slide still have nothing that asks for them |
| 21 | A mechanic per realm, objective variants, break the grid (W2) | **Partly.** Gusts in the two high realms, proven crossable. Ice was tried and rejected: it broke 12% of bridge crossings. No new objectives; still a grid |
| 22 | Endgame (D2, D7) | **Partly.** Ascents: five rungs per realm. A best haul per realm. No repeating Path, no new sinks |
| 23 | Traversal animation set (A1) | **Open** |
| 24 | Music per realm, weight at beacons, landmarks (A2, A4, A5) | **Open** |
| 25 | Wider roster and relic pool (D6) | **Open.** The nine models are all the pack has |
| 26 | Save export, left-handed layout, reduced motion (T3, §6) | **Mostly.** A save code can be copied out and pasted in under Settings; left-handed layout and reduced-motion flash done. No screen-reader pass |
| 27 | Memory hiding places (W4) | Done: six kinds of spot, chosen evenly |

### Found by the completed code review

| # | Finding | Status |
| --- | --- | --- |
| N1 | Locked realms could be played through "Embark again" | Fixed: a run only starts in an open realm; a save cannot rest on a locked one |
| N2 | A fall or sting that ended the day left the vignette and a blinking or invisible climber on the tally and home | Fixed |
| N3 | Hanging from a ferry's rim left the climber behind in mid-air | Fixed: whatever holds on travels; a stone that drops lets go |
| N4 | Any change of date, backwards included, paid the gift, the daily and the daily deeds again | Fixed: days only roll forward |
| N5 | A daily finished after midnight was credited to the wrong day | Fixed |
| N6 | The day's deeds changed on ranking up | Fixed: chosen when the day starts |
| N7 | Embark-and-quit completed two deeds; failed runs paid errands and memories in full | Fixed |
| N8 | Skip during a falling star still fired its flash and fanfare | Fixed |
| N9 | A natural five-star on the first call becomes the promised four-star climber | Left as is: the promise is a climber, and the roll is never shown |
| N10 | Choosing "No trail" was undone at the next trail rank | Fixed |
| N11 | A save that cannot be written failed silently | Fixed: one warning. Two tabs still overwrite each other |
| N12 | The scene kept animating while paused | Fixed |
| N13 | Two simultaneous call taps | Guarded |
| N14 | Sound might not return after an iOS interruption | Mitigated: every in-run tap now wakes it. Needs a device |
| O1–O5 | Service worker: no timeout, error pages served, wrong fallback, dropped writes | Fixed, except that a connection dropping mid-load can still mix code versions |
| T-a | The tests did not pin the published rates | Fixed: constants are named and asserted, and the sheet text is checked against them |
| T-b | Determinism compared only the solids | Fixed |
| T-c | The bot did not use the starter kit as built | Fixed |
| T-d | Nothing tested beacon reachability, the far ferry dock, or date rules | Fixed |

### Found by the completed visual review

| # | Finding | Status |
| --- | --- | --- |
| V1 | Landscape broke every screen | Fixed: a "turn your phone upright" cover on a short landscape screen, and the run pauses under it. Whether iOS honours the manifest's portrait lock needs a device |
| V2 | The boon draft appeared under both thumbs and took a tap meant for Jump | Fixed: the cards slide in and ignore taps for the first 0.7 s |
| V3 | The only reason given for a disabled Embark was 1.6:1 rose text | Fixed: the button itself reads "Opens at rank N", and the realm block sits on a glass plate |
| V4 | Markers stacked on each other and on the climber; labels unreadable on snow | Fixed: markers keep 46 px apart, a target behind the camera goes to the nearer side edge, labels sit in a dark pill, and the top limit follows the HUD rather than a fixed 150 px |
| V5 | A double tap on "Start over" erased the save | Fixed: the confirmation is a different button, elsewhere, that does not listen for 1.2 s. There is now also a save code to copy out first |
| V6 | Every run opened looking through the gate's lintel | Fixed: the camera starts off to one side. Unlit pips have an outline |
| V7 | Controls vanished on snow | Fixed: darker fill and an outer ring on the stick and buttons |
| V8 | The gear shrank to 21 px beside large numbers | Fixed: fixed-size gear and chips; currencies shorten (13.2k, 1.2M) |
| V9 | Ten-call summary: cards too small, tags over stars, duplicates unexplained | Fixed: four across, refunds tagged "Spare" |
| V10 | The tally's numbers could not be reconciled | Fixed: realm, ascent, and kit-and-boons multipliers are separate rows, followed by a Haul line; errand pay carries its icon |
| V11 | "Tap to continue" at 1.7:1 | Fixed: full ivory, larger |
| V12 | "Give up the day" 12 px from "Keep going"; the whole Daily row started a run | Fixed: giving up takes two taps; only Go starts the daily |
| V13 | The unaffordable "Call ten" was the gold button | Fixed: the gold button is the one you can afford |
| V14 | Features filed where a new player will not look | Partly: tapping the scene closes a sheet; the memory toast names where the journal is. No sticky Lead and Level-up footer, no swap-when-full for relics |
| V15 | Keyboard focus could reach the closed sheet and scroll the app away | Fixed: a closed sheet and the HUD outside a run are not focusable. No focus is moved into a sheet on open |
| V16 | Informational text on panels under AA contrast | Improved: faint text raised from 38% to 56% ivory; locked and claimed rows from about 40% to 60% |
| V17 | Four unlabelled glyph rows under the clock | Fixed on the pause screen, which now carries a legend. Not labelled in the HUD itself |
| V18 | Loading logo clipped; a failed load was a dead end | Fixed: smaller logo; a Try again button |
| V19–V22 | Tally hides the climber; reveal framing; uneven relic card art; flat white beacon flame | Flame toned down. The rest open |
| V23 | Toast had no backdrop; markers and buttons stayed after nightfall | Fixed |
| V25 | Maskable icon had no margin | Fixed: redrawn with the art inside the safe zone |
| V26 | Desktop shows touch circles and no key legend | Open |

### Open, in order of value

1. **A phone.** Feel, frame rate, sound, safe areas, haptics, audio after an interruption, context restore.
2. **Depth.** The collection is nine climbers and 25 relics; at a generous pace that is five or six hours however the numbers are cut. Ascents give something to climb afterwards, but the real fix is more to collect and more that maps ask of you.
3. **The world still mostly asks for run, jump and grab.** Dive, slide and triple jump need lines of their own.
4. **Animation and sound** are as they were.
5. **Smaller things left:** relic card art, the reveal's framing, a sticky Lead and Level-up footer, swap-when-full for relics, a key legend on desktop, a screen-reader pass.

## Verdict

The game looks finished and is not. It has a handsome, coherent look, a lot of systems, and a clean technical base, but three things undercut it:

1. **Nobody has played it.** It has never run on a phone, never been deployed, and no human has heard its sound or felt its controls. Everything below about feel, frame rate and audio is unknown.
2. **The gacha is over in about two hours.** Income outruns the cost of the whole collection by roughly ten times, and nothing replaces it afterwards.
3. **The run does not need the movement kit, and the sunset clock does not bite.** A full clear with the starting kit takes about a third of the daylight on offer, the mandatory gaps are half a plain jump wide, and the "kit-gated" vaults can be opened without the kit.

The systems are there. The numbers that make systems matter are not.

## How this was reviewed, and what was not

| Area | Method | Status |
| --- | --- | --- |
| Economy, progression, balance | Independent reviewer; 120 simulated players per skill profile driven through the real `settle`, `pull`, `exchange`, Path, deeds, gift and daily, on 400 generated maps | Complete |
| Map feasibility and pacing | My own bots using the real controller: bridge crossing times, shortest full-clear tours, reachability of spring-fed beacons and slabs, wisp and ring placement | Complete |
| Performance and weight | Renderer counters per realm in headless Chromium, resource counts across nine runs, texture audit of the model files, controller microbenchmark | Complete, but **software-rendered: no real frame rates** |
| Tap targets and text sizes | Scripted DOM audit of every screen at 390×844 and 375×667 | Complete |
| Code correctness | Independent reviewer | **Did not finish** (stopped by the usage limit). The bugs listed here are ones I confirmed myself or the design reviewer hit; a full line-by-line read of `game.js`, `ui.js`, `data.js` is still owed |
| Visual and accessibility review | Independent reviewer looking at every screen at three viewports | **Did not finish** (same reason). Section 6 is my partial substitute |
| Feel, sound, real device behaviour | — | **Not done. Cannot be done here** |

Most of `data.js` and `ui.js`, and all of `audio.js`, were written by delegated agents. I looked at their screens and ran their tests; I have not read every line.

---

## 1. Bugs (confirmed unless marked)

| # | Severity | Finding | Evidence | Action |
| --- | --- | --- | --- | --- |
| B1 | **High** | **The menu camera offset leaks into a run.** Close a sheet and press Embark before the camera has eased back, and the whole run is drawn shifted up by about 30% of the screen: the climber sits in the upper half and the HUD covers the action. | Reproduced: `camera.view.offsetY` was 257 px at run start and still 257 px 1.5 s later. The easing only runs on the home stage (`stageCamera`), never during play. | Call `camera.clearViewOffset()` and reset the stage shift in `startRun()`. Add a browser smoke test that asserts it. |
| B2 | **High** | **Pillar vaults open with the plain kit.** The decorative 2.6 m side pillar is a stepping stone to the 5.2 m tower. The in-game hint says a boon or another climber is needed, and `tests/vaults.js` passes only because it tries a straight run-up. | Design reviewer's probe: 30 of 30 maps, 1.3 s. | Remove or move the side pillars (or raise the tower); add the two-step line to `tests/vaults.js`. |
| B3 | **High** | **Islet vaults open at +2% run speed.** The 7.2 m gap fails at exactly 7.00 m/s and succeeds at 7.14. Flow alone gives +7%. | Design reviewer's probe: 0 of 30 at base speed, 30 of 30 at +2%. | Widen to about 8 m and re-verify glide, dive, long jump and air jump still make it. Test at +10% speed, not only at base. |
| B4 | Medium | **The daily can be replayed with its pay multiplier.** After the first clear the home button says "Again" and starts the same seed with the mutator's pay bonus. | Code: `settle` applies `run.payMul` on every daily run; only the flat first-clear bonus is once a day. Worth up to +48% stardust per hour on a Low Sun day. | Apply `payMul` only when `dailyFirst`; label replays as practice. |
| B5 | Medium | **Daylight gains are silently thrown away.** `gain()` clamps to the day's length but the floater and toast still say "+22 s". Lighting a beacon early in a run adds nothing. | Code: `run.left = Math.min(run.day, run.left + sec)`. | Remove the clamp, or show what was actually added. Ties into D3. |
| B6 | Medium | **"Night fell: you keep half" keeps 26–43%.** The beacon multiplier is lost as well as the half. | `settle`: `bonus = extracted ? 1 + 0.15 × beacons : 0.5`. | Make the copy true or the rule match the copy. |
| B7 | Low | **"+1 air jump" on Tatter, Seraphine and Zephyr Staff does nothing.** The kit lists the move and `pips: 1`; `build()` floors pips at 1 for anyone with the move, so the extra entry is a no-op while the text promises a second jump. | Code read; confirmed by the design reviewer's kit builds. | Either start the count at 0 and let each `pips` add, or drop the line from those kits. |
| B8 | Low | **First-boot nudge is wrong.** "The sky owes you three stars" fires with 400 stardust in hand (300 start + 100 day-one gift). | Screens. | Compute the number, or say "some stars". |
| B9 | Low | **An invisible Pause button exists outside runs.** `#hud` is transparent with `pointer-events:none`, but `#b-pause` re-enables them. It is under the home layer today, so harmless, but it is a trap for the next layout change. | DOM audit lists `#b-pause 40x34` as hittable on every screen. | `#app:not(.play) #b-pause{pointer-events:none}`. |
| B10 | Medium, **unconfirmed** | **Memory growth across runs.** GPU geometry and texture counts return to baseline after nine runs (good), but the JS heap went from 42 MB at boot to 254 MB. | Headless cannot force a collection, so this may be uncollected garbage: each world build pushes several million numbers through plain arrays in `Builder`. | Profile on a device over 20 runs. Regardless, build geometry into typed arrays. |
| B11 | Medium | **No WebGL context-loss handling.** iOS Safari drops the context when the app is backgrounded under memory pressure; the game would show a black canvas until relaunched. | No `webglcontextlost` listener anywhere. | Listen for loss and restore: rebuild the renderer state and current world, or at minimum reload to the home screen with the save intact. |
| B12 | Medium | **Service worker can strand players on old models.** Anything under `assets/` or `vendor/` is cache-first forever, so a changed file under the same name is never refetched unless `VERSION` is bumped. `addAll` is also all-or-nothing: one 404 and offline play silently never installs. | `offline.js`. | Version asset filenames or revalidate in the background; log install failure; add a check that every `CORE` path exists. |
| B13 | Low | **The pacing test asserts the wrong thing.** `tests/gacha.js` assumes a good run pays `300 × realm.mul`; `settle` pays about 3.8 times that in the last realm. | Design reviewer. | Replace with a modelled full clear through `settle`. |

---

## 2. Economy and progression

All numbers are from the design reviewer's simulations through the real code. "Typical" is a novice for eight runs, then competent.

### D1. Income outruns the collection by an order of magnitude — High

- Maxing every climber and relic costs about 800–870 calls. The typical player earns 317 calls in the first hour and then 680–780 an hour.
- Result: all nine climbers at 0.7 h, all 25 relics at 1.1 h, **everything maxed at 1.9 h (21 runs)**. A permanent novice gets there in 4.1 h.
- Cause: three multipliers stack by realm (realm pay, beacon bonus that grows with beacon count, more vaults) while a call stays at 100. A plain full clear pays 387 stardust in the first realm and 2,935 in the last.
- After that there is no sink: 60 hours in, the typical player holds 4.4 million stardust.
- Pity is irrelevant in the last realm: 33–71 calls per run.

**Action.** Target 50–60 calls an hour in the first realm rising to no more than about 120. Flatten realm pay to roughly 1 / 1.1 / 1.2 / 1.3 / 1.4. Make the beacon bonus `1 + 0.45 × lit/total` so a full clear is worth the same multiple everywhere. Cap total stardust bonuses near +40%. Then re-run the simulation; the aim is 30–50 hours to finish.

### D2. No endgame and no reason to come back — High

- The last realm opens at run 15 for a typical player.
- Ranks 21–30 ask for 9,600–13,200 xp each and pay 300 stardust and 10 motes. Rank 30 is a wall.
- The daily's first-clear bonus is 5–8% of one ordinary run. Daily deeds pay 240 a day, the gift 550 a week. None of it registers.
- Nothing sends you back to an earlier realm, and there are no records, time trials or difficulty tiers.

**Action.** Spread realm unlocks to ranks 1 / 4 / 8 / 13 / 19. From rank 10, let players stack the existing mutators on any run for pay. Add local personal bests per realm and per daily seed (time and haul). Add sinks: relic levels past 5, cosmetics. Make the Path repeat with cosmetic rewards.

### D3. The sunset clock only constrains first-timers — High

Two independent measurements agree.

| Realm | Daylight at start | Full clear, starter kit (bot, median) | Daylight available on that route | Slack |
| --- | --- | --- | --- | --- |
| Dawn Shoals | 150 s | 81 s | 216 s | 135 s |
| Gilded Reach | 160 s | 104 s | 248 s | 144 s |
| Hoarfrost Stair | 165 s | 107 s | 253 s | 146 s |
| Crown of Storms | 170 s | 141 s | 280 s | 139 s |
| The Hollow Star | 180 s | 148 s | 312 s | 164 s |

Even at the 90th percentile of maps the slack is over 115 s in every realm. The bot is faster than a person, but a person half as fast still clears with room. The consequence is worse than "too easy": the day-to-night sky is the game's signature image and a decent player will rarely see dusk. Maximum daylight gear reaches about 710 s in the last realm against a 138 s route.

For a brand-new player the first realm is about right (a cautious novice lights two of three and gets home 95% of the time).

**Action.** Keep the first realm. From the second, set base daylight to about 0.75 of the competent route time, so beacons alone leave about 1.4× slack and a full clear with vaults needs gear, boons or skill. Pay for daylight left (say +1% haul per 10 s, capped). Fix B5.

### D4. Climbers barely matter — High

- With B2 and B3, both "kit-gated" vault types are open to Pip.
- Boons hand out the moves anyway: with Pip, both vault kinds are reachable after the second beacon in 86% of runs, and taking a move every time gives 6 of 8 moves by the end of a last-realm run.
- Income by climber sits within 84–100% of the best. A level-10 Pip out-earns a fresh five-star.

Boons are fun and should stay. But as built they make the thing the gacha sells (a kit) free.

**Action.** Fix the vaults. Offer at most one move boon per run, drawn from moves your owned climbers and relics know (so the roster widens the draft). Give each climber something a boon cannot: a signature payout, a unique interaction, a route only they can read.

### D5. Gear has dominant and dead choices — Medium

- The best relic loadout is two four-stars and a three-star (Vault Key, Sunmead, Tithe: +64% stardust an hour). The best all-five-star triple is worth +0.0%.
- Flow gives +7% speed and more seconds per star-glass, but no stardust. The copy says star-glass is "worth more".
- One companion aura (Nyx, +8% stardust) was chosen in 100% of simulated runs.
- "Gilded hands" (+20% stardust) applies retroactively to the whole haul, so it is always the right pick.

**Action.** Make star-glass taken in flow count 1.5× at the gate. Give five-star relics a payout hook. Apply Gilded hands only to what is collected afterwards. Give every aura a different axis.

### D6. Most calls are duds within the first hour — Medium

- 80% of calls are three-star relics from a pool of ten. "Already complete" refunds are 55% of calls 51–100 and 96% past call 600.
- "Call ten" is identical to ten singles (0 of 60,000 batches differed).
- The published rates are base rates; the effective rates with pity (about 4.0% five-star, 16.2% four-star) are not shown, and "half are X tonight" is really 60–67% because the featured item can also come from the general pool.

**Action.** Stop offering maxed three-stars or cut their share. Give the ten-call a real perk. Publish effective rates and the true featured share. Widen the pool (alternate versions of climbers, more relics) before deepening it.

### D7. Star-glass floods; grades and errands are weightless — Low

- All nine climbers reach level 10 by 1.4 h. Maxed three-star refunds pay more star-glass than runs do.
- A grade pays nothing. Errands are about 3% of income and are only visible on the pause screen.

**Action.** Tie something to the grade (an S-only cosmetic track, first-S-per-realm rewards). Show errands on the start toast and as a HUD line. Give star-glass a second sink.

---

## 3. The run itself

### W1. The world does not ask for the movement kit — High

- The widest mandatory gap is 2.4–2.8 m. A plain jump covers about 4.8 m.
- Bridges average 16.5 m in every realm and the bot crosses at 5.1–5.2 m/s in every realm. Difficulty is flat; only counts and heights grow.
- Nothing anywhere needs a dive, a stomp, a triple jump or a climb. Wall kicks matter in one vault type. A slide has one ramp.

The controller has eight moves. The world uses run, jump and grab.

**Action.** Add optional move-specific lines that pay like vaults: glide courses through ring chains, stomp plates, climb walls, 6–9 m long-jump gaps, slide tunnels, wall-kick shafts between islands. Let later realms put a harder variant of the main bridge next to the safe one.

### W2. Maps repeat quickly — High

- One objective (touch the beacons, come home). One bridge type in two skins. Fourteen island set pieces. One enemy.
- Islands are rectangles on a 34 m grid, bridges are axis-aligned, every island has one structure in the middle and an empty rim. Every set piece has been seen by run 3 or 4.
- Realm identity is colour and counts. Hoarfrost's ice is three optional cache paths. Ferries average 0.7–1.4 a map.

**Action.** Give each realm one mechanic that is on the main route as an alternative, not a side dish: wind that pushes in Crown of Storms, ice with real slide in Hoarfrost, thermals as the main way up in Gilded Reach. Add two or three objective variants (carry a flame between beacons, a timed relay, a hunt). Break the grid: diagonal bridges, islands over islands, one large landmark per map.

### W3. Wisps are placed without regard to the player — Medium

56% of rim wisps patrol straight across a bridge mouth, and 42% sit on beacon islands. You land from a bridge onto a hazard you could not see. That is a cheap hit, and each costs four seconds.

**Action.** Keep beats clear of mouths by a few metres, or make them turn before the lane. Telegraph: a hum, a ground mark along the beat.

### W4. The hidden memory is not hidden — Low

In 72% of maps it is on the thermal's sky slab, which has a visible light beam. The rest are on two other fixed spots.

**Action.** Many more candidate spots (under islands, behind towers, at the end of move-specific lines); drop the beam or shorten it.

### W5. Objectives are touch-only — Low

Beacons light and vaults open on contact. The interaction is "arrive". A short hold, or a beat where the brazier catches, would give the moment weight and a window for a wisp to matter.

---

## 4. Onboarding

- **Menus first.** The first minute is: loading bar, a gift modal, a toast sending you to the banner. No jump has happened. At least twelve concepts are on screen before the first run (rank, two currencies, realms and pay, a daily with a mutator, four tabs, two banners, pity, motes, the Exchange).
- **Nothing is equipped for you.** The guaranteed four-star climber and any relics have to be found and put on by hand, with no prompt.
- **Rules never stated:** errands (pause screen only), the grade formula, that star-glass adds daylight, what "keep half" really keeps.
- **Traps:** the daily, with a mutator, is offered as a first run (a greedy first-timer on a Low Sun day gets home 5% of the time). The second realm opens after two or three runs.
- `save.tutorial` exists and is unused.

**Action.** Start a new save inside a short guided run on a fixed small map: move, jump, grab, wall kick, beacon, gate, home. Then one free call with the result auto-equipped. Hold the gift, the daily (until rank 3) and the second banner until they can be understood. Introduce one system per session, not twelve.

---

## 5. Presentation and fidelity

These are my own observations; the full visual review did not complete.

| # | Finding | Action |
| --- | --- | --- |
| A1 | **Animation is the weakest art.** The models ship with combat clips, so several moves borrow them: hanging and climbing are a frozen cheer, a slide is a sitting pose, dive and glide are the jump pose tilted by code. Nine climbers share one moveset. | Author or source a small traversal set (hang, shimmy, climb, slide, dive, glide, wall slide, land). This is the single biggest lift in perceived quality. |
| A2 | **Sound has never been heard.** It is all synthesised and was level-checked by measurement only. There is one music bed for every realm. | Listen on a phone speaker and headphones before anything else is tuned. Then: a motif per realm, a darker bed at dusk. |
| A3 | **HUD legibility depends on the sky.** The clock and marker labels are ivory text with a shadow, drawn straight over the scene. Over the white cloud sea at noon and the pink sky at dusk they lose contrast; the low-daylight clock turns rose on a rose sky. | Put the clock and pips on a small glass plate like every other chip. Use a colour for "low" that is not the sunset's. |
| A4 | **Scale of spectacle.** Everything is within 40 m and built from the same blocks. There is no vista, no giant thing, nothing moving in the distance. | One landmark per realm visible from everywhere; distant islands; birds, drifting debris. |
| A5 | **Feedback is thin at the two big moments.** Lighting a beacon and opening a vault are a particle burst and a toast. | A short camera move, a held beat, the world visibly changing (sky brightens, a bridge appears). |

What is strong: the shared look of models, masonry and sky; the day-to-night grade; the Starfall reveal; the card art rendered from the models; a consistent UI system.

---

## 6. Interface and accessibility (partial)

Measured on every screen at 390×844 and 375×667.

**Tap targets under 44 px** (Apple's minimum):

| Control | Size |
| --- | --- |
| Pause | 40×34 |
| Settings gear | 38×34 |
| Sheet close | 40×40 |
| Segmented sub-tabs | 111–116×36 |
| Settings switches and choices | 54×32, 59×32 |
| Deed claim | 75×40 |
| "All climbers" back | 152×40 |

Pause and the gear are also in the top corners, the worst reach in portrait.

**Text under 11.5 px:** tab labels 10.9, card tags 10.2 (34 of them on the Exchange), boon type labels 10.9, several captions 10.2–11.2. Much of it is letter-spaced capitals in a display face, which reads smaller still.

**Other findings**

- Marker types are told apart by colour alone (teal beacon, white vault, gold gate).
- The reveal's full-screen flash is not covered by the reduced-motion rule.
- Sheets and modals have no focus handling and no roles; icon buttons mostly have labels.
- A left-handed option is stored but has no toggle and no layout.
- The top bar stays tappable while a sheet is open, so the rank badge or gear swaps sheets underneath you.
- Eleven named things to learn: stardust, star-glass, starmotes, stars, levels, boons, flow, errands, deeds, the Path, memories.

**Action.** Raise every control to 44 px with a larger hit area than its drawing; move Pause where a thumb reaches or add a two-finger tap. Floor text at 12 px. Give markers shapes as well as colours. Gate the flash on reduced motion. Finish the visual review at three viewports plus landscape and desktop widths, and check the maskable icon's safe zone: none of that was done.

---

## 7. Technical

| Measure | Result | Reading |
| --- | --- | --- |
| Triangles per frame, shadow pass included | 95k–132k by realm | Fine on recent iPhones, unknown on older ones |
| Draw calls per frame | 60–122 by realm | The last realm doubles the first; each prop is its own call |
| GPU geometries and textures after 9 runs | Back to baseline (167 / 81) | No GPU leak |
| Texture memory | 15 atlases at 1024², about 84 MB with mips | The atlases are flat colour ramps; 256² would look the same at about 5 MB |
| Download | 3.8 MB uncompressed; roughly 2 MB over the wire (estimate) | Acceptable |
| Controller cost | 12 µs a step on the largest map | Negligible |
| World build | 145 ms for the largest map (desktop CPU, software GL) | A visible hitch on a phone at run start |
| Card art | 34 renders at boot, synchronously | Blocks the first frame; could be lazy or cached |

**Findings**

- **T1. Performance on a device is unknown** and the fallback is weak: it only lowers resolution, only below about 33 fps, and never touches shadows. A steady 40 fps never triggers it. *Action:* profile on the oldest phone you care about; add quality tiers (shadow map size and on/off, cloud puff count, sky shader octaves) and pick one at boot from a short benchmark.
- **T2. No automated test touches the run.** Thermals, rings, wisps, ferries, crumbling stones, flow, boons, errands, the camera and input all live in `game.js`, which only runs in a browser. B1 would have been caught by one headless check. *Action:* a small browser smoke suite in CI (boot, one run to the tally, one call, sheet round-trip, the B1 assertion), and move the pure rules of `things()` somewhere Node can test.
- **T3. Saves live only in `localStorage`.** No export, no backup; a cleared site or a new phone starts over. *Action:* export and import as a code or file.
- **T4. Never deployed.** The Pages workflow triggers on two branch names that do not exist on the remote.
- **T5. Downsize the atlases** to 256² in the asset pipeline (and commit the pipeline script, which currently lives only in a scratch directory).

---

## 8. What works and should be protected

- One visual world, held consistently across models, masonry, sky, UI and card art.
- Every bridge is crossable both ways with the starting kit (14,634 crossings, 0 failures), and spring-fed beacons and slabs are reachable (446 of 446).
- Rings are well placed: 99% can be snatched with a plain jump.
- Nothing is sold, nothing is timed, pity is a visible countdown, the gift waits for you, and the first call is always a climber.
- The Exchange as a pick-what-you-want backstop.
- The beacon multiplier makes "light them all" the right play.
- Runs last two and a half to six and a half minutes.
- The boon draft pauses the clock, and first-encounter hints are short.
- The first realm's tension for a new player.
- No GPU leak across runs; deterministic maps; small, dependency-free code.

---

## Action items

Effort: S is hours, M is a day or two, L is several days.

### Now: before anyone else plays it

| # | Action | From | Effort |
| --- | --- | --- | --- |
| 1 | Deploy it and play it on a real iPhone. Listen to it. Write down what feels wrong before trusting anything else in this list. | T4, A2 | S |
| 2 | Clear the camera view offset at run start. | B1 | S |
| 3 | Fix the pillar and islet vault gating; add both exploits to `tests/vaults.js`. | B2, B3 | S |
| 4 | Stop the daily's pay multiplier applying on replays. | B4 | S |
| 5 | Remove the daylight clamp or show true gains; make the nightfall copy true. | B5, B6 | S |
| 6 | Fix the "+1 air jump" no-op and the "three stars" nudge; disable the hidden Pause hit area. | B7, B8, B9 | S |
| 7 | Handle WebGL context loss. | B11 | M |
| 8 | Finish the two reviews that did not complete: a line-by-line correctness read of `game.js`, `ui.js`, `data.js`, and the visual and accessibility pass at three viewports. | Method | M |

### Next: make the numbers mean something

| # | Action | From | Effort |
| --- | --- | --- | --- |
| 9 | Rebalance income to 50–120 calls an hour: flatten realm pay, normalise the beacon bonus, cap stardust bonuses. Re-run the simulation and replace the pacing test with it. | D1, B13 | M |
| 10 | Tighten daylight from the second realm to about 0.75 of the competent route time; pay for daylight left. | D3 | S |
| 11 | Limit move boons to one per run, drawn from moves the roster knows; give each climber a signature a boon cannot grant. | D4 | M |
| 12 | Make flow, five-star relics and auras pay; make Gilded hands forward-only. | D5 | S |
| 13 | Remove maxed three-stars from the pool; give the ten-call a perk; publish effective rates. | D6 | S |
| 14 | Keep wisp beats off bridge mouths and telegraph them. | W3 | S |
| 15 | Raise tap targets to 44 px, floor text at 12 px, plate the clock, shape-code markers. | §6, A3 | M |
| 16 | Guided first run; auto-equip the first pull; hold the gift, daily and second banner until later. | §4 | M |
| 17 | Browser smoke tests in CI. | T2 | M |
| 18 | Quality tiers chosen at boot; downsize atlases; lazy card art; typed arrays in the geometry builder. | T1, T5, B10 | M |
| 19 | Service worker: revalidate assets, verify the cache list, surface install failure. | B12 | S |

### Later: make it a game people stay in

| # | Action | From | Effort |
| --- | --- | --- | --- |
| 20 | Move-specific optional lines in every realm that pay like vaults. | W1 | L |
| 21 | One real mechanic per realm on the main route; two or three objective variants; break the grid. | W2 | L |
| 22 | Endgame: stackable mutators for pay, personal bests per realm and daily seed, a repeating Path, sinks for stardust and star-glass. | D2, D7 | L |
| 23 | A traversal animation set. | A1 | L |
| 24 | Music per realm; weight at the beacon and vault moments; a landmark per realm. | A2, A4, A5 | L |
| 25 | Widen the roster and relic pool. | D6 | L |
| 26 | Save export and import; left-handed layout; reduced-motion and screen-reader pass. | T3, §6 | M |
| 27 | More memory spots, properly hidden. | W4 | S |

---

## Appendix: key numbers

**Hours to milestones (median)**

| Milestone | Typical | Novice | Expert |
| --- | --- | --- | --- |
| First five-star | 0.1 h | 0.1 h | 0.1 h |
| All 9 climbers | 0.7 h | 1.0 h | 0.4 h |
| All 25 relics | 1.1 h | 1.9 h | 0.6 h |
| Everything maxed | 1.9 h | 4.1 h | 1.3 h |
| Last realm open (rank 10) | 1.1 h | 2.2 h | 0.7 h |
| Rank cap (30) | 3.8 h | 10.2 h | 2.8 h |

**Calls per hour by realm**

| Profile | Dawn Shoals | Gilded Reach | Hoarfrost | Crown of Storms | Hollow Star |
| --- | --- | --- | --- | --- | --- |
| Novice, no gear | 40 | 46 | 53 | 48 | 76 |
| Competent, no gear | 89 | 133 | 161 | 215 | 311 |
| Competent, best gear | 164 | 261 | 330 | 451 | 671 |
| Expert, best gear | 223 | 358 | 453 | 635 | 925 |

**Maps**

| | Dawn Shoals | Gilded Reach | Hoarfrost | Crown of Storms | Hollow Star |
| --- | --- | --- | --- | --- | --- |
| Islands | 8 | 10 | 11 | 13 | 15 |
| Beacons | 3 | 4 | 4 | 5 | 6 |
| Vaults including caches | 3 | 4 | 6 | 6 | 8 |
| Star-glass | 93 | 122 | 130 | 145 | 174 |
| Wisps | 0 | 2.7 | 5.8 | 9.3 | 11.4 |
| Triangles per frame | 102k | 100k | 95k | 104k | 132k |
| Draw calls per frame | 60 | 63 | 85 | 88 | 122 |

**Assumptions behind the simulations.** Skill is modelled as time relative to the bot (novice 2.2×, competent 1.4×, expert 1.1×), share of vaults attempted (30% / 85% / 100%), and falls per run. Island running at 6.3 m/s, 6 s per beacon structure, 7 s per vault, 25 s of menus per run. Players always choose the highest realm and spend as soon as they can. If real people are twice as slow as modelled, every hour figure doubles and the conclusions hold.
