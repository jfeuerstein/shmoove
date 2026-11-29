/* Shmoove — what there is to collect and the rules around it: climbers, relics and their families, the two banners,
   the exchange, the Path, errands, the daily expedition, deeds, lore, the save.
   Pure logic, no DOM. Runs in Node (tests/gacha.js). */
(function (root) {
  'use strict';

  /* ---------------- effects ----------------
     A climber's kit, their stars, a companion's aura, every relic and every family bonus are lists of small effects.
     build() folds them into the controller config (cfg.m, cfg.t) and the run modifiers (R). */
  var MOVE_TEXT = {
    slide: ['Slide & long jump', 'Crouch while running to slide. Jump out of a slide to fly low and far.'],
    dive: ['Dive', 'Lunge forward in the air or off the ground. Land in a belly slide.'],
    glide: ['Glide', 'Press Jump in the air and keep holding to float and steer.'],
    airJump: ['Air jump', 'Jump again in mid-air.'],
    stomp: ['Stomp bounce', 'Crouch in the air to drop. Jump as you land to bounce four metres.'],
    chain: ['Triple jump', 'Jump again the instant you land, while moving. The third goes highest.'],
    highJump: ['High jump', 'Stand still, hold Crouch, then Jump: half again as high.'],
    climb: ['Wall climb', 'Push into a wall you are sliding on to climb it while your grip lasts.']
  };
  var STAT_TEXT = {
    pips: function (v) { return '+' + v + ' air jump'; },
    run: function (v) { return '+' + pct(v) + ' run speed'; },
    jump: function (v) { return '+' + pct(v) + ' jump height'; },
    day: function (v) { return '+' + num(v) + ' s of daylight'; },
    dust: function (v) { return '+' + pct(v) + ' stardust'; },
    magnet: function (v) { return 'Star-glass flies to you from ' + pct(v) + ' further'; },
    glassTime: function (v) { return '+' + num(v) + ' s per star-glass'; },
    beaconTime: function (v) { return '+' + num(v) + ' s per beacon'; },
    fallCost: function (v) { return 'Falls cost ' + num(-v) + ' s less'; },
    saves: function (v) { return 'First ' + (v > 1 ? v + ' falls each run cost nothing' : 'fall each run costs nothing'); },
    glideSink: function (v) { return 'Glide sinks ' + pct(-v / 2.5) + ' slower'; },
    air: function (v) { return '+' + pct(v) + ' air control'; },
    grip: function (v) { return 'Slide down walls ' + pct(v) + ' slower'; },
    vault: function (v) { return 'Vaults pay ' + pct(v) + ' more'; },
    coyote: function (v) { return 'Longer grace at ledge edges'; },
    diveBoost: function (v) { return 'Dives carry ' + pct(v / 3) + ' further'; },
    ringTime: function (v) { return '+' + num(v) + ' s per boost ring'; },
    wispPay: function (v) { return 'Wisps pay ' + pct(v) + ' more'; },
    wispGuard: function (v) { return 'First ' + (v > 1 ? v + ' wisp stings each run cost nothing' : 'wisp sting each run costs nothing'); },
    flowGain: function (v) { return 'Flow builds ' + pct(v) + ' faster'; },
    flowHold: function (v) { return 'Flow lasts ' + pct(v) + ' longer'; },
    // what a climber is for: these only come from who is leading, never from a boon
    beaconPay: function (v) { return 'Beacons pay ' + pct(v) + ' more stardust'; },
    errandPay: function (v) { return 'Errands pay ' + pct(v) + ' more'; },
    duskPay: function (v) { return 'Daylight left at the gate pays ' + (v >= 1 ? 'double' : pct(v) + ' more'); },
    glassPay: function (v) { return 'Star-glass pays ' + pct(v) + ' more stardust'; },
    ringPay: function (v) { return 'Boost rings pay ' + pct(v) + ' more'; },
    flowPay: function (v) { return 'Star-glass taken in flow counts ' + pct(v) + ' more again'; }
  };
  function pct(v) { return Math.round(v * 100) + '%'; }
  function num(v) { return (Math.round(v * 10) / 10).toString(); }
  function fxText(fx) { if (fx.move) return MOVE_TEXT[fx.move][0]; for (var k in fx) if (STAT_TEXT[k]) return STAT_TEXT[k](fx[k]); return ''; }

  /* ---------------- climbers ---------------- `aura` is what they lend when they come along as the companion */
  var CLIMBERS = [
    { id: 'pip', model: 'sminion', rarity: 3, name: 'Pip', title: 'The Lamplighter', tint: '#f2b45a',
      line: 'Lit the lamps of the lower stair for three hundred years. Nobody told him the stair had fallen.',
      kit: [{ magnet: 0.6 }, { coyote: 0.05 }, { beaconPay: 0.3 }], aura: { beaconTime: 3 },
      stars: [{ day: 6 }, { run: 0.04 }, { move: 'slide' }, { glassTime: 0.1 }, { move: 'airJump' }] },
    { id: 'kestrel', model: 'rogue', rarity: 4, name: 'Kestrel', title: 'Roof-runner', tint: '#3fbf7f',
      line: 'She has never once taken the stairs.',
      kit: [{ move: 'dive' }, { move: 'slide' }, { ringPay: 1.5 }], aura: { flowGain: 0.15 },
      stars: [{ diveBoost: 1 }, { run: 0.04 }, { air: 0.15 }, { dust: 0.08 }, { move: 'airJump' }] },
    { id: 'wren', model: 'hood', rarity: 4, name: 'Wren', title: 'Night Courier', tint: '#22c58b',
      line: 'Carries letters between islands that no longer have anyone to read them.',
      kit: [{ move: 'slide' }, { move: 'chain' }, { errandPay: 0.5 }], aura: { run: 0.03 },
      stars: [{ run: 0.04 }, { jump: 0.05 }, { coyote: 0.05 }, { day: 8 }, { move: 'dive' }] },
    { id: 'bram', model: 'barb', rarity: 4, name: 'Bram', title: 'Bear of the Stair', tint: '#6fa8dc',
      line: 'Does not climb the ruin so much as argue with it.',
      kit: [{ move: 'stomp' }, { move: 'highJump' }, { vault: 0.25 }], aura: { fallCost: -2 },
      stars: [{ jump: 0.05 }, { fallCost: -2 }, { vault: 0.2 }, { jump: 0.05 }, { move: 'chain' }] },
    { id: 'garrick', model: 'swar', rarity: 4, name: 'Garrick', title: 'The Old Guard', tint: '#c8552f',
      line: 'Still holds the wall. The wall is mostly gone. He holds what is left.',
      kit: [{ move: 'climb' }, { pips: 1 }, { wispPay: 0.75 }], aura: { wispGuard: 1 },
      stars: [{ pips: 1 }, { grip: 0.3 }, { beaconTime: 4 }, { pips: 1 }, { move: 'stomp' }] },
    { id: 'tatter', model: 'srogue', rarity: 4, name: 'Tatter', title: 'Gravecloak', tint: '#b8324e',
      line: 'Light enough that the wind forgets to drop him.',
      kit: [{ move: 'airJump' }, { pips: 1 }, { grip: 0.3 }, { glassPay: 0.25 }], aura: { magnet: 0.4 },
      stars: [{ air: 0.15 }, { magnet: 0.4 }, { pips: 1 }, { glassTime: 0.1 }, { move: 'glide' }] },
    { id: 'seraphine', model: 'mage', rarity: 5, name: 'Seraphine', title: 'Star-Reader', tint: '#8f7bff',
      line: 'Reads the sky like a letter addressed to her. She says it is good news.',
      kit: [{ move: 'glide' }, { move: 'airJump' }, { duskPay: 1 }], aura: { ringTime: 0.5 },
      stars: [{ glideSink: -0.5 }, { day: 10 }, { pips: 1 }, { glideSink: -0.5 }, { move: 'dive' }] },
    { id: 'aurelian', model: 'knight', rarity: 5, name: 'Aurelian', title: 'Dawn Warden', tint: '#ffcf4a',
      line: 'Swore to keep the first light. Has not been late for a sunrise since.',
      kit: [{ move: 'stomp' }, { move: 'highJump' }, { move: 'chain' }, { jump: 0.08 }, { beaconPay: 0.2 }], aura: { saves: 1 },
      stars: [{ saves: 1 }, { jump: 0.06 }, { move: 'slide' }, { beaconTime: 6 }, { move: 'airJump' }] },
    { id: 'nyx', model: 'smage', rarity: 5, name: 'Nyx', title: 'Hollow Oracle', tint: '#e0447c',
      line: 'Saw how it all ends. Was mostly struck by how far you could jump there.',
      kit: [{ move: 'airJump' }, { pips: 1 }, { move: 'dive' }, { dust: 0.1 }], aura: { flowHold: 0.25 },
      stars: [{ air: 0.2 }, { pips: 1 }, { dust: 0.12 }, { diveBoost: 1.5 }, { move: 'glide' }] }
  ];

  /* ---------------- relics ---------------- each level adds `per` on top of `fx`; `set` is the family it belongs to */
  var RELICS = [
    { id: 'codex', set: 'gale', prop: 'spellbook_open', rarity: 5, name: 'Codex of Falling Stars', line: 'Every page is a sky that has already happened.', fx: [{ move: 'glide' }], per: { glideSink: -0.2 } },
    { id: 'dawnblade', set: 'stone', prop: 'sword_2handed_color', rarity: 5, name: 'Dawnblade', line: 'It only ever points down.', fx: [{ move: 'stomp' }, { jump: 0.04 }], per: { jump: 0.02 } },
    { id: 'aegis', set: 'lamp', prop: 'shield_badge_color', rarity: 5, name: 'Aegis of First Light', line: 'The cloud sea gives back what it is shown.', fx: [{ saves: 1 }, { fallCost: -2 }], per: { fallCost: -1 } },
    { id: 'zephyr', set: 'gale', prop: 'staff', rarity: 5, name: 'Zephyr Staff', line: 'Lean on it and the air leans back.', fx: [{ move: 'airJump' }, { pips: 1 }], per: { air: 0.06 } },
    { id: 'tidecaller', set: 'tide', prop: 'Skeleton_Staff', rarity: 5, name: 'Tidecaller', line: 'Knock twice on the cloud sea. It comes when called, and it brings your stride with it.', fx: [{ flowGain: 0.35 }, { flowHold: 0.35 }, { flowPay: 0.5 }], per: { flowGain: 0.05 } },
    { id: 'piton', set: 'stone', prop: 'dagger', rarity: 4, name: 'Wall Piton', line: 'Any wall is a ladder if you are rude enough.', fx: [{ move: 'climb' }, { pips: 1 }], per: { grip: 0.1 } },
    { id: 'quiver', set: 'gale', prop: 'quiver', rarity: 4, name: 'Gale Quiver', line: 'Empty. You are the arrow.', fx: [{ move: 'dive' }], per: { diveBoost: 0.4 } },
    { id: 'windlass', set: 'tide', prop: 'crossbow_1handed', rarity: 4, name: 'Windlass', line: 'Wound tight and waiting for a run-up.', fx: [{ move: 'slide' }], per: { run: 0.01 } },
    { id: 'crest', set: 'stone', prop: 'Skeleton_Shield_Large_A', rarity: 4, name: 'Gravewarden’s Crest', line: 'Three knocks, and the stair lets you by.', fx: [{ move: 'chain' }], per: { jump: 0.01 } },
    { id: 'wand', set: 'lamp', prop: 'wand', rarity: 4, name: 'Kindling Wand', line: 'Beacons remember being lit by it.', fx: [{ beaconTime: 6 }], per: { beaconTime: 1.5 } },
    { id: 'vaultkey', set: 'stone', prop: 'key', rarity: 4, name: 'Vault Key', line: 'Fits nothing. Opens everything a little wider.', fx: [{ vault: 0.4 }], per: { vault: 0.1 } },
    { id: 'sunmead', set: 'lamp', prop: 'mug_full', rarity: 4, name: 'Sunmead', line: 'Brewed at noon. Tastes like being early.', fx: [{ run: 0.06 }], per: { run: 0.01 } },
    { id: 'fare', set: 'tide', prop: 'coin_stack_large', rarity: 4, name: 'Ferryman’s Fare', line: 'The wisps take coin. They also give change.', fx: [{ wispPay: 0.5 }], per: { wispPay: 0.12 } },
    { id: 'wispward', set: 'tide', prop: 'shield_round_color', rarity: 4, name: 'Wispward', line: 'Painted with a face the weather is afraid of.', fx: [{ wispGuard: 1 }, { wispPay: 0.1 }], per: { wispPay: 0.05 } },
    { id: 'standard', set: 'tide', prop: 'banner_shield_yellow', rarity: 4, name: 'Ringwright’s Standard', line: 'Hung at the finish of a race nobody is left to lose.', fx: [{ ringTime: 1 }], per: { ringTime: 0.25 } },
    { id: 'candle', set: 'lamp', prop: 'candle_lit', rarity: 3, name: 'Vigil Candle', line: 'Burns exactly as long as you need, then a little longer.', fx: [{ day: 6 }], per: { day: 2 } },
    { id: 'tithe', set: 'tide', prop: 'coin_stack_medium', rarity: 3, name: 'Pilgrim’s Tithe', line: 'Leave one. Take two.', fx: [{ dust: 0.06 }], per: { dust: 0.02 } },
    { id: 'tonic', set: 'gale', prop: 'bottle_A_labeled_green', rarity: 3, name: 'Bottled Updraft', line: 'Shake before leaping.', fx: [{ jump: 0.03 }], per: { jump: 0.01 } },
    { id: 'torch', set: 'lamp', prop: 'torch_lit', rarity: 3, name: 'Lamplighter’s Torch', line: 'Star-glass leans toward it.', fx: [{ magnet: 0.5 }], per: { magnet: 0.15 } },
    { id: 'fletch', set: 'gale', prop: 'arrow_bundle', rarity: 3, name: 'Fletcher’s Bundle', line: 'For changing your mind in mid-air.', fx: [{ air: 0.1 }], per: { air: 0.03 } },
    { id: 'keyring', set: 'lamp', prop: 'keyring', rarity: 3, name: 'Ring of Small Hours', line: 'Each key opens one more moment of evening.', fx: [{ glassTime: 0.12 }], per: { glassTime: 0.03 } },
    { id: 'supper', set: 'stone', prop: 'plate_food_A', rarity: 3, name: 'Pilgrim’s Supper', line: 'Falling is easier on a full stomach.', fx: [{ fallCost: -2 }], per: { fallCost: -0.5 } },
    { id: 'feather', set: 'stone', prop: 'bottle_C_green', rarity: 3, name: 'Feather Tonic', line: 'One sip and walls let go of you gently.', fx: [{ grip: 0.25 }, { coyote: 0.03 }], per: { grip: 0.05 } },
    { id: 'draught', set: 'tide', prop: 'bottle_B_brown', rarity: 3, name: 'Stormglass Draught', line: 'Tastes of the minute before rain. Do not sip it; keep moving.', fx: [{ flowGain: 0.15 }], per: { flowGain: 0.04 } },
    { id: 'threader', set: 'gale', prop: 'Skeleton_Crossbow', rarity: 3, name: 'Ring-Threader', line: 'Strung for a target with a hole in the middle.', fx: [{ ringTime: 0.5 }], per: { ringTime: 0.15 } }
  ];
  /* Four families. Carry two of one for `two`; carry three and `three` joins it. */
  var SETS = [
    { id: 'gale', name: 'Gale', line: 'Things the wind kept.', two: [{ air: 0.12 }], three: [{ move: 'airJump' }, { pips: 1 }] },
    { id: 'lamp', name: 'Lamplight', line: 'The lamplighters’ own.', two: [{ day: 8 }], three: [{ beaconTime: 6 }, { glassTime: 0.1 }] },
    { id: 'stone', name: 'Keystone', line: 'Cut from the stair itself.', two: [{ fallCost: -2 }], three: [{ saves: 1 }, { vault: 0.3 }] },
    { id: 'tide', name: 'Cloudtide', line: 'Washed up by the cloud sea.', two: [{ flowGain: 0.15 }], three: [{ wispGuard: 1 }, { dust: 0.1 }] }
  ];
  var byId = {}, setById = {};
  CLIMBERS.forEach(function (c) { c.type = 'climber'; byId[c.id] = c; });
  RELICS.forEach(function (r) { r.type = 'relic'; byId[r.id] = r; });
  SETS.forEach(function (s) { setById[s.id] = s; });

  // Pay rises gently with the realm: the bigger maps already hold more to bring home. Daylight after the first realm is
  // cut close to what the beacons alone need, so a full clear with vaults wants gear, boons or a good line.
  var REALMS = [
    { id: 0, name: 'Dawn Shoals', rank: 1, mul: 1, day: 150, theme: 'dawn', line: 'Small islands and calm air. A good place to learn to fall.' },
    { id: 1, name: 'Gilded Reach', rank: 4, mul: 1.1, day: 115, theme: 'gilded', line: 'Warm sandstone and rising air. The rings are there to be flown through.' },
    { id: 2, name: 'Hoarfrost Stair', rank: 7, mul: 1.2, day: 120, theme: 'frost', line: 'Pale ice that holds exactly one footstep. The wisps like the cold.' },
    { id: 3, name: 'Crown of Storms', rank: 11, mul: 1.3, day: 140, theme: 'storm', line: 'Dark slate, ferries that do not wait, and more wisps than is polite.' },
    { id: 4, name: 'The Hollow Star', rank: 16, mul: 1.4, day: 150, theme: 'hollow', line: 'Obsidian and gold. Everything the stair ever threw at anyone, all at once.' }
  ];


  var DUST_CAP = 0.4;                                          // all the +stardust a kit can stack
  var COST = 100, MAX_STARS = 5, MAX_RELIC = 5, MAX_LEVEL = 10, SLOTS = 3, HARD_PITY = 50, SOFT_PITY = 36, MAX_RANK = 30;
  var KEY = 'shmoove-save-v1';

  /* ---------------- lore ---------------- one entry per memory found, in this order */
  var LORE = [
    { id: 'stair', title: 'The stair', text: 'It went from the sea to the stars, one step for every prayer. People climbed it to ask for things. Mostly they asked for the climb to be shorter.' },
    { id: 'fall', title: 'The night it fell', text: 'Nobody saw the stair fall. Everyone agrees it was at night, and that the noise went on until morning. The pieces are still deciding where to land.' },
    { id: 'sea', title: 'The cloud sea', text: 'There was a real sea once, with fish in it. The clouds came down to see what had happened and never left. It gives back whoever falls in, which nobody has asked it to explain.' },
    { id: 'guild', title: 'The lamplighters', text: 'The guild lit one lamp on every landing, every dusk, from the bottom up. A lamplighter who reached the top would have been an old man. None did. That was not the point.' },
    { id: 'pip', title: 'The smallest lamplighter', text: 'Pip was the least of the guild and was given the lowest lamps. He has lit them every evening since. He thinks the others are running late.' },
    { id: 'beacons', title: 'Beacons', text: 'A beacon is a lamp that got ambitious. Light one and the evening backs off a little. The lamplighters called this cheating, and did it constantly.' },
    { id: 'glass', title: 'Star-glass', text: 'When a star falls, not all of it arrives. The splinters are star-glass. Hold a piece to your ear and you can hear something very far away, not minding.' },
    { id: 'gate', title: 'The gates', text: 'Every expedition starts at a gate and, on a good day, ends at the same one. The gates were the landings of the stair. They still think they are, and send you home out of habit.' },
    { id: 'vaults', title: 'Vaults', text: 'The keepers of the stair locked their best things in high places and left no keys, reasoning that anyone who could get up there deserved them. It has held up better than most law.' },
    { id: 'relics', title: 'What the climbers carried', text: 'Relics are things carried up the stair by people who did not come down. Each kept one habit of its owner. Carry three that belonged to friends and they start finishing each other’s work.' },
    { id: 'kestrel', title: 'A map of jumps', text: 'Kestrel grew up on the roofs of a city that is now eleven islands. She keeps a map of it. The map is a list of jumps, and she has crossed off none of them.' },
    { id: 'rings', title: 'The rings', text: 'The roof-runners hung the rings for racing. Thread one and the sky gives you a push, the way a crowd would. There is no crowd. The push is real.' },
    { id: 'thermals', title: 'Warm air', text: 'The Gilded Reach is warm because the sun set there last on the day the stair fell, and some of it stayed. Air rises off the stone. Step into it and so do you.' },
    { id: 'wren', title: 'Four hundred letters', text: 'The courier’s bag holds four hundred letters and not one address that still exists. Wren delivers them anyway, to the nearest island. Some of them get answers.' },
    { id: 'flow', title: 'The runners’ word', text: 'The roof-runners had a word for when the running starts doing itself. It does not translate. The nearest thing is: do not stop to think about it.' },
    { id: 'bram', title: 'The mason', text: 'Bram laid a good part of the lower stair and takes its condition personally. When he stamps on a stone he is not angry. He is checking the work.' },
    { id: 'garrick', title: 'Standing orders', text: 'The Old Guard was posted to the wall with orders to let nobody up without a reason. The order was never withdrawn. These days he accepts “I felt like it”.' },
    { id: 'frost', title: 'One footstep', text: 'Ice on the Hoarfrost Stair remembers one footstep and then gives up. The lamplighters crossed it at a run, singing, so as not to think about it.' },
    { id: 'wisps', title: 'Wisps', text: 'A wisp is a small weather with opinions. They gather where the stair is coldest and resent being walked through. Landing on one settles the argument in your favour.' },
    { id: 'tatter', title: 'A good cloak', text: 'Tatter was buried on the ninth landing in a good cloak. The landing fell; the cloak caught the wind. He has not yet found a reason to lie back down.' },
    { id: 'ferries', title: 'The ferries', text: 'The slabs that drift across the Crown of Storms were a ferry service. The ferrymen are gone and the ferries keep to the timetable. They do not wait. They never did.' },
    { id: 'seraphine', title: 'Read it again', text: 'Seraphine read the stars for the court at the top of the stair, and was often asked to read them differently. She says they have been much clearer since.' },
    { id: 'aurelian', title: 'The warden’s oath', text: 'The Dawn Warden swore to see the first light safely up the stair each morning. With the stair gone he walks it up himself, island by island. It has not been late.' },
    { id: 'nyx', title: 'What Nyx saw', text: 'Nyx looked into the Hollow Star and saw the end of everything. She came back cheerful. She will not say what she saw, only that it is worth being in good shape for.' },
    { id: 'hollow', title: 'The Hollow Star', text: 'At the top of the stair there was a star you could walk into. It is hollow because something left. The stair was built to ask it to come back.' },
    { id: 'light', title: 'What the lamps were for', text: 'The lamps were never for seeing by. They were so that whatever left the star could find its way down again. One evening, by your hand or another’s, it will.' }
  ];

  /* ---------------- save ---------------- */
  function fresh() {
    return { v: 2, dust: 300, glass: 0, motes: 0, xp: 0, climbers: { pip: { stars: 0, lv: 1 } }, relics: {}, active: 'pip', buddy: null, slots: [null, null, null],
      pity: { starfall: { pity5: 0, pity4: 0 }, reliquary: { pity5: 0, pity4: 0 } }, pulls: 0, realm: 0, tutorial: 0, mute: false,
      opt: { haptics: true, sens: 1, invertY: false, lefty: false },
      path: 1, picks: [], trails: {}, trail: null, lore: 0, ascent: {}, gift: { day: '', n: 0 }, dx: { day: '', done: false, best: 0 },
      stats: { runs: 0, extracts: 0, beacons: 0, vaults: 0, glass: 0, falls: 0, vk: {}, perfect: {}, best: 0, clean: 0, early: 0,
        wisps: 0, rings: 0, memories: 0, flows: 0, errands: 0, dailies: 0, trades: 0, buddy: 0, grades: {}, bg: {}, sets: {}, asc: {}, haul: {} },
      claimed: {}, daily: { day: '', prog: {}, claimed: {} }, seen: {} };
  }
  function oldRank(xp) { var r = 1, need = 250; while (xp >= need && r < 30) { xp -= need; r++; need = 250 + (r - 1) * 120; } return { rank: r, into: xp, need: need }; }
  function migrate(s) {
    var f = fresh(), k;
    if (!(s.v >= 2)) {                                          // a save from before the second banner, the Path and the new realms
      if (s.pity5 != null || s.pity4 != null) s.pity.starfall = { pity5: s.pity5 || 0, pity4: s.pity4 || 0 };
      delete s.pity5; delete s.pity4;
      var o = oldRank(s.xp || 0), base = 0; for (k = 1; k < o.rank; k++) base += rankNeed(k);   // keep the rank they had earned
      s.xp = base + Math.floor(o.into / o.need * rankNeed(o.rank));
      if (s.stats && s.stats.perfect && s.stats.perfect[2]) { s.stats.perfect[3] = s.stats.perfect[2]; delete s.stats.perfect[2]; }   // the Crown of Storms moved up two places
      if (s.claimed && s.claimed['m-pf2']) { s.claimed['m-pf3'] = 1; delete s.claimed['m-pf2']; }
      if (s.realm === 2) s.realm = 3;
      if (REALMS[s.realm] && REALMS[s.realm].rank > rankOf(s.xp).rank) s.realm = topRealm(s);   // and it opens a rank later than it did
      s.v = 2;
    }
    for (k in f.stats) if (s.stats[k] == null) s.stats[k] = f.stats[k];
    for (k in f.opt) if (s.opt[k] == null) s.opt[k] = f.opt[k];
    for (k in f.pity) if (!s.pity[k]) s.pity[k] = f.pity[k];
    if (!s.climbers[s.active]) s.active = 'pip';
    if (s.buddy && (!s.climbers[s.buddy] || s.buddy === s.active)) s.buddy = null;
    if (!(s.realm >= 0 && s.realm < REALMS.length)) s.realm = 0;
    if (REALMS[s.realm].rank > rankOf(s.xp).rank) s.realm = topRealm(s);
    return s;
  }
  function load(store) {
    var s = fresh();
    try { var raw = store && store.getItem(KEY); if (raw) { var o = JSON.parse(raw); for (var k in o) if (o[k] != null) s[k] = o[k]; migrate(s); } } catch (e) { s = fresh(); /* a broken save starts over */ }
    return s;
  }
  function persist(store, s) { try { if (store) store.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }
  function reset(s) { var f = fresh(), k; for (k in s) delete s[k]; for (k in f) s[k] = f[k]; return s; }   // in place: game.js and ui.js hold the same object

  /* ---------------- rank ---------------- xp is the stardust brought home from expeditions */
  var RANK_NEED = [175, 245, 630, 980, 1610, 2170, 2800, 3290, 3710];
  function rankNeed(r) { return RANK_NEED[r - 1] || 3920 + (r - 10) * 280; }
  function rankOf(xp) { var r = 1, need = rankNeed(1); while (xp >= need && r < MAX_RANK) { xp -= need; r++; need = rankNeed(r); } return { rank: r, into: r >= MAX_RANK ? Math.min(xp, need) : xp, need: need }; }

  /* ---------------- kit ---------------- */
  function carried(save, slots) { var seen = {}; return (slots || save.slots).filter(function (rid) { if (!rid || !save.relics[rid] || !byId[rid] || seen[rid]) return false; seen[rid] = 1; return true; }); }
  function setsOf(save, slots) {
    var n = {}; carried(save, slots).forEach(function (rid) { var s = byId[rid].set; n[s] = (n[s] || 0) + 1; });
    return SETS.map(function (s) { return { id: s.id, name: s.name, line: s.line, n: n[s.id] || 0, two: s.two, three: s.three }; });
  }
  function effectsOf(save, cid, slots, buddy) {
    var c = byId[cid], own = save.climbers[cid] || { stars: 0, lv: 1 }, out = [], i;
    c.kit.forEach(function (f) { out.push(f); });
    for (i = 0; i < Math.min(own.stars, c.stars.length); i++) out.push(c.stars[i]);
    if (own.lv > 1) { out.push({ day: (own.lv - 1) * 2 }); out.push({ dust: (own.lv - 1) * 0.02 }); }
    carried(save, slots).forEach(function (rid) {
      var rl = byId[rid], lv = save.relics[rid].lv;
      rl.fx.forEach(function (f) { out.push(f); });
      if (lv > 1) { var p = {}; for (var k in rl.per) p[k] = rl.per[k] * (lv - 1); out.push(p); }
    });
    setsOf(save, slots).forEach(function (s) { if (s.n >= 2) s.two.forEach(function (f) { out.push(f); }); if (s.n >= 3) s.three.forEach(function (f) { out.push(f); }); });
    if (buddy === undefined) buddy = save.buddy;
    if (buddy && buddy !== cid && save.climbers[buddy] && byId[buddy]) out.push(byId[buddy].aura);
    return out;
  }
  function build(save, Sim, cid, slots, buddy) {
    var m = {}, t = {}, k, R = { day: 0, dust: 0, magnet: 1, glassTime: 0.5, beaconTime: 22, fallCost: 9, saves: 0, vault: 0, ringTime: 1.5, wispPay: 0, wispGuard: 0, flowGain: 1, flowHold: 1, beaconPay: 0, errandPay: 0, duskPay: 0, glassPay: 0, ringPay: 0, flowPay: 0, moves: [] };
    for (k in Sim.DEFAULT_M) m[k] = false; m.ledge = true; m.wallKick = true; m.slope = true;
    for (k in Sim.DEFAULT_T) t[k] = Sim.DEFAULT_T[k]; t.pips = 0;
    var run = 1, jump = 1;
    effectsOf(save, cid || save.active, slots, buddy).forEach(function (f) {
      if (f.move) { if (f.move === 'slide') { m.slide = true; m.longJump = true; } else m[f.move] = true; if (R.moves.indexOf(f.move) < 0) R.moves.push(f.move); }
      if (f.pips) t.pips += f.pips;
      if (f.run) run += f.run; if (f.jump) jump += f.jump;
      if (f.day) R.day += f.day; if (f.dust) R.dust += f.dust; if (f.magnet) R.magnet += f.magnet;
      if (f.glassTime) R.glassTime += f.glassTime; if (f.beaconTime) R.beaconTime += f.beaconTime;
      if (f.fallCost) R.fallCost += f.fallCost; if (f.saves) R.saves += f.saves; if (f.vault) R.vault += f.vault;
      if (f.ringTime) R.ringTime += f.ringTime; if (f.wispPay) R.wispPay += f.wispPay; if (f.wispGuard) R.wispGuard += f.wispGuard;
      if (f.flowGain) R.flowGain += f.flowGain; if (f.flowHold) R.flowHold += f.flowHold;
      ['beaconPay', 'errandPay', 'duskPay', 'glassPay', 'ringPay', 'flowPay'].forEach(function (q) { if (f[q]) R[q] += f[q]; });
      if (f.glideSink) t.glideSink += f.glideSink; if (f.air) t.airControl += f.air * 0.6;
      if (f.grip) t.wallSlide *= (1 - Math.min(0.8, f.grip)); if (f.coyote) t.coyote += f.coyote; if (f.diveBoost) t.diveBoost += f.diveBoost;
    });
    if (m.airJump || m.climb) t.pips += 1; else t.pips = 0;     // the move itself is one; every `pips` is one more
    t.pips = Math.min(4, t.pips); t.glideSink = Math.max(1, t.glideSink); R.fallCost = Math.max(2, R.fallCost); R.dust = Math.min(DUST_CAP, R.dust);
    t.runSpeed *= run; t.maxSpeed *= run; t.jumpHeight *= jump; t.apexTime *= Math.sqrt(jump);
    return { m: m, t: t, R: R };
  }

  /* ---------------- the banners ----------------
     Two skies with separate pity. Starfall: every five-star is a climber. Reliquary: every five-star is a relic.
     Same published rates on both; the featured star of each turns over with the day. */
  var BANNERS = [
    { id: 'starfall', name: 'Starfall', type: 'climber', share4: 0.6 },
    { id: 'reliquary', name: 'Reliquary', type: 'relic', share4: 0.75 }
  ];
  var MOTE_COST = { 5: 160, 4: 50, 3: 12 }, MOTE_BACK = { 5: 40, 4: 10, 3: 2 };
  function bannerOf(id) { return id === 'reliquary' ? BANNERS[1] : BANNERS[0]; }
  function dayStamp(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayNumber(d) { d = d || new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function featured(d, banner) { var bn = bannerOf(banner), f = pool(5, bn.type); return f[(dayNumber(d) + (bn.type === 'relic' ? 2 : 0)) % f.length]; }
  var RATES = { five: 0.025, four: 0.13, soft: SOFT_PITY, hard: HARD_PITY, step: 0.065 };
  function rate5(pity) { return pity + 1 >= HARD_PITY ? 1 : pity + 1 >= SOFT_PITY ? RATES.five + (pity + 2 - SOFT_PITY) * RATES.step : RATES.five; }
  function pool(rarity, type) { return (type === 'climber' ? CLIMBERS : type === 'relic' ? RELICS : CLIMBERS.concat(RELICS)).filter(function (x) { return x.rarity === rarity && x.id !== 'pip'; }); }
  function rollOne(save, bn, rnd, feat, force4) {
    var p = save.pity[bn.id], r5 = rate5(p.pity5), x = rnd(), rarity = x < r5 ? 5 : (x < r5 + RATES.four || p.pity4 + 1 >= 10 || force4) ? 4 : 3, item;
    save.motes++;                                               // every call leaves a mote behind, whatever falls
    if (save.pulls === 0) {                                     // the very first star is always a new companion
      save.pulls++; p.pity5++; p.pity4 = 0;
      return grant(save, pick(pool(4, 'climber'), rnd));
    }
    if (rarity === 5) { p.pity5 = 0; p.pity4 = 0; var rest = pool(5, bn.type).filter(function (q) { return !feat || q.id !== feat.id; }); item = (feat && (rnd() < 0.5 || !rest.length)) ? feat : pick(rest, rnd); }   // exactly half are the featured star
    else if (rarity === 4) { p.pity5++; p.pity4 = 0; item = pick(pool(4, (rnd() < bn.share4) === (bn.type === 'climber') ? 'climber' : 'relic'), rnd); }
    else { p.pity5++; p.pity4++; var p3 = pool(3, 'relic'), open = p3.filter(function (q) { return !maxed(save, q.id); }); item = pick(open.length ? open : p3, rnd); }   // a three-star you can still use, while there is one
    save.pulls++;
    return grant(save, item);
  }
  function pick(a, rnd) { return a[Math.min(a.length - 1, Math.floor(rnd() * a.length))]; }
  function maxed(save, id) { var it = byId[id]; return it.type === 'climber' ? !!save.climbers[id] && save.climbers[id].stars >= MAX_STARS : !!save.relics[id] && save.relics[id].lv >= MAX_RELIC; }
  function grant(save, item) {
    var res = { id: item.id, type: item.type, rarity: item.rarity, isNew: false, up: 0, refund: null }, own = item.type === 'climber' ? save.climbers[item.id] : save.relics[item.id];
    if (!own) { if (item.type === 'climber') save.climbers[item.id] = { stars: 0, lv: 1 }; else save.relics[item.id] = { lv: 1 }; res.isNew = true; }
    else if (item.type === 'climber' && own.stars < MAX_STARS) { own.stars++; res.up = own.stars; }
    else if (item.type === 'relic' && own.lv < MAX_RELIC) { own.lv++; res.up = own.lv; }
    else {                                                      // already complete: it comes back as currency, and as motes toward something you do want
      res.refund = { motes: MOTE_BACK[item.rarity] }; save.motes += res.refund.motes;
      if (item.type === 'relic' && item.rarity === 3) { res.refund.glass = 60; save.glass += 60; }
      else { res.refund.dust = item.rarity === 5 ? 150 : 40; save.dust += res.refund.dust; }
    }
    return res;
  }
  function costOf(n) { return n >= 10 ? Math.round(COST * n * 0.9) : COST * n; }   // ten at once is a tenth off
  function pull(save, n, rnd, date, banner) {
    var cost = costOf(n); if (save.dust < cost) return null;
    save.dust -= cost; rnd = rnd || Math.random;
    var bn = bannerOf(banner), feat = featured(date, bn.id), out = [], had4 = false;
    for (var i = 0; i < n; i++) { var r = rollOne(save, bn, rnd, feat, n >= 10 && i === n - 1 && !had4); if (r.rarity >= 4) had4 = true; out.push(r); }
    bump(save, 'pulls', n, date);
    return out;
  }
  /* the exchange: motes buy any star outright. Pip is here too; it is the only place he earns stars. */
  function moteCost(id) { return MOTE_COST[byId[id].rarity]; }
  function exchange(save, id) {
    var it = byId[id]; if (!it || maxed(save, id) || save.motes < moteCost(id)) return null;
    save.motes -= moteCost(id); save.stats.trades++;
    return grant(save, it);
  }

  /* ---------------- levelling ---------------- */
  function levelCost(lv) { return 50 + lv * 40; }
  function levelUp(save, cid) { var c = save.climbers[cid]; if (!c || c.lv >= MAX_LEVEL) return false; var cost = levelCost(c.lv); if (save.glass < cost) return false; save.glass -= cost; c.lv++; return true; }
  function setLead(save, cid) { if (!save.climbers[cid]) return false; if (save.buddy === cid) save.buddy = save.active !== cid ? save.active : null; save.active = cid; return true; }   // leading your companion swaps the two
  function setBuddy(save, cid) { if (cid && (!save.climbers[cid] || cid === save.active)) return false; save.buddy = cid || null; return true; }

  /* ---------------- the Path ---------------- what each rank gives. Granted once, on reaching it. */
  var TRAILS = [
    { id: 'dawn', name: 'Dawnthread', color: 0xffcf7a, rank: 3 },
    { id: 'tide', name: 'Tidewake', color: 0x6fe9d6, rank: 6 },
    { id: 'frost', name: 'Hoarbreath', color: 0xa9dcff, rank: 9 },
    { id: 'storm', name: 'Stormwake', color: 0xb08cff, rank: 13 },
    { id: 'rose', name: 'Last Light', color: 0xff7fa2, rank: 16 },
    { id: 'hollow', name: 'Hollow Gold', color: 0xfff3c8, rank: 19 }
  ];
  var PATH = {
    2: { dust: 150 }, 3: { trail: 'dawn' }, 4: { pick: { type: 'relic', rarity: 4 } }, 5: { glass: 200 }, 6: { trail: 'tide' }, 7: { motes: 25 },
    8: { pick: { type: 'climber', rarity: 4 } }, 9: { trail: 'frost' }, 10: { dust: 600 }, 11: { glass: 500 }, 12: { pick: { type: 'relic', rarity: 5 } }, 13: { trail: 'storm' },
    14: { motes: 50 }, 15: { dust: 800 }, 16: { trail: 'rose' }, 17: { glass: 800 }, 18: { motes: 60 }, 19: { trail: 'hollow' }, 20: { pick: { type: 'climber', rarity: 5 } }
  };
  var RNAME = { 3: 'three-star', 4: 'four-star', 5: 'five-star' };
  function trailOf(id) { return TRAILS.filter(function (t) { return t.id === id; })[0] || null; }
  function pathAt(rank) {
    var p = PATH[rank] || (rank > 20 && rank <= MAX_RANK ? { dust: 300, motes: 10 } : null); if (!p) return null;
    var out = { rank: rank, label: '', realm: REALMS.filter(function (q) { return q.rank === rank; })[0] || null }, parts = [], k;
    for (k in p) out[k] = p[k];
    if (p.dust) parts.push(p.dust + ' stardust'); if (p.glass) parts.push(p.glass + ' star-glass'); if (p.motes) parts.push(p.motes + ' starmotes');
    if (p.trail) parts.push(trailOf(p.trail).name + ' trail'); if (p.pick) parts.push('A ' + RNAME[p.pick.rarity] + ' ' + p.pick.type + ' of your choosing');
    out.label = parts.join(' and ');
    return out;
  }
  function pathSync(save) {                                     // grant every rank reward not yet given; returns what was given
    var rank = rankOf(save.xp).rank, out = [];
    for (var r = (save.path || 1) + 1; r <= rank; r++) {
      var p = pathAt(r); save.path = r; if (!p) continue;
      if (p.dust) save.dust += p.dust; if (p.glass) save.glass += p.glass; if (p.motes) save.motes += p.motes;
      if (p.trail) { if (!save.trail && !Object.keys(save.trails).length) save.trail = p.trail; save.trails[p.trail] = 1; }
      if (p.pick) save.picks.push({ rank: r, type: p.pick.type, rarity: p.pick.rarity });
      out.push(p);
    }
    return out;
  }
  function choices(save, pk) { var all = pool(pk.rarity, pk.type), open = all.filter(function (x) { return !maxed(save, x.id); }); return open.length ? open : all; }
  function choose(save, rank, id) {
    var i = -1; save.picks.forEach(function (q, n) { if (q.rank === rank && i < 0) i = n; }); if (i < 0) return null;
    var pk = save.picks[i], it = byId[id]; if (!it || it.type !== pk.type || it.rarity !== pk.rarity || it.id === 'pip') return null;
    save.picks.splice(i, 1); return grant(save, it);
  }
  function trailColor(save) { var t = save.trail && save.trails[save.trail] ? trailOf(save.trail) : null; return t ? t.color : null; }
  function setTrail(save, id) { if (id && !save.trails[id]) return false; save.trail = id || null; return true; }

  /* ---------------- the daily gift ---------------- seven days round and round; a missed day costs nothing */
  var GIFTS = [{ dust: 100 }, { glass: 80 }, { motes: 5 }, { dust: 150 }, { glass: 150 }, { motes: 10 }, { dust: 300, motes: 15 }];
  function gift(save, date) { return { ready: dayStamp(date) > (save.gift.day || ''), index: save.gift.n % GIFTS.length, list: GIFTS }; }
  function claimGift(save, date) {
    var g = gift(save, date); if (!g.ready) return null; var r = GIFTS[g.index];
    save.dust += r.dust || 0; save.glass += r.glass || 0; save.motes += r.motes || 0; save.gift = { day: dayStamp(date), n: save.gift.n + 1 };
    return r;
  }

  /* ---------------- errands and the daily expedition ---------------- */
  function hash(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return n >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // n is per realm; 99 beacons means all of them. `min` is the first realm that has the thing at all.
  var ERRANDS = [
    { id: 'e-shards', k: 'shards', n: [50, 65, 75, 85, 100], name: 'Bring home # star-glass' },
    { id: 'e-beacons', k: 'beacons', n: [2, 2, 3, 3, 3], name: 'Light # beacons' },
    { id: 'e-beacons-all', k: 'beacons', n: [99, 99, 99, 99, 99], name: 'Light every beacon' },
    { id: 'e-vaults', k: 'vaults', n: [1, 1, 2, 2, 3], name: 'Open # vault' },
    { id: 'e-wisps', k: 'wisps', min: 2, n: [0, 0, 3, 5, 6], name: 'Pop # wisps' },
    { id: 'e-rings', k: 'rings', min: 1, n: [0, 3, 4, 5, 6], name: 'Thread # boost rings' },
    { id: 'e-nofall', k: 'nofall', n: [1, 1, 1, 1, 1], name: 'Come home without a fall' },
    { id: 'e-time', k: 'time', n: [30, 30, 35, 40, 40], name: 'Come home with # s of daylight left' },
    { id: 'e-flow', k: 'flow', n: [1, 1, 1, 1, 1], name: 'Reach full flow' },
    { id: 'e-memory', k: 'memory', n: [1, 1, 1, 1, 1], name: 'Find the memory hidden here' }
  ];
  function pickErrands(seed, realmId) {
    var rl = Math.max(0, Math.min(REALMS.length - 1, realmId | 0)), rnd = mulberry(hash((seed >>> 0) + rl * 7919)), a = ERRANDS.filter(function (e) { return (e.min || 0) <= rl; }), out = [], used = {}, i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    for (i = 0; i < a.length && out.length < 3; i++) { var e = a[i], n = e.n[rl]; if (used[e.k]) continue; used[e.k] = 1; out.push({ id: e.id, k: e.k, n: n, name: e.name.replace('#', n) + (e.k === 'vaults' && n > 1 ? 's' : '') }); }
    return out;
  }
  // `min` is the first realm that has the thing a mutator plays with
  var MUTATORS = [
    { id: 'lowsun', name: 'Low Sun', text: 'Less daylight. Stardust pays ×1.5.', day: 0.7, pay: 1.5 },
    { id: 'featherfall', name: 'Featherfall', text: 'Everyone glides. Hold Jump in the air.', glide: true },
    { id: 'swarm', name: 'Wisp Swarm', text: 'Twice the wisps. Stardust pays ×1.3.', min: 2, wispMul: 2, pay: 1.3 },
    { id: 'glassrain', name: 'Glass Rain', text: 'Star-glass counts twice at the gate.', glassMul: 2 },
    { id: 'heavy', name: 'Heavy Air', text: 'Lower jumps. Stardust pays ×1.4.', jump: 0.9, pay: 1.4 },
    { id: 'tailwind', name: 'Tailwind', text: 'Everyone runs faster. So does the sun.', run: 1.12, day: 0.85 },
    { id: 'ringing', name: 'Ringing Sky', text: 'Twice the boost rings.', min: 1, ringMul: 2 },
    { id: 'lightair', name: 'Light Air', text: 'Higher jumps. Stardust pays ×1.1.', jump: 1.1, pay: 1.1 }
  ];
  function topRealm(save) { var rank = rankOf(save.xp).rank, top = 0; REALMS.forEach(function (r) { if (rank >= r.rank) top = r.id; }); return top; }
  function mutatorOf(date, realm) {
    var i = (dayNumber(date) * 3) % MUTATORS.length, m = MUTATORS[i]; while ((m.min || 0) > realm) m = MUTATORS[++i % MUTATORS.length];   // never a day about something this realm lacks
    return { id: m.id, name: m.name, text: m.text, day: m.day || 1, pay: m.pay || 1, jump: m.jump || 1, run: m.run || 1, glide: !!m.glide, glassMul: m.glassMul || 1, wispMul: m.wispMul || 1, ringMul: m.ringMul || 1 };
  }
  function daily(save, date) {
    var st = dayStamp(date), dx = save.dx && save.dx.day >= st ? save.dx : { done: false, best: 0 }, top = topRealm(save);
    return { day: st, seed: hash(dayNumber(date) + 40507), realm: top, mutator: mutatorOf(date, top), done: !!dx.done, best: dx.best || 0 };
  }

  /* ---------------- ascents ----------------
     Light every beacon in a realm and its next ascent opens: less daylight, more wisps, better pay. Five to a realm.
     This is what there is to climb once the realms are all open. */
  var MAX_ASCENT = 5;
  function ascentRule(a) { return { level: a, day: 1 - 0.07 * a, wisps: 1 + 0.25 * a, pay: 1 + 0.15 * a }; }
  function ascentOf(save, realmId) { var open = Math.min(MAX_ASCENT, (save.stats.asc && save.stats.asc[realmId]) || 0), pick = Math.max(0, Math.min(open, (save.ascent && save.ascent[realmId]) || 0)), r = ascentRule(pick); r.open = open; return r; }
  function setAscent(save, realmId, a) { save.ascent = save.ascent || {}; var open = ascentOf(save, realmId).open; save.ascent[realmId] = Math.max(0, Math.min(open, a | 0)); return save.ascent[realmId]; }

  /* ---------------- a finished run ---------------- */
  var GRADES = 'SABCD';
  function gradeOf(run) {
    // out of 100: beacons 40, vaults 20, errands 15, daylight left 10, no falls 10, getting home 5. Night is always a D.
    if (!run.extracted) return { grade: 'D', score: 0 };
    var vt = run.vaultsTotal != null ? run.vaultsTotal : Math.max(2, run.vaults.length), et = run.errandsTotal || 0, ed = (run.errandsDone || []).length;
    var full = run.beaconsTotal > 0 && run.beacons >= run.beaconsTotal;
    var s = 5 + 40 * (run.beaconsTotal ? Math.min(1, run.beacons / run.beaconsTotal) : 1) + 20 * (vt ? Math.min(1, run.vaults.length / vt) : 1) + 15 * (et ? Math.min(1, ed / et) : 1)
      + 10 * Math.max(0, Math.min(1, (run.timeLeft || 0) / 45)) + (run.falls === 0 ? 10 : run.falls === 1 ? 5 : 0);
    s = Math.round(s);
    return { grade: s >= 95 && full ? 'S' : s >= 75 ? 'A' : s >= 50 ? 'B' : 'C', score: s };
  }
  function settle(save, run, date) {
    // run: { realm, shards, beacons, beaconsTotal, vaults:[kinds], vaultsTotal?, extracted, falls, timeLeft, dustBonus, vaultBonus, wisps, wispPay, rings, flowPeak,
    //        errandsDone:[ids], errandsTotal, memory, daily, payMul, glassMul }
    var realm = REALMS[run.realm] || REALMS[0], st = save.stats, P = run.perks || {}, dailyDust = 0, dailyFirst = false, memory = null, memoryDust = 0;
    var vaults = run.vaults = run.vaults || [], wisps = run.wisps || 0, rings = run.rings || 0, done = run.errandsDone || [], vd = 0;
    if (run.daily) {
      var day = run.dailyDay || dayStamp(date); if (!save.dx || day > (save.dx.day || '')) save.dx = { day: day, done: false, best: 0 };   // the day you set out, not the day you got home
      if (run.extracted && !save.dx.done) { save.dx.done = true; dailyFirst = true; dailyDust = Math.round(100 * realm.mul); st.dailies++; }
    }
    // a daily's mutator pays once: on the first time home. After that it is practice.
    var pm = run.daily && !dailyFirst ? 1 : (run.payMul || 1), gm = run.daily && !dailyFirst ? 1 : (run.glassMul || 1);
    var asc = Math.max(0, Math.min(MAX_ASCENT, run.ascent | 0)), mul = realm.mul * (1 + Math.min(DUST_CAP, run.dustBonus || 0)) * pm * ascentRule(asc).pay;
    vaults.forEach(function (k) { vd += k === 'cache' ? 10 : 28; });
    var eff = run.shards + (run.flowShards || 0) * (0.5 + (P.flowPay || 0));   // star-glass taken in flow counts half again
    var base = eff * 0.3 * (1 + (P.glassPay || 0)) + run.beacons * 18 * (1 + (P.beaconPay || 0)) + vd * (1 + (run.vaultBonus || 0)) + wisps * 2 * (1 + (run.wispPay || 0)) + rings * 1.5 * (1 + (P.ringPay || 0));   // a good first-realm run is worth a call or two
    var lit = run.beaconsTotal ? Math.min(1, run.beacons / run.beaconsTotal) : 0, bonus = (1 + 0.45 * lit) * (run.extracted ? 1 : 0.5);   // every beacon lit is worth the same in every realm; night halves it
    var dusk = run.extracted ? Math.min(0.1, Math.floor((run.timeLeft || 0) / 10) * 0.01) * (1 + (P.duskPay || 0)) : 0;                    // a point for every ten seconds of daylight brought home
    var haul = Math.round(base * bonus * mul * (1 + dusk)), errandDust = Math.round(done.length * 20 * realm.mul * (1 + (P.errandPay || 0)) * (run.extracted ? 1 : 0.5));
    var glass = Math.round(eff * realm.mul * gm * (run.extracted ? 1 : 0.5));
    if (run.memory) { st.memories++; if (save.lore < LORE.length) { memory = LORE[save.lore]; save.lore++; memoryDust = 40; } else memoryDust = 14; if (!run.extracted) memoryDust = Math.round(memoryDust / 2); }   // past the last page, an echo still pays a little
    var dust = haul + errandDust + dailyDust + memoryDust, before = rankOf(save.xp).rank, g = gradeOf(run);
    if (run.daily && dust > save.dx.best) save.dx.best = dust;
    save.dust += dust; save.glass += glass; save.xp += dust;
    st.runs++; st.beacons += run.beacons; st.vaults += vaults.length; st.glass += run.shards; st.falls += run.falls || 0; st.wisps += wisps; st.rings += rings; st.errands += done.length;
    vaults.forEach(function (k) { st.vk[k] = (st.vk[k] || 0) + 1; });
    if (run.flowPeak >= 1) st.flows++;
    if (run.extracted) { if (save.buddy && save.climbers[save.buddy]) st.buddy++; setsOf(save).forEach(function (s) { if (s.n >= 3) st.sets[s.id] = 1; }); }
    st.grades[g.grade] = (st.grades[g.grade] || 0) + 1;
    if (!st.bg[run.realm] || GRADES.indexOf(g.grade) < GRADES.indexOf(st.bg[run.realm])) st.bg[run.realm] = g.grade;
    if (run.extracted) { st.extracts++; if (run.beacons >= run.beaconsTotal) st.perfect[run.realm] = (st.perfect[run.realm] || 0) + 1; if (!run.falls) st.clean++; if (run.timeLeft >= 45) st.early++; }
    if (dust > st.best) st.best = dust;
    st.haul = st.haul || {}; if (dust > (st.haul[run.realm] || 0)) st.haul[run.realm] = dust;   // a best to beat in each realm
    var ascUp = false; st.asc = st.asc || {}; if (run.extracted && !run.daily && run.beaconsTotal && run.beacons >= run.beaconsTotal && asc >= (st.asc[run.realm] || 0) && asc < MAX_ASCENT) { st.asc[run.realm] = asc + 1; ascUp = true; }
    bump(save, 'beacons', run.beacons, date); bump(save, 'glass', run.shards, date); bump(save, 'vaults', vaults.length, date); bump(save, 'wisps', wisps, date); bump(save, 'rings', rings, date);
    bump(save, 'errands', done.length, date); if (run.extracted) bump(save, 'extracts', 1, date); if (run.flowPeak >= 1) bump(save, 'flows', 1, date);
    var after = rankOf(save.xp).rank, rewards = pathSync(save);
    return { dust: dust, glass: glass, bonus: bonus, mul: mul, haul: haul, dusk: dusk, lit: lit, rankFrom: before, rankTo: after, unlocked: REALMS.filter(function (q) { return q.rank > before && q.rank <= after; }),
      grade: g.grade, score: g.score, ascent: asc, ascentOpened: ascUp ? asc + 1 : 0, errandDust: errandDust, memory: memory, memoryDust: memoryDust, dailyFirst: dailyFirst, dailyDust: dailyDust, rankRewards: rewards };
  }

  /* ---------------- deeds ---------------- every deed pays stardust; a few add motes */
  function own(save) { return Object.keys(save.climbers).length; }
  function ownR(save) { return Object.keys(save.relics).length; }
  function rk(s) { return rankOf(s.xp).rank; }
  function stat(k) { return function (s) { return s.stats[k] || 0; }; }
  function lit(r) { return function (s) { return s.stats.perfect[r] || 0; }; }
  var GROUPS = [['run', 'Expeditions'], ['lamp', 'Beacons and vaults'], ['trick', 'Wisps, rings and flow'], ['realm', 'The realms'], ['sky', 'The company']];
  var MISSIONS = [
    { id: 'm-first', g: 'run', name: 'First light', text: 'Extract from an expedition.', dust: 120, n: 1, of: stat('extracts') },
    { id: 'm-clean', g: 'run', name: 'Sure-footed', text: 'Extract without falling once.', dust: 150, n: 1, of: stat('clean') },
    { id: 'm-early', g: 'run', name: 'Home for supper', text: 'Extract with 45 seconds of daylight left.', dust: 150, n: 1, of: stat('early') },
    { id: 'm-er10', g: 'run', name: 'Odd jobs', text: 'Run 10 errands.', dust: 120, n: 10, of: stat('errands') },
    { id: 'm-er50', g: 'run', name: 'Reliable', text: 'Run 50 errands.', dust: 300, motes: 10, n: 50, of: stat('errands') },
    { id: 'm-gA', g: 'run', name: 'Good marks', text: 'Come home with an A.', dust: 120, n: 1, of: function (s) { return (s.stats.grades.A || 0) + (s.stats.grades.S || 0); } },
    { id: 'm-gS', g: 'run', name: 'Nothing left behind', text: 'Come home with an S.', dust: 240, motes: 10, n: 1, of: function (s) { return s.stats.grades.S || 0; } },
    { id: 'm-gS5', g: 'run', name: 'Show-off', text: 'Earn an S in every realm.', dust: 600, motes: 30, n: 5, of: function (s) { return REALMS.filter(function (r) { return s.stats.bg[r.id] === 'S'; }).length; } },
    { id: 'm-d1', g: 'run', name: 'Today’s weather', text: 'Come home from a daily expedition.', dust: 120, n: 1, of: stat('dailies') },
    { id: 'm-d7', g: 'run', name: 'Regular', text: 'Come home from 7 daily expeditions.', dust: 360, motes: 15, n: 7, of: stat('dailies') },
    { id: 'm-b10', g: 'lamp', name: 'Kindler', text: 'Light 10 beacons.', dust: 120, n: 10, of: stat('beacons') },
    { id: 'm-b50', g: 'lamp', name: 'Keeper of flames', text: 'Light 50 beacons.', dust: 300, n: 50, of: stat('beacons') },
    { id: 'm-v1', g: 'lamp', name: 'Lockpick', text: 'Open a vault.', dust: 90, n: 1, of: stat('vaults') },
    { id: 'm-v15', g: 'lamp', name: 'Tomb auditor', text: 'Open 15 vaults.', dust: 300, n: 15, of: stat('vaults') },
    { id: 'm-vk', g: 'lamp', name: 'Every door', text: 'Open a chimney vault, a pillar vault and an islet vault.', dust: 240, n: 3, of: function (s) { return (s.stats.vk.chimney ? 1 : 0) + (s.stats.vk.pillar ? 1 : 0) + (s.stats.vk.islet ? 1 : 0); } },
    { id: 'm-g500', g: 'lamp', name: 'Glazier', text: 'Collect 500 star-glass.', dust: 120, n: 500, of: stat('glass') },
    { id: 'm-g3000', g: 'lamp', name: 'Window on the sky', text: 'Collect 3,000 star-glass.', dust: 360, n: 3000, of: stat('glass') },
    { id: 'm-rg10', g: 'trick', name: 'Needlework', text: 'Thread 10 boost rings.', dust: 90, n: 10, of: stat('rings') },
    { id: 'm-rg100', g: 'trick', name: 'Ringmaster', text: 'Thread 100 boost rings.', dust: 240, n: 100, of: stat('rings') },
    { id: 'm-w1', g: 'trick', name: 'Bad weather', text: 'Pop a wisp by landing on it.', dust: 90, n: 1, of: stat('wisps') },
    { id: 'm-w50', g: 'trick', name: 'Forecast: clear', text: 'Pop 50 wisps.', dust: 240, n: 50, of: stat('wisps') },
    { id: 'm-w200', g: 'trick', name: 'Weatherproof', text: 'Pop 200 wisps.', dust: 360, motes: 10, n: 200, of: stat('wisps') },
    { id: 'm-flow1', g: 'trick', name: 'Do not stop', text: 'Reach full flow.', dust: 90, n: 1, of: stat('flows') },
    { id: 'm-flow10', g: 'trick', name: 'The runners’ word', text: 'Reach full flow on 10 expeditions.', dust: 240, n: 10, of: stat('flows') },
    { id: 'm-mem1', g: 'trick', name: 'Something remembered', text: 'Find a memory.', dust: 120, n: 1, of: function (s) { return s.lore; } },
    { id: 'm-mem8', g: 'trick', name: 'Archivist', text: 'Find 8 memories.', dust: 300, n: 8, of: function (s) { return s.lore; } },
    { id: 'm-memall', g: 'trick', name: 'The whole story', text: 'Find every memory.', dust: 600, motes: 30, n: LORE.length, of: function (s) { return s.lore; } },
    { id: 'm-pf0', g: 'realm', name: 'Shoals alight', text: 'Light every beacon in Dawn Shoals and extract.', dust: 180, n: 1, of: lit(0) },
    { id: 'm-pf1', g: 'realm', name: 'Reach alight', text: 'Light every beacon in Gilded Reach and extract.', dust: 240, n: 1, of: lit(1) },
    { id: 'm-pf2', g: 'realm', name: 'Stair alight', text: 'Light every beacon on the Hoarfrost Stair and extract.', dust: 300, n: 1, of: lit(2) },
    { id: 'm-pf3', g: 'realm', name: 'Crown alight', text: 'Light every beacon in the Crown of Storms and extract.', dust: 420, n: 1, of: lit(3) },
    { id: 'm-pf4', g: 'realm', name: 'Star alight', text: 'Light every beacon in the Hollow Star and extract.', dust: 600, motes: 20, n: 1, of: lit(4) },
    { id: 'm-r3', g: 'realm', name: 'Seasoned', text: 'Reach rank 3.', dust: 120, n: 3, of: rk },
    { id: 'm-r6', g: 'realm', name: 'Veteran', text: 'Reach rank 6.', dust: 240, n: 6, of: rk },
    { id: 'm-r10', g: 'realm', name: 'Old hand', text: 'Reach rank 10.', dust: 480, motes: 20, n: 10, of: rk },
    { id: 'm-p10', g: 'sky', name: 'Wishing', text: 'Call 10 stars.', dust: 120, n: 10, of: function (s) { return s.pulls; } },
    { id: 'm-p60', g: 'sky', name: 'Stargazer', text: 'Call 60 stars.', dust: 360, n: 60, of: function (s) { return s.pulls; } },
    { id: 'm-ex1', g: 'sky', name: 'Fair trade', text: 'Trade starmotes at the Exchange.', dust: 90, n: 1, of: stat('trades') },
    { id: 'm-c3', g: 'sky', name: 'Company', text: 'Have 3 climbers.', dust: 120, n: 3, of: own },
    { id: 'm-c6', g: 'sky', name: 'Expedition', text: 'Have 6 climbers.', dust: 240, n: 6, of: own },
    { id: 'm-c9', g: 'sky', name: 'Everyone', text: 'Have all 9 climbers.', dust: 600, n: 9, of: own },
    { id: 'm-buddy', g: 'sky', name: 'Better together', text: 'Bring a companion on an expedition.', dust: 90, n: 1, of: stat('buddy') },
    { id: 'm-rel12', g: 'sky', name: 'Pack rat', text: 'Have 12 relics.', dust: 180, n: 12, of: ownR },
    { id: 'm-relall', g: 'sky', name: 'Reliquarian', text: 'Have all 25 relics.', dust: 600, motes: 20, n: RELICS.length, of: ownR },
    { id: 'm-set1', g: 'sky', name: 'Family resemblance', text: 'Carry three relics of one family on an expedition.', dust: 180, n: 1, of: function (s) { return Object.keys(s.stats.sets).length; } },
    { id: 'm-set4', g: 'sky', name: 'Met the families', text: 'Do that with all four families.', dust: 480, motes: 20, n: 4, of: function (s) { return Object.keys(s.stats.sets).length; } }
  ];
  // `rank` keeps a deed out of the day's three until the thing it asks for exists somewhere you can go
  var DAILY_POOL = [
    { k: 'beacons', n: 4, name: 'Light 4 beacons' }, { k: 'beacons', n: 7, name: 'Light 7 beacons' },
    { k: 'glass', n: 120, name: 'Collect 120 star-glass' }, { k: 'glass', n: 200, name: 'Collect 200 star-glass' },
    { k: 'extracts', n: 2, name: 'Extract twice' }, { k: 'vaults', n: 2, name: 'Open 2 vaults' }, { k: 'pulls', n: 3, name: 'Call 3 stars' },
    { k: 'errands', n: 3, name: 'Run 3 errands' }, { k: 'errands', n: 5, name: 'Run 5 errands' }, { k: 'flows', n: 1, name: 'Reach full flow' },
    { k: 'rings', n: 8, rank: 3, name: 'Thread 8 boost rings' }, { k: 'wisps', n: 6, rank: 5, name: 'Pop 6 wisps' }
  ];
  function dailies(date, rank) {
    var n = dayNumber(date), out = [], used = {};
    for (var i = 0; out.length < 3 && i < DAILY_POOL.length * 2; i++) { var d = DAILY_POOL[(n * 7 + i * 5) % DAILY_POOL.length]; if (used[d.k] || (d.rank || 1) > (rank || 1)) continue; used[d.k] = 1; out.push({ id: 'd-' + d.k, k: d.k, n: d.n, name: d.name, dust: 80 }); }
    return out;
  }
  // A day only ever rolls forward: setting the clock back, or flying west over midnight, pays nothing twice.
  // The day's three deeds are chosen when it starts and kept, so ranking up at noon does not swap them.
  function rollDay(save, date) { var st = dayStamp(date); if (st > (save.daily.day || '')) save.daily = { day: st, prog: {}, claimed: {}, ids: dailies(date, rk(save)).map(function (d) { return d.k; }) }; }
  function bump(save, k, n, date) { if (!n) return; rollDay(save, date); save.daily.prog[k] = (save.daily.prog[k] || 0) + n; }
  function missionList(save, date) {
    rollDay(save, date);
    var today = save.daily.ids ? save.daily.ids.map(function (k) { var d = DAILY_POOL.filter(function (q) { return q.k === k; })[0]; return d && { id: 'd-' + d.k, k: d.k, n: d.n, name: d.name, dust: 80 }; }).filter(Boolean) : dailies(date, rk(save));
    var out = today.map(function (d) { var have = Math.min(d.n, save.daily.prog[d.k] || 0); return { id: d.id, daily: true, g: 'today', name: d.name, text: 'Today', dust: d.dust, motes: 0, have: have, n: d.n, done: have >= d.n, claimed: !!save.daily.claimed[d.id] }; });
    MISSIONS.forEach(function (m) { var have = Math.min(m.n, m.of(save)); out.push({ id: m.id, daily: false, g: m.g, name: m.name, text: m.text, dust: m.dust, motes: m.motes || 0, have: have, n: m.n, done: have >= m.n, claimed: !!save.claimed[m.id] }); });
    return out;
  }
  function claim(save, id, date) {
    var m = missionList(save, date).filter(function (q) { return q.id === id; })[0];
    if (!m || !m.done || m.claimed) return 0;
    if (m.daily) save.daily.claimed[id] = 1; else save.claimed[id] = 1;
    save.dust += m.dust; save.motes += m.motes; return m.dust;
  }
  function claimable(save, date) { return missionList(save, date).filter(function (m) { return m.done && !m.claimed; }).length; }

  var api = { CLIMBERS: CLIMBERS, RELICS: RELICS, SETS: SETS, REALMS: REALMS, BANNERS: BANNERS, LORE: LORE, TRAILS: TRAILS, MUTATORS: MUTATORS, GIFTS: GIFTS, GROUPS: GROUPS, MOTE_COST: MOTE_COST, byId: byId, setById: setById,
    MOVE_TEXT: MOVE_TEXT, fxText: fxText, COST: COST, MAX_STARS: MAX_STARS, MAX_RELIC: MAX_RELIC, MAX_LEVEL: MAX_LEVEL, MAX_RANK: MAX_RANK, SLOTS: SLOTS, HARD_PITY: HARD_PITY,
    costOf: costOf, DUST_CAP: DUST_CAP, RATES: RATES, MAX_ASCENT: MAX_ASCENT, ascentOf: ascentOf, setAscent: setAscent, ascentRule: ascentRule, fresh: fresh, load: load, persist: persist, reset: reset, migrate: migrate, rankOf: rankOf, rankNeed: rankNeed, effectsOf: effectsOf, setsOf: setsOf, build: build,
    featured: featured, rate5: rate5, pull: pull, grant: grant, maxed: maxed, moteCost: moteCost, exchange: exchange,
    levelCost: levelCost, levelUp: levelUp, setLead: setLead, setBuddy: setBuddy,
    pathAt: pathAt, pathSync: pathSync, choices: choices, choose: choose, trailColor: trailColor, setTrail: setTrail, gift: gift, claimGift: claimGift,
    pickErrands: pickErrands, daily: daily, topRealm: topRealm, gradeOf: gradeOf, settle: settle,
    missionList: missionList, claim: claim, claimable: claimable, dayStamp: dayStamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Data = api;
})(typeof window !== 'undefined' ? window : this);
