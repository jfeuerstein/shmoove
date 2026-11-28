/* Shmoove — what there is to collect and the rules around it: climbers, relics, the banner, the save, missions.
   Pure logic, no DOM. Runs in Node (tests/gacha.js). */
(function (root) {
  'use strict';

  /* ---------------- effects ----------------
     A climber's kit, their stars and every relic are lists of small effects. build() folds them into the
     controller config (cfg.m, cfg.t) and the run modifiers (R). */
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
    saves: function (v) { return 'First ' + (v > 1 ? v + ' falls' : 'fall') + ' each run cost nothing'; },
    glideSink: function (v) { return 'Glide sinks ' + pct(-v / 2.5) + ' slower'; },
    air: function (v) { return '+' + pct(v) + ' air control'; },
    grip: function (v) { return 'Slide down walls ' + pct(v) + ' slower'; },
    vault: function (v) { return 'Vaults pay ' + pct(v) + ' more'; },
    coyote: function (v) { return 'Longer grace at ledge edges'; },
    diveBoost: function (v) { return 'Dives carry ' + pct(v / 3) + ' further'; }
  };
  function pct(v) { return Math.round(v * 100) + '%'; }
  function num(v) { return (Math.round(v * 10) / 10).toString(); }
  function fxText(fx) { if (fx.move) return MOVE_TEXT[fx.move][0]; for (var k in fx) if (STAT_TEXT[k]) return STAT_TEXT[k](fx[k]); return ''; }

  /* ---------------- climbers ---------------- */
  var CLIMBERS = [
    { id: 'pip', model: 'sminion', rarity: 3, name: 'Pip', title: 'The Lamplighter', tint: '#f2b45a',
      line: 'Lit the lamps of the lower stair for three hundred years. Nobody told him the stair had fallen.',
      kit: [{ magnet: 0.6 }, { coyote: 0.05 }],
      stars: [{ day: 6 }, { run: 0.04 }, { move: 'slide' }, { glassTime: 0.1 }, { move: 'airJump' }] },
    { id: 'kestrel', model: 'rogue', rarity: 4, name: 'Kestrel', title: 'Roof-runner', tint: '#3fbf7f',
      line: 'She has never once taken the stairs.',
      kit: [{ move: 'dive' }, { move: 'slide' }],
      stars: [{ diveBoost: 1 }, { run: 0.04 }, { air: 0.15 }, { dust: 0.08 }, { move: 'airJump' }] },
    { id: 'wren', model: 'hood', rarity: 4, name: 'Wren', title: 'Night Courier', tint: '#22c58b',
      line: 'Carries letters between islands that no longer have anyone to read them.',
      kit: [{ move: 'slide' }, { move: 'chain' }],
      stars: [{ run: 0.04 }, { jump: 0.05 }, { coyote: 0.05 }, { day: 8 }, { move: 'dive' }] },
    { id: 'bram', model: 'barb', rarity: 4, name: 'Bram', title: 'Bear of the Stair', tint: '#6fa8dc',
      line: 'Does not climb the ruin so much as argue with it.',
      kit: [{ move: 'stomp' }, { move: 'highJump' }],
      stars: [{ jump: 0.05 }, { fallCost: -2 }, { vault: 0.2 }, { jump: 0.05 }, { move: 'chain' }] },
    { id: 'garrick', model: 'swar', rarity: 4, name: 'Garrick', title: 'The Old Guard', tint: '#c8552f',
      line: 'Still holds the wall. The wall is mostly gone. He holds what is left.',
      kit: [{ move: 'climb' }, { pips: 2 }],
      stars: [{ pips: 1 }, { grip: 0.3 }, { beaconTime: 4 }, { pips: 1 }, { move: 'stomp' }] },
    { id: 'tatter', model: 'srogue', rarity: 4, name: 'Tatter', title: 'Gravecloak', tint: '#b8324e',
      line: 'Light enough that the wind forgets to drop him.',
      kit: [{ move: 'airJump' }, { pips: 1 }, { grip: 0.3 }],
      stars: [{ air: 0.15 }, { magnet: 0.4 }, { pips: 1 }, { glassTime: 0.1 }, { move: 'glide' }] },
    { id: 'seraphine', model: 'mage', rarity: 5, name: 'Seraphine', title: 'Star-Reader', tint: '#8f7bff',
      line: 'Reads the sky like a letter addressed to her. She says it is good news.',
      kit: [{ move: 'glide' }, { move: 'airJump' }, { pips: 1 }],
      stars: [{ glideSink: -0.5 }, { day: 10 }, { pips: 1 }, { glideSink: -0.5 }, { move: 'dive' }] },
    { id: 'aurelian', model: 'knight', rarity: 5, name: 'Aurelian', title: 'Dawn Warden', tint: '#ffcf4a',
      line: 'Swore to keep the first light. Has not been late for a sunrise since.',
      kit: [{ move: 'stomp' }, { move: 'highJump' }, { move: 'chain' }, { jump: 0.08 }],
      stars: [{ saves: 1 }, { jump: 0.06 }, { move: 'slide' }, { beaconTime: 6 }, { move: 'airJump' }] },
    { id: 'nyx', model: 'smage', rarity: 5, name: 'Nyx', title: 'Hollow Oracle', tint: '#e0447c',
      line: 'Saw how it all ends. Was mostly struck by how far you could jump there.',
      kit: [{ move: 'airJump' }, { pips: 2 }, { move: 'dive' }],
      stars: [{ air: 0.2 }, { pips: 1 }, { dust: 0.12 }, { diveBoost: 1.5 }, { move: 'glide' }] }
  ];

  /* ---------------- relics ---------------- each level adds `per` on top of `fx` */
  var RELICS = [
    { id: 'codex', prop: 'spellbook_open', rarity: 5, name: 'Codex of Falling Stars', line: 'Every page is a sky that has already happened.', fx: [{ move: 'glide' }], per: { glideSink: -0.2 } },
    { id: 'dawnblade', prop: 'sword_2handed_color', rarity: 5, name: 'Dawnblade', line: 'It only ever points down.', fx: [{ move: 'stomp' }, { jump: 0.04 }], per: { jump: 0.02 } },
    { id: 'aegis', prop: 'shield_badge_color', rarity: 5, name: 'Aegis of First Light', line: 'The cloud sea gives back what it is shown.', fx: [{ saves: 1 }, { fallCost: -2 }], per: { fallCost: -1 } },
    { id: 'zephyr', prop: 'staff', rarity: 5, name: 'Zephyr Staff', line: 'Lean on it and the air leans back.', fx: [{ move: 'airJump' }, { pips: 1 }], per: { air: 0.06 } },
    { id: 'piton', prop: 'dagger', rarity: 4, name: 'Wall Piton', line: 'Any wall is a ladder if you are rude enough.', fx: [{ move: 'climb' }, { pips: 1 }], per: { grip: 0.1 } },
    { id: 'quiver', prop: 'quiver', rarity: 4, name: 'Gale Quiver', line: 'Empty. You are the arrow.', fx: [{ move: 'dive' }], per: { diveBoost: 0.4 } },
    { id: 'windlass', prop: 'crossbow_1handed', rarity: 4, name: 'Windlass', line: 'Wound tight and waiting for a run-up.', fx: [{ move: 'slide' }], per: { run: 0.01 } },
    { id: 'crest', prop: 'Skeleton_Shield_Large_A', rarity: 4, name: 'Gravewarden’s Crest', line: 'Three knocks, and the stair lets you by.', fx: [{ move: 'chain' }], per: { jump: 0.01 } },
    { id: 'wand', prop: 'wand', rarity: 4, name: 'Kindling Wand', line: 'Beacons remember being lit by it.', fx: [{ beaconTime: 6 }], per: { beaconTime: 1.5 } },
    { id: 'vaultkey', prop: 'key', rarity: 4, name: 'Vault Key', line: 'Fits nothing. Opens everything a little wider.', fx: [{ vault: 0.4 }], per: { vault: 0.1 } },
    { id: 'sunmead', prop: 'mug_full', rarity: 4, name: 'Sunmead', line: 'Brewed at noon. Tastes like being early.', fx: [{ run: 0.06 }], per: { run: 0.01 } },
    { id: 'candle', prop: 'candle_lit', rarity: 3, name: 'Vigil Candle', line: 'Burns exactly as long as you need, then a little longer.', fx: [{ day: 6 }], per: { day: 2 } },
    { id: 'tithe', prop: 'coin_stack_medium', rarity: 3, name: 'Pilgrim’s Tithe', line: 'Leave one. Take two.', fx: [{ dust: 0.06 }], per: { dust: 0.02 } },
    { id: 'tonic', prop: 'bottle_A_labeled_green', rarity: 3, name: 'Bottled Updraft', line: 'Shake before leaping.', fx: [{ jump: 0.03 }], per: { jump: 0.01 } },
    { id: 'torch', prop: 'torch_lit', rarity: 3, name: 'Lamplighter’s Torch', line: 'Star-glass leans toward it.', fx: [{ magnet: 0.5 }], per: { magnet: 0.15 } },
    { id: 'fletch', prop: 'arrow_bundle', rarity: 3, name: 'Fletcher’s Bundle', line: 'For changing your mind in mid-air.', fx: [{ air: 0.1 }], per: { air: 0.03 } },
    { id: 'keyring', prop: 'keyring', rarity: 3, name: 'Ring of Small Hours', line: 'Each key opens one more moment of evening.', fx: [{ glassTime: 0.12 }], per: { glassTime: 0.03 } },
    { id: 'supper', prop: 'plate_food_A', rarity: 3, name: 'Pilgrim’s Supper', line: 'Falling is easier on a full stomach.', fx: [{ fallCost: -2 }], per: { fallCost: -0.5 } },
    { id: 'feather', prop: 'bottle_C_green', rarity: 3, name: 'Feather Tonic', line: 'One sip and walls let go of you gently.', fx: [{ grip: 0.25 }, { coyote: 0.03 }], per: { grip: 0.05 } }
  ];
  var byId = {};
  CLIMBERS.forEach(function (c) { c.type = 'climber'; byId[c.id] = c; });
  RELICS.forEach(function (r) { r.type = 'relic'; byId[r.id] = r; });

  var REALMS = [
    { id: 0, name: 'Dawn Shoals', rank: 1, mul: 1, day: 150, line: 'Nine small islands. A good place to learn to fall.' },
    { id: 1, name: 'Gilded Reach', rank: 3, mul: 1.4, day: 160, line: 'Wider water, taller ruins, four beacons.' },
    { id: 2, name: 'Crown of Storms', rank: 6, mul: 1.9, day: 170, line: 'Sixteen cells of sky. Five beacons. Bring a friend with wings.' }
  ];

  var COST = 100, MAX_STARS = 5, MAX_RELIC = 5, MAX_LEVEL = 10, SLOTS = 3, HARD_PITY = 50, SOFT_PITY = 36;
  var KEY = 'shmoove-save-v1';

  /* ---------------- save ---------------- */
  function fresh() {
    return { v: 1, dust: 300, glass: 0, xp: 0, climbers: { pip: { stars: 0, lv: 1 } }, relics: {}, active: 'pip', slots: [null, null, null],
      pity5: 0, pity4: 0, pulls: 0, realm: 0, tutorial: 0, mute: false,
      stats: { runs: 0, extracts: 0, beacons: 0, vaults: 0, glass: 0, falls: 0, vk: {}, perfect: {}, best: 0, clean: 0, early: 0 },
      claimed: {}, daily: { day: '', prog: {}, claimed: {} }, seen: {} };
  }
  function load(store) {
    var s = fresh();
    try { var raw = store && store.getItem(KEY); if (raw) { var o = JSON.parse(raw); for (var k in o) if (o[k] != null) s[k] = o[k]; var f = fresh(); for (k in f.stats) if (s.stats[k] == null) s.stats[k] = f.stats[k]; } } catch (e) { /* a broken save starts over */ }
    if (!s.climbers[s.active]) s.active = 'pip';
    return s;
  }
  function persist(store, s) { try { if (store) store.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } }

  /* ---------------- rank ---------------- */
  function rankOf(xp) { var r = 1, need = 250; while (xp >= need && r < 30) { xp -= need; r++; need = 250 + (r - 1) * 120; } return { rank: r, into: xp, need: need }; }

  /* ---------------- kit ---------------- */
  function effectsOf(save, cid, slots) {
    var c = byId[cid], own = save.climbers[cid] || { stars: 0, lv: 1 }, out = [], i;
    c.kit.forEach(function (f) { out.push(f); });
    for (i = 0; i < Math.min(own.stars, c.stars.length); i++) out.push(c.stars[i]);
    if (own.lv > 1) { out.push({ day: (own.lv - 1) * 2 }); out.push({ dust: (own.lv - 1) * 0.04 }); }
    (slots || save.slots).forEach(function (rid) {
      if (!rid || !save.relics[rid]) return; var rl = byId[rid], lv = save.relics[rid].lv;
      rl.fx.forEach(function (f) { out.push(f); });
      if (lv > 1) { var p = {}; for (var k in rl.per) p[k] = rl.per[k] * (lv - 1); out.push(p); }
    });
    return out;
  }
  function build(save, Sim, cid, slots) {
    var m = {}, t = {}, k, R = { day: 0, dust: 0, magnet: 1, glassTime: 0.5, beaconTime: 22, fallCost: 9, saves: 0, vault: 0, moves: [] };
    for (k in Sim.DEFAULT_M) m[k] = false; m.ledge = true; m.wallKick = true; m.slope = true;
    for (k in Sim.DEFAULT_T) t[k] = Sim.DEFAULT_T[k]; t.pips = 0;
    var run = 1, jump = 1;
    effectsOf(save, cid || save.active, slots).forEach(function (f) {
      if (f.move) { if (f.move === 'slide') { m.slide = true; m.longJump = true; } else m[f.move] = true; if (R.moves.indexOf(f.move) < 0) R.moves.push(f.move); }
      if (f.pips) t.pips += f.pips;
      if (f.run) run += f.run; if (f.jump) jump += f.jump;
      if (f.day) R.day += f.day; if (f.dust) R.dust += f.dust; if (f.magnet) R.magnet += f.magnet;
      if (f.glassTime) R.glassTime += f.glassTime; if (f.beaconTime) R.beaconTime += f.beaconTime;
      if (f.fallCost) R.fallCost += f.fallCost; if (f.saves) R.saves += f.saves; if (f.vault) R.vault += f.vault;
      if (f.glideSink) t.glideSink += f.glideSink; if (f.air) t.airControl += f.air * 0.6;
      if (f.grip) t.wallSlide *= (1 - Math.min(0.8, f.grip)); if (f.coyote) t.coyote += f.coyote; if (f.diveBoost) t.diveBoost += f.diveBoost;
    });
    if ((m.airJump || m.climb) && t.pips < 1) t.pips = 1;
    if (!m.airJump && !m.climb) t.pips = 0;
    t.pips = Math.min(4, t.pips); t.glideSink = Math.max(1, t.glideSink); R.fallCost = Math.max(2, R.fallCost);
    t.runSpeed *= run; t.maxSpeed *= run; t.jumpHeight *= jump; t.apexTime *= Math.sqrt(jump);
    return { m: m, t: t, R: R };
  }

  /* ---------------- the banner ---------------- */
  function dayStamp(d) { d = d || new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayNumber(d) { d = d || new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
  function featured(d) { var f = CLIMBERS.filter(function (c) { return c.rarity === 5; }); return f[dayNumber(d) % f.length]; }
  function rate5(pity) { return pity + 1 >= HARD_PITY ? 1 : pity + 1 >= SOFT_PITY ? 0.025 + (pity + 2 - SOFT_PITY) * 0.065 : 0.025; }
  function pool(rarity) { return CLIMBERS.concat(RELICS).filter(function (x) { return x.rarity === rarity && x.id !== 'pip'; }); }
  function rollOne(save, rnd, feat, force4) {
    var r5 = rate5(save.pity5), x = rnd(), rarity = x < r5 ? 5 : (x < r5 + 0.13 || save.pity4 + 1 >= 10 || force4) ? 4 : 3, item;
    if (save.pulls === 0) {                                    // the very first star is always a new companion
      save.pulls++; save.pity5++; save.pity4 = 0;
      return grant(save, pick(pool(4).filter(function (q) { return q.type === 'climber'; }), rnd));
    }
    if (rarity === 5) { save.pity5 = 0; save.pity4 = 0; item = (feat && rnd() < 0.5) ? feat : pick(pool(5), rnd); }
    else if (rarity === 4) { save.pity5++; save.pity4 = 0; var p4 = pool(4), cl = p4.filter(function (q) { return q.type === 'climber'; }), re = p4.filter(function (q) { return q.type === 'relic'; }); item = pick(rnd() < 0.5 ? cl : re, rnd); }
    else { save.pity5++; save.pity4++; item = pick(pool(3), rnd); }
    save.pulls++;
    return grant(save, item);
  }
  function pick(a, rnd) { return a[Math.min(a.length - 1, Math.floor(rnd() * a.length))]; }
  function grant(save, item) {
    var res = { id: item.id, type: item.type, rarity: item.rarity, isNew: false, up: 0, refund: null };
    if (item.type === 'climber') {
      var c = save.climbers[item.id];
      if (!c) { save.climbers[item.id] = { stars: 0, lv: 1 }; res.isNew = true; }
      else if (c.stars < MAX_STARS) { c.stars++; res.up = c.stars; }
      else { var d = item.rarity === 5 ? 150 : 40; save.dust += d; res.refund = { dust: d }; }
    } else {
      var rl = save.relics[item.id];
      if (!rl) { save.relics[item.id] = { lv: 1 }; res.isNew = true; }
      else if (rl.lv < MAX_RELIC) { rl.lv++; res.up = rl.lv; }
      else if (item.rarity === 3) { save.glass += 60; res.refund = { glass: 60 }; }
      else { var d2 = item.rarity === 5 ? 150 : 40; save.dust += d2; res.refund = { dust: d2 }; }
    }
    return res;
  }
  function pull(save, n, rnd, date) {
    var cost = COST * n; if (save.dust < cost) return null;
    save.dust -= cost; rnd = rnd || Math.random;
    var feat = featured(date), out = [], had4 = false;
    for (var i = 0; i < n; i++) { var r = rollOne(save, rnd, feat, n >= 10 && i === n - 1 && !had4); if (r.rarity >= 4) had4 = true; out.push(r); }
    bump(save, 'pulls', n, date);
    return out;
  }

  /* ---------------- levelling ---------------- */
  function levelCost(lv) { return 50 + lv * 40; }
  function levelUp(save, cid) { var c = save.climbers[cid]; if (!c || c.lv >= MAX_LEVEL) return false; var cost = levelCost(c.lv); if (save.glass < cost) return false; save.glass -= cost; c.lv++; return true; }

  /* ---------------- a finished run ---------------- */
  function settle(save, run, date) {
    // run: { realm, shards, beacons, beaconsTotal, vaults:[kinds], extracted, falls, timeLeft, dustBonus, vaultBonus }
    var realm = REALMS[run.realm], mul = realm.mul * (1 + (run.dustBonus || 0));
    var base = run.shards * 0.6 + run.beacons * 35 + run.vaults.length * 50 * (1 + (run.vaultBonus || 0));
    var bonus = run.extracted ? 1 + 0.15 * run.beacons : 0.5;
    var dust = Math.round(base * bonus * mul), glass = Math.round(run.shards * realm.mul * (run.extracted ? 1 : 0.5));
    var before = rankOf(save.xp).rank;
    save.dust += dust; save.glass += glass; save.xp += dust;
    var st = save.stats; st.runs++; st.beacons += run.beacons; st.vaults += run.vaults.length; st.glass += run.shards; st.falls += run.falls;
    run.vaults.forEach(function (k) { st.vk[k] = (st.vk[k] || 0) + 1; });
    if (run.extracted) { st.extracts++; if (run.beacons >= run.beaconsTotal) st.perfect[run.realm] = (st.perfect[run.realm] || 0) + 1; if (run.falls === 0) st.clean++; if (run.timeLeft >= 45) st.early++; }
    if (dust > st.best) st.best = dust;
    bump(save, 'beacons', run.beacons, date); bump(save, 'glass', run.shards, date); bump(save, 'vaults', run.vaults.length, date); if (run.extracted) bump(save, 'extracts', 1, date);
    var after = rankOf(save.xp).rank, rankDust = 0;
    for (var r = before + 1; r <= after; r++) rankDust += 100;
    save.dust += rankDust;
    return { dust: dust, glass: glass, bonus: bonus, mul: mul, rankFrom: before, rankTo: after, rankDust: rankDust, unlocked: REALMS.filter(function (q) { return q.rank > before && q.rank <= after; }) };
  }

  /* ---------------- missions ---------------- */
  function own(save) { return Object.keys(save.climbers).length; }
  var MISSIONS = [
    { id: 'm-first', name: 'First light', text: 'Extract from an expedition.', dust: 200, n: 1, of: function (s) { return s.stats.extracts; } },
    { id: 'm-b10', name: 'Kindler', text: 'Light 10 beacons.', dust: 200, n: 10, of: function (s) { return s.stats.beacons; } },
    { id: 'm-b50', name: 'Keeper of flames', text: 'Light 50 beacons.', dust: 500, n: 50, of: function (s) { return s.stats.beacons; } },
    { id: 'm-v1', name: 'Lockpick', text: 'Open a vault.', dust: 150, n: 1, of: function (s) { return s.stats.vaults; } },
    { id: 'm-v15', name: 'Tomb auditor', text: 'Open 15 vaults.', dust: 500, n: 15, of: function (s) { return s.stats.vaults; } },
    { id: 'm-vk', name: 'Every door', text: 'Open a chimney vault, a pillar vault and an islet vault.', dust: 400, n: 3, of: function (s) { return (s.stats.vk.chimney ? 1 : 0) + (s.stats.vk.pillar ? 1 : 0) + (s.stats.vk.islet ? 1 : 0); } },
    { id: 'm-g500', name: 'Glazier', text: 'Collect 500 star-glass.', dust: 200, n: 500, of: function (s) { return s.stats.glass; } },
    { id: 'm-g3000', name: 'Window on the sky', text: 'Collect 3,000 star-glass.', dust: 600, n: 3000, of: function (s) { return s.stats.glass; } },
    { id: 'm-p10', name: 'Wishing', text: 'Call 10 stars.', dust: 200, n: 10, of: function (s) { return s.pulls; } },
    { id: 'm-p60', name: 'Stargazer', text: 'Call 60 stars.', dust: 600, n: 60, of: function (s) { return s.pulls; } },
    { id: 'm-c3', name: 'Company', text: 'Have 3 climbers.', dust: 200, n: 3, of: own },
    { id: 'm-c6', name: 'Expedition', text: 'Have 6 climbers.', dust: 400, n: 6, of: own },
    { id: 'm-c9', name: 'Everyone', text: 'Have all 9 climbers.', dust: 1000, n: 9, of: own },
    { id: 'm-clean', name: 'Sure-footed', text: 'Extract without falling once.', dust: 250, n: 1, of: function (s) { return s.stats.clean; } },
    { id: 'm-early', name: 'Home for supper', text: 'Extract with 45 seconds of daylight left.', dust: 250, n: 1, of: function (s) { return s.stats.early; } },
    { id: 'm-pf0', name: 'Shoals alight', text: 'Light every beacon in Dawn Shoals and extract.', dust: 300, n: 1, of: function (s) { return s.stats.perfect[0] || 0; } },
    { id: 'm-pf1', name: 'Reach alight', text: 'Light every beacon in Gilded Reach and extract.', dust: 500, n: 1, of: function (s) { return s.stats.perfect[1] || 0; } },
    { id: 'm-pf2', name: 'Crown alight', text: 'Light every beacon in the Crown of Storms and extract.', dust: 800, n: 1, of: function (s) { return s.stats.perfect[2] || 0; } },
    { id: 'm-r3', name: 'Seasoned', text: 'Reach rank 3.', dust: 200, n: 3, of: function (s) { return rankOf(s.xp).rank; } },
    { id: 'm-r6', name: 'Veteran', text: 'Reach rank 6.', dust: 400, n: 6, of: function (s) { return rankOf(s.xp).rank; } }
  ];
  var DAILY_POOL = [
    { k: 'beacons', n: 4, name: 'Light 4 beacons' }, { k: 'beacons', n: 7, name: 'Light 7 beacons' },
    { k: 'glass', n: 120, name: 'Collect 120 star-glass' }, { k: 'glass', n: 200, name: 'Collect 200 star-glass' },
    { k: 'extracts', n: 2, name: 'Extract twice' }, { k: 'vaults', n: 2, name: 'Open 2 vaults' }, { k: 'pulls', n: 3, name: 'Call 3 stars' }
  ];
  function dailies(date) { var n = dayNumber(date), out = [], used = {}; for (var i = 0; out.length < 3; i++) { var d = DAILY_POOL[(n * 7 + i * 3) % DAILY_POOL.length]; if (used[d.k]) continue; used[d.k] = 1; out.push({ id: 'd-' + d.k, k: d.k, n: d.n, name: d.name, dust: 80 }); } return out; }
  function rollDay(save, date) { var st = dayStamp(date); if (save.daily.day !== st) save.daily = { day: st, prog: {}, claimed: {} }; }
  function bump(save, k, n, date) { if (!n) return; rollDay(save, date); save.daily.prog[k] = (save.daily.prog[k] || 0) + n; }
  function missionList(save, date) {
    rollDay(save, date);
    var out = dailies(date).map(function (d) { var have = Math.min(d.n, save.daily.prog[d.k] || 0); return { id: d.id, daily: true, name: d.name, text: 'Today', dust: d.dust, have: have, n: d.n, done: have >= d.n, claimed: !!save.daily.claimed[d.id] }; });
    MISSIONS.forEach(function (m) { var have = Math.min(m.n, m.of(save)); out.push({ id: m.id, daily: false, name: m.name, text: m.text, dust: m.dust, have: have, n: m.n, done: have >= m.n, claimed: !!save.claimed[m.id] }); });
    return out;
  }
  function claim(save, id, date) {
    var m = missionList(save, date).filter(function (q) { return q.id === id; })[0];
    if (!m || !m.done || m.claimed) return 0;
    if (m.daily) save.daily.claimed[id] = 1; else save.claimed[id] = 1;
    save.dust += m.dust; return m.dust;
  }
  function claimable(save, date) { return missionList(save, date).filter(function (m) { return m.done && !m.claimed; }).length; }

  var api = { CLIMBERS: CLIMBERS, RELICS: RELICS, REALMS: REALMS, byId: byId, MOVE_TEXT: MOVE_TEXT, fxText: fxText, COST: COST, MAX_STARS: MAX_STARS, MAX_RELIC: MAX_RELIC, MAX_LEVEL: MAX_LEVEL, SLOTS: SLOTS, HARD_PITY: HARD_PITY,
    fresh: fresh, load: load, persist: persist, rankOf: rankOf, effectsOf: effectsOf, build: build, featured: featured, rate5: rate5, pull: pull, grant: grant,
    levelCost: levelCost, levelUp: levelUp, settle: settle, missionList: missionList, claim: claim, claimable: claimable, dayStamp: dayStamp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Data = api;
})(typeof window !== 'undefined' ? window : this);
