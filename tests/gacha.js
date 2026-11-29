// The banners, the exchange, the kit builder, payouts, the Path, errands, the daily, deeds and the save. usage: node tests/gacha.js
const D = require('../js/data.js'), S = require('../js/sim.js');
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('F', msg); } };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const day = n => new Date(2026, 0, 1 + n, 12), other = { starfall: 'reliquary', reliquary: 'starfall' };

// rates and pity over many pulls, on each banner by itself; the other banner's pity must not move
const all = D.fresh(); all.dust = 1e9;
D.BANNERS.forEach((bn, bi) => {
  const rnd = rng(7 + bi), s = D.fresh(); s.dust = 1e9; const cnt = { 3: 0, 4: 0, 5: 0 }; let since5 = 0, worst5 = 0, since4 = 0, worst4 = 0, N = 0, feat = 0, own4 = 0, n4 = 0;
  const f = D.featured(day(3), bn.id); ok(f.rarity === 5 && f.type === bn.type, bn.id + ' features a five-star ' + bn.type);
  for (let i = 0; i < 4000; i++) { const out = D.pull(s, 10, rnd, day(3), bn.id); ok(out.length === 10, 'ten results'); ok(out.some(r => r.rarity >= 4), 'a ten-pull holds a 4-star or better');
    out.forEach(r => { N++; cnt[r.rarity]++; since5++; since4++; if (r.rarity === 5) { worst5 = Math.max(worst5, since5); since5 = 0; ok(r.type === bn.type, bn.id + ' five-stars are all ' + bn.type + 's'); if (r.id === f.id) feat++; } if (r.rarity >= 4) { worst4 = Math.max(worst4, since4); since4 = 0; } if (r.rarity === 4 && i > 0) { n4++; if (r.type === bn.type) own4++; }
      if (r.rarity === 3) ok(r.type === 'relic', 'three-stars are relics'); ok(D.byId[r.id].rarity === r.rarity, 'rarity matches item'); ok(r.id !== 'pip', 'the starter is not on the banner'); }); }
  console.log(bn.id, 'pulls', N, '5-star', (cnt[5] / N * 100).toFixed(2) + '%', '4-star', (cnt[4] / N * 100).toFixed(2) + '%', 'featured share', (feat / cnt[5] * 100).toFixed(0) + '%', 'own-kind 4-stars', (own4 / n4 * 100).toFixed(0) + '%', 'longest wait for 5-star', worst5, 'for 4-star+', worst4);
  ok(worst5 <= D.HARD_PITY, 'hard pity holds'); ok(worst4 <= 10, '4-star within ten'); ok(cnt[5] / N > 0.03 && cnt[5] / N < 0.06, '5-star rate in range'); ok(cnt[4] / N > 0.12 && cnt[4] / N < 0.2, '4-star rate in range');
  ok(Math.abs(feat / cnt[5] - 0.5) < 0.04, 'the featured star is exactly half of the five-stars, as the sheet says'); ok(Math.abs(own4 / n4 - (bn.type === 'climber' ? 0.6 : 0.75)) < 0.03, 'four-star split');
  ok(s.pity[other[bn.id]].pity5 === 0 && s.pity[other[bn.id]].pity4 === 0, 'the other banner keeps its own pity'); ok(s.motes >= N, 'a mote for every call');
  D.CLIMBERS.forEach(c => ok(!s.climbers[c.id] || s.climbers[c.id].stars <= D.MAX_STARS, 'stars capped')); D.RELICS.forEach(r => ok(!s.relics[r.id] || s.relics[r.id].lv <= D.MAX_RELIC, 'relic level capped'));
  for (let i = 0; i < 1500; i++) D.pull(all, 10, rnd, day(i), bn.id);
});
ok(Object.keys(all.climbers).length === D.CLIMBERS.length, 'every climber can be pulled'); ok(Object.keys(all.relics).length === D.RELICS.length, 'every relic can be pulled');
{ const fs = { starfall: {}, reliquary: {} }; for (let i = 0; i < 30; i++) for (const b in fs) fs[b][D.featured(day(i), b).id] = 1; ok(Object.keys(fs.starfall).length === 3 && Object.keys(fs.reliquary).length === 5, 'every five-star takes a turn as the featured one'); }
// pity carries between calls on one banner and is certain by the fiftieth
{ const s = D.fresh(); s.dust = 1e9; s.pulls = 1; s.pity.reliquary.pity5 = 49; const r = D.pull(s, 1, () => 0.999, day(0), 'reliquary')[0]; ok(r.rarity === 5 && r.type === 'relic' && s.pity.reliquary.pity5 === 0 && s.pity.starfall.pity5 === 0, 'the fiftieth call is a five-star');
  s.pity.starfall.pity4 = 9; ok(D.pull(s, 1, () => 0.999, day(0), 'starfall')[0].rarity === 4, 'the tenth call is a four-star'); ok(D.pull(s, 1, () => 0.999, day(0))[0].rarity === 3 && s.pity.starfall.pity5 === 2, 'the default banner is Starfall'); }
// the first star ever called is a four-star climber, on either banner
for (let i = 0; i < 40; i++) { const f = D.fresh(); const o = D.pull(f, 1, rng(100 + i), day(0), i & 1 ? 'reliquary' : 'starfall')[0]; ok(o.rarity === 4 && o.type === 'climber' && o.isNew, 'first call is a new four-star climber'); }
// cannot pull without stardust; a single costs COST
const rnd = rng(7), p = D.fresh(); p.dust = 99; ok(D.pull(p, 1, rnd) === null && p.dust === 99, 'no pull without stardust'); p.dust = 100; ok(D.pull(p, 1, rnd).length === 1 && p.dust <= 250 && p.motes === 1, 'one pull costs 100 and leaves a mote');

// a save from before the second banner
{ const old = { v: 1, dust: 1234, glass: 55, xp: 2450 + 300, climbers: { pip: { stars: 2, lv: 3 }, wren: { stars: 0, lv: 1 } }, relics: { candle: { lv: 2 } }, active: 'wren', slots: ['candle', null, null], pity5: 31, pity4: 4, pulls: 40, realm: 2, tutorial: 0, mute: true,
    stats: { runs: 9, extracts: 7, beacons: 20, vaults: 4, glass: 500, falls: 3, vk: { chimney: 2 }, perfect: { 0: 2, 2: 1 }, best: 400, clean: 1, early: 1 }, claimed: { 'm-first': 1, 'm-pf2': 1 }, daily: { day: '', prog: {}, claimed: {} }, seen: {} };
  const s = D.load({ getItem() { return JSON.stringify(old); } });
  ok(s.v === 2 && s.pity.starfall.pity5 === 31 && s.pity.starfall.pity4 === 4 && s.pity.reliquary.pity5 === 0 && s.pity5 === undefined && s.pity4 === undefined, 'old pity moves to Starfall');
  ok(s.dust === 1234 && s.glass === 55 && s.motes === 0 && s.active === 'wren' && s.mute === true && s.climbers.pip.stars === 2 && s.relics.candle.lv === 2, 'old save keeps what it had');
  ok(D.rankOf(s.xp).rank === 6, 'old rank is kept, got ' + D.rankOf(s.xp).rank); ok(s.stats.perfect[3] === 1 && !s.stats.perfect[2] && s.claimed['m-pf3'] && !s.claimed['m-pf2'], 'the Crown of Storms follows its new number'); ok(s.realm === 1 && D.REALMS[s.realm].rank <= D.rankOf(s.xp).rank, 'and the picker rests on a realm that is open');
  ok(s.opt.haptics === true && s.opt.sens === 1 && s.opt.invertY === false && s.opt.lefty === false && s.stats.wisps === 0 && s.stats.grades && s.lore === 0 && s.buddy === null && s.trail === null, 'new fields arrive with their defaults');
  ok(D.pull(s, 1, rnd, day(0)) && s.pity.starfall.pity5 === 32 || s.pity.starfall.pity5 === 0, 'an old save can call'); const got = D.pathSync(s); ok(got.length === 5 && s.path === 6, 'an old save is paid the Path it has already walked'); ok(D.settle(s, { realm: 2, shards: 10, beacons: 1, beaconsTotal: 5, vaults: [], extracted: true, falls: 0, timeLeft: 9 }).dust > 0, 'and can settle a run');
  const again = D.load({ getItem() { return JSON.stringify(s); } }); ok(JSON.stringify(again) === JSON.stringify(s), 'migrating twice changes nothing'); }

// the exchange
{ const s = D.fresh(); ok(D.exchange(s, 'nyx') === null, 'no trade without motes'); s.motes = 160 + 50 + 12 + 12;
  let r = D.exchange(s, 'nyx'); ok(r && r.isNew && s.climbers.nyx && s.motes === 74, 'a five-star costs 160'); r = D.exchange(s, 'piton'); ok(r && r.isNew && s.relics.piton.lv === 1 && s.motes === 24, 'a four-star costs 50');
  r = D.exchange(s, 'candle'); ok(r && s.motes === 12, 'a three-star costs 12'); r = D.exchange(s, 'pip'); ok(r && r.up === 1 && s.climbers.pip.stars === 1 && s.motes === 0, 'the exchange is where Pip earns stars'); ok(s.stats.trades === 4 && D.exchange(s, 'zzz') === null, 'trades counted');
  s.motes = 1000; s.relics.candle.lv = D.MAX_RELIC; ok(D.maxed(s, 'candle') && D.exchange(s, 'candle') === null && s.motes === 1000, 'nothing to buy once complete'); r = D.exchange(s, 'candle'); s.relics.piton.lv = 4; r = D.exchange(s, 'piton'); ok(r.up === 5 && !r.refund, 'a duplicate levels up');
  D.byId; D.CLIMBERS.concat(D.RELICS).forEach(x => ok(D.moteCost(x.id) === D.MOTE_COST[x.rarity], 'price by rarity')); }
// over-cap duplicates come back as currency and motes
{ const s = D.fresh(); s.climbers.nyx = { stars: 5, lv: 1 }; s.climbers.wren = { stars: 5, lv: 1 }; s.relics.candle = { lv: 5 }; s.relics.codex = { lv: 5 };
  let r = D.grant(s, D.byId.nyx); ok(r.refund.dust === 150 && r.refund.motes === 40 && s.dust === 450 && s.motes === 40, 'five-star climber refund'); r = D.grant(s, D.byId.wren); ok(r.refund.dust === 40 && r.refund.motes === 10, 'four-star refund');
  r = D.grant(s, D.byId.candle); ok(r.refund.glass === 60 && r.refund.motes === 2 && !r.refund.dust && s.glass === 60, 'three-star relic refund'); r = D.grant(s, D.byId.codex); ok(r.refund.dust === 150 && s.motes === 92, 'five-star relic refund'); }

// every kit builds a sane controller config, and every climber's signature moves are on: each climber, each companion, a spread of loadouts
const full = () => { const sv = D.fresh(); D.CLIMBERS.forEach(c => sv.climbers[c.id] = { stars: 5, lv: 10 }); D.RELICS.forEach(r => sv.relics[r.id] = { lv: 5 }); return sv; };
const loadouts = [[null, null, null], ['dawnblade', 'crest', 'tonic'], ['sunmead', 'windlass', 'tidecaller'], ['zephyr', 'piton', 'codex'], ['fletch', 'tonic', 'threader'], ['fare', 'wispward', 'standard'], ['aegis', 'supper', 'feather'], ['candle', 'wand', 'keyring']];
for (let i = 0; i < D.RELICS.length; i += 3) loadouts.push([D.RELICS[i].id, (D.RELICS[i + 1] || {}).id || null, (D.RELICS[i + 2] || {}).id || null]);
let builds = 0, lo = { run: 99, jump: 99 }, hi = { run: 0, jump: 0 };
D.CLIMBERS.forEach(c => [null].concat(D.CLIMBERS.map(b => b.id)).forEach(b => { if (b === c.id) return; const sv = full(); sv.active = c.id; sv.buddy = b;
  loadouts.forEach(sl => { sv.slots = sl; const k = D.build(sv, S); builds++; lo.run = Math.min(lo.run, k.t.runSpeed); hi.run = Math.max(hi.run, k.t.runSpeed); lo.jump = Math.min(lo.jump, k.t.jumpHeight); hi.jump = Math.max(hi.jump, k.t.jumpHeight);
    ok(k.m.ledge && k.m.wallKick, 'base kit kept'); ok(k.t.runSpeed >= 6 && k.t.runSpeed <= 10.5 && k.t.jumpHeight >= 2.1 && k.t.jumpHeight <= 3.8, 'tuning in range ' + c.id + '+' + b + ' ' + sl); ok(k.t.pips >= 0 && k.t.pips <= 4 && k.t.pips === Math.round(k.t.pips), 'pips');
    ok(k.R.fallCost >= 2 && k.t.glideSink >= 1 && k.t.wallSlide > 0.3, 'floors'); ok(isFinite(k.t.apexTime) && k.R.glassTime > 0, 'finite');
    ok(k.R.ringTime >= 1.5 && k.R.ringTime < 5 && k.R.wispPay >= 0 && k.R.wispPay < 3 && k.R.dust <= D.DUST_CAP + 1e-9 && k.R.wispGuard >= 0 && k.R.wispGuard <= 4 && k.R.flowGain >= 1 && k.R.flowGain < 2.5 && k.R.flowHold >= 1 && k.R.flowHold < 2, 'new run numbers in range');
    for (const key in k.R) if (key !== 'moves') ok(typeof k.R[key] === 'number' && isFinite(k.R[key]), 'R.' + key + ' is a number');
    c.kit.forEach(f => { if (f.move) ok(f.move === 'slide' ? k.m.slide && k.m.longJump : k.m[f.move], c.id + ' has ' + f.move); }); }); }));
console.log('builds', builds, 'run', lo.run.toFixed(2) + '..' + hi.run.toFixed(2), 'jump', lo.jump.toFixed(2) + '..' + hi.jump.toFixed(2));
const base = D.build(D.fresh(), S); ok(!base.m.glide && !base.m.dive && !base.m.airJump && base.t.pips === 0, 'the starter has the starting kit only');
ok(base.R.ringTime === 1.5 && base.R.wispPay === 0 && base.R.wispGuard === 0 && base.R.flowGain === 1 && base.R.flowHold === 1, 'new run numbers default');
// families: two of a kind, then three
{ D.RELICS.forEach(r => ok(D.setById[r.set], r.id + ' belongs to a family')); const per = {}; D.RELICS.forEach(r => per[r.set] = (per[r.set] || 0) + 1); D.SETS.forEach(s => ok(per[s.id] >= 6, s.id + ' has at least six relics')); ok(D.RELICS.length === 25, 'twenty-five relics');
  const s = D.fresh(); ['tonic', 'fletch', 'threader', 'candle', 'torch', 'keyring', 'supper', 'feather', 'vaultkey', 'tithe', 'draught', 'fare'].forEach(id => s.relics[id] = { lv: 1 });
  const b0 = D.build(s, S); s.slots = ['tonic', null, null]; const b1 = D.build(s, S); s.slots = ['tonic', 'fletch', null]; const b2 = D.build(s, S); s.slots = ['tonic', 'fletch', 'threader']; const b3 = D.build(s, S);
  ok(Math.abs(b2.t.airControl - b1.t.airControl - (0.1 + 0.12) * 0.6) < 1e-9, 'two of Gale adds air control'); ok(!b2.m.airJump && b3.m.airJump && b3.t.pips === 2 && b0.t.pips === 0, 'three of Gale teach an air jump and a second');
  ok(D.setsOf(s).filter(q => q.id === 'gale')[0].n === 3 && D.setsOf(s, ['tonic', 'candle', null]).every(q => q.n < 2), 'families counted');
  s.slots = ['candle', 'torch', null]; ok(D.build(s, S).R.day === 6 + 8, 'two of Lamplight'); s.slots = ['candle', 'torch', 'keyring']; let k = D.build(s, S); ok(k.R.day === 14 && k.R.beaconTime === 28 && Math.abs(k.R.glassTime - 0.72) < 1e-9, 'three of Lamplight');
  s.slots = ['supper', 'feather', 'vaultkey']; k = D.build(s, S); ok(k.R.fallCost === 5 && k.R.saves === 1 && Math.abs(k.R.vault - 0.7) < 1e-9, 'three of Keystone'); s.slots = ['tithe', 'draught', 'fare']; k = D.build(s, S); ok(Math.abs(k.R.flowGain - 1.3) < 1e-9 && k.R.wispGuard === 1 && Math.abs(k.R.dust - 0.16) < 1e-9 && k.R.wispPay === 0.5, 'three of Cloudtide');
  s.slots = ['tonic', 'tonic', 'fletch']; ok(D.setsOf(s).filter(q => q.id === 'gale')[0].n === 2 && D.build(s, S).t.jumpHeight === b1.t.jumpHeight, 'a relic carried twice counts once'); s.slots = ['zzz', 'codex', null]; ok(D.build(s, S).R.day === 0, 'a relic you do not own does nothing'); }
// companions
{ const s = full(); s.active = 'pip'; s.slots = [null, null, null]; const alone = D.build(s, S);
  D.CLIMBERS.forEach(c => { ok(c.aura && D.fxText(c.aura).length > 2 && !c.aura.move, c.id + ' has an aura'); });
  s.buddy = 'wren'; ok(Math.abs(D.build(s, S).t.runSpeed / alone.t.runSpeed - 1.07 / 1.04) < 1e-9, 'Wren lends run speed'); s.buddy = 'aurelian'; ok(D.build(s, S).R.saves === alone.R.saves + 1, 'Aurelian lends a caught fall'); s.buddy = 'garrick'; ok(D.build(s, S).R.wispGuard === 1, 'Garrick wards a wisp');
  s.buddy = 'pip'; ok(JSON.stringify(D.build(s, S)) === JSON.stringify(alone), 'nobody is their own companion'); ok(D.build(s, S, 'pip', null, 'nyx').R.flowHold === alone.R.flowHold + 0.25 && JSON.stringify(D.build(s, S, 'pip', null, null)) === JSON.stringify(alone), 'build takes a companion');
  const f = D.fresh(); f.buddy = 'nyx'; ok(D.build(f, S).R.dust === 0, 'a companion you do not have lends nothing'); ok(!D.setBuddy(f, 'nyx') && !D.setBuddy(f, 'pip') && f.buddy === 'nyx', 'cannot bring someone you do not have, or the leader');
  f.climbers.wren = { stars: 0, lv: 1 }; ok(D.setBuddy(f, 'wren') && f.buddy === 'wren' && D.setLead(f, 'wren') && f.active === 'wren' && f.buddy === 'pip', 'leading your companion swaps the two'); ok(D.setBuddy(f, null) && f.buddy === null && !D.setLead(f, 'nyx'), 'send them home'); }
// text for every effect, including the new ones
D.CLIMBERS.forEach(c => c.kit.concat(c.stars, [c.aura]).forEach(f => ok(D.fxText(f).length > 2, 'text for ' + JSON.stringify(f)))); D.RELICS.forEach(r => r.fx.concat([r.per]).forEach(f => ok(D.fxText(f).length > 2, 'text for ' + JSON.stringify(f))));
D.SETS.forEach(s => s.two.concat(s.three).forEach(f => ok(D.fxText(f).length > 2, 'text for ' + JSON.stringify(f))));
['ringTime', 'wispPay', 'wispGuard', 'flowGain', 'flowHold'].forEach(k => { const f = {}; f[k] = 1; ok(D.fxText(f).length > 8, 'text for ' + k); let used = false; D.RELICS.forEach(r => r.fx.concat([r.per]).forEach(q => { if (q[k]) used = true; })); ok(used, 'a relic uses ' + k); });
ok(D.fxText({ wispGuard: 2 }).indexOf('2') > 0, 'plural wisp guard');

// realms and rank
ok(D.REALMS.length === 5 && D.REALMS.every((r, i) => r.id === i && r.name && r.line && r.theme), 'five realms'); ok(D.REALMS.map(r => r.rank).join() === '1,4,7,11,16' && D.REALMS.map(r => r.mul).join() === '1,1.1,1.2,1.3,1.4' && D.REALMS.map(r => r.day).join() === '150,115,120,140,150' && D.REALMS.map(r => r.theme).join() === 'dawn,gilded,frost,storm,hollow', 'realm table');
// pacing, measured through settle() on real maps rather than assumed: a competent full clear with no gear
{ const Wd = require('../js/world.js'), pay = [];
  for (let realm = 0; realm < 5; realm++) { let sum = 0; const N = 30;
    for (let s = 1; s <= N; s++) { const T = Wd.Isles(s * 613 + realm, realm), kinds = T.vaults.filter(v => v.kind === 'cache' || v.kind === 'chimney').map(v => v.kind);
      sum += D.settle(D.fresh(), { realm, shards: Math.round(T.shards.length * 0.5), beacons: T.beacons.length, beaconsTotal: T.beacons.length, vaults: kinds, vaultsTotal: T.vaults.length, extracted: true, falls: 1, timeLeft: 20, wisps: Math.round(T.wisps.length * 0.3), rings: Math.round(T.rings.length * 0.4), errandsDone: ['a'], errandsTotal: 3 }).dust; }
    pay.push(sum / N); }
  console.log('competent full clear, no gear, stardust by realm:', pay.map(Math.round).join(' / '), '| calls:', pay.map(p => (p / D.COST).toFixed(1)).join(' / '));
  ok(pay[0] / D.COST >= 2 && pay[0] / D.COST <= 4.5, 'a first-realm clear buys two to four calls'); ok(pay[4] / D.COST <= 13, 'a last-realm clear buys no more than a ten-call and change'); ok(pay[4] / pay[0] < 4, 'pay grows less than fourfold across the realms');
  for (let i = 1; i < 5; i++) ok(pay[i] > pay[i - 1], 'each realm pays more than the last');
  let xp = 0, runs = 0, first = {}; while (D.rankOf(xp).rank < D.REALMS[4].rank && runs < 999) { const r = D.rankOf(xp).rank, realm = D.REALMS.filter(q => q.rank <= r).pop(); xp += pay[realm.id]; runs++; if (!first[D.rankOf(xp).rank]) first[D.rankOf(xp).rank] = runs; }
  console.log('full clears to open each realm:', D.REALMS.map(r => first[r.rank] || 0).join(' / ')); ok(first[D.REALMS[1].rank] >= 3 && first[D.REALMS[1].rank] <= 9, 'the second realm takes a handful of runs'); ok(runs >= 60 && runs <= 160, 'the last realm takes 60 to 160 clears');
  ok(D.rankOf(1e9).rank === D.MAX_RANK, 'rank is capped'); for (let r = 1; r < 29; r++) ok(D.rankNeed(r + 1) >= D.rankNeed(r), 'each rank asks at least as much as the last'); }

// a run pays out, ranks up and feeds missions; the save survives a round trip
const q = D.fresh(), mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
const res = D.settle(q, { realm: 0, shards: 100, beacons: 3, beaconsTotal: 3, vaults: ['chimney', 'pillar'], extracted: true, falls: 0, timeLeft: 50, dustBonus: 0, vaultBonus: 0 });
ok(res.dust === Math.round((40 + 75 + 80) * 1.45 * 1.05) && res.dusk === 0.05, 'run payout: glass 0.4, beacons 25, vaults 40, every beacon x1.45, 5% for 50 s of daylight: ' + res.dust); ok(res.rankTo >= 2 && res.rankFrom === 1, 'ranked up'); ok(res.rankRewards.length === res.rankTo - 1 && res.rankRewards[0].rank === 2 && res.rankRewards[0].dust === 150 && /stardust/.test(res.rankRewards[0].label), 'rank reward returned');
ok(q.dust === 300 + res.dust + res.rankRewards.reduce((a, r) => a + (r.dust || 0), 0), 'dust banked'); ok(res.glass === 100 && q.glass === 100 && q.xp === res.dust, 'glass and xp banked');
ok(res.memory === null && res.dailyFirst === false && res.errandDust === 0 && Array.isArray(res.unlocked), 'result shape');
const lost = D.settle(D.fresh(), { realm: 0, shards: 50, beacons: 3, beaconsTotal: 3, vaults: [], extracted: false, falls: 2, timeLeft: 0 }); ok(lost.dust === Math.round((20 + 75) * 1.45 * 0.5) && lost.glass === 25 && lost.grade === 'D', 'nightfall keeps exactly half, beacons and all');
// the new lines of the tally
{ const s = D.fresh(), run = { realm: 2, shards: 10, beacons: 0, beaconsTotal: 4, vaults: ['cache', 'pillar'], extracted: true, falls: 0, timeLeft: 0, dustBonus: 0.5, vaultBonus: 1, wisps: 5, wispPay: 0.5, rings: 6, flowPeak: 1, errandsDone: ['e-wisps', 'e-rings'], errandsTotal: 3, memory: false, daily: false, payMul: 2, glassMul: 2 };
  const r = D.settle(s, run, day(0)); ok(r.haul === Math.round((4 + 55 * 2 + 5 * 3 * 1.5 + 12) * 1.2 * 1.4 * 2), 'caches pay 15, wisps 3, rings 2, and +stardust stops at the cap: ' + r.haul); ok(r.errandDust === Math.round(2 * 30 * 1.2) && r.dust === r.haul + r.errandDust, 'errands pay 30 times the realm'); ok(r.glass === Math.round(10 * 1.2 * 2), 'glass multiplier');
  ok(Math.abs(r.mul - 1.2 * 1.4 * 2) < 1e-9 && r.bonus === 1, 'multipliers reported'); ok(s.stats.wisps === 5 && s.stats.rings === 6 && s.stats.flows === 1 && s.stats.errands === 2 && s.stats.vk.cache === 1 && s.stats.vaults === 2, 'new stats counted'); ok(s.daily.prog.wisps === 5 && s.daily.prog.rings === 6 && s.daily.prog.errands === 2 && s.daily.prog.flows === 1, 'new daily keys counted');
  const bare = D.settle(D.fresh(), { realm: 0, shards: 0, beacons: 0, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 0 }); ok(bare.dust === 0 && bare.rankRewards.length === 0, 'a run can be worth nothing'); }
// rules found wanting in review
{ ok(D.RATES.five === 0.025 && D.RATES.four === 0.13 && D.RATES.soft === 36 && D.RATES.hard === 50, 'the published rates are the ones in the code'); ok(D.rate5(0) === 0.025 && D.rate5(34) === 0.025 && D.rate5(35) > 0.025 && D.rate5(48) < 1 && D.rate5(49) === 1, 'five-star rate: flat, rising from call 36, certain at 50');
  const html = require('fs').readFileSync(__dirname + '/../js/ui.js', 'utf8'); ok(/Five-star 2\.5%, rising from call 36 and certain by 50/.test(html) && /Four-star 13%/.test(html), 'and the sheet says the same');
  // a day only rolls forward
  const s = D.fresh(); s.stats.runs = 1; ok(D.claimGift(s, day(5)) && !D.claimGift(s, day(5)) && !D.claimGift(s, day(4)) && D.claimGift(s, day(6)) && !D.claimGift(s, day(5)), 'the gift is not paid again for a day gone by');
  const run = { realm: 0, shards: 0, beacons: 0, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 0, daily: true, payMul: 1 };
  ok(D.settle(s, Object.assign({}, run), day(5)).dailyFirst && !D.settle(s, Object.assign({}, run), day(4)).dailyFirst && !D.settle(s, Object.assign({}, run), day(5)).dailyFirst && D.settle(s, Object.assign({}, run), day(6)).dailyFirst, 'nor the daily');
  const m = D.fresh(); ok(!D.settle(m, Object.assign({}, run, { dailyDay: D.dayStamp(day(5)) }), day(6)).dailyFirst === false && D.daily(m, day(6)).done === false, 'a daily finished after midnight counts for the day it was begun');
  const d = D.fresh(); const first = D.missionList(d, day(4)).filter(q => q.daily).map(q => q.id).join(); d.xp = 9e4; ok(D.missionList(d, day(4)).filter(q => q.daily).map(q => q.id).join() === first, 'the day\'s deeds do not change when you rank up');
  // giving up at the gate earns nothing by itself, and night halves errands and memories too
  const q = D.fresh(); q.climbers.kestrel = { stars: 0, lv: 1 }; q.buddy = 'kestrel'; D.settle(q, { realm: 0, shards: 0, beacons: 0, beaconsTotal: 3, vaults: [], extracted: false, falls: 0, timeLeft: 0 }); ok(q.stats.buddy === 0, 'no companion deed for an abandoned run');
  const f = D.settle(D.fresh(), { realm: 0, shards: 0, beacons: 0, beaconsTotal: 3, vaults: [], extracted: false, falls: 0, timeLeft: 0, errandsDone: ['a', 'b'], errandsTotal: 3, memory: true }); ok(f.errandDust === 30 && f.memoryDust === 30 && f.memory, 'night halves errands and the memory\'s pay, but the page is still yours');
  const tr = D.fresh(); tr.xp = 1e6; D.pathSync(tr); ok(tr.trail === 'dawn', 'the first trail earned puts itself on'); const t2 = D.fresh(); t2.xp = 700; D.pathSync(t2); D.setTrail(t2, null); t2.xp = 1e6; D.pathSync(t2); ok(t2.trail === null, 'and choosing none stays chosen');
  const lk = D.fresh(); lk.realm = 4; D.migrate(lk); ok(lk.realm === 0, 'a save cannot rest on a locked realm'); }
// ascents: a full clear opens the next rung, and each rung pays more for less daylight
{ const s = D.fresh(), run = { realm: 0, shards: 0, beacons: 3, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 0 };
  ok(D.ascentOf(s, 0).open === 0 && D.setAscent(s, 0, 3) === 0, 'no ascent before a full clear'); const r0 = D.settle(s, Object.assign({}, run)); ok(r0.ascentOpened === 1 && D.ascentOf(s, 0).open === 1 && D.ascentOf(s, 1).open === 0, 'lighting every beacon opens the first, in that realm only');
  ok(!D.settle(s, Object.assign({}, run)).ascentOpened, 'clearing the same rung again opens nothing'); ok(D.setAscent(s, 0, 9) === 1, 'you can only pick what is open'); const a = D.ascentOf(s, 0); ok(a.level === 1 && Math.abs(a.day - 0.93) < 1e-9 && Math.abs(a.pay - 1.15) < 1e-9 && a.wisps === 1.25, 'what a rung changes');
  const r1 = D.settle(s, Object.assign({}, run, { ascent: 1 })); ok(r1.haul === Math.round(r0.haul * 1.15) && r1.ascentOpened === 2, 'a rung pays 15% more and opens the next'); ok(!D.settle(s, Object.assign({}, run, { ascent: 2, beacons: 2 })).ascentOpened && !D.settle(s, Object.assign({}, run, { ascent: 2, extracted: false })).ascentOpened, 'only a full clear brought home counts');
  for (let i = 2; i < 9; i++) D.settle(s, Object.assign({}, run, { ascent: Math.min(i, D.MAX_ASCENT) })); ok(D.ascentOf(s, 0).open === D.MAX_ASCENT, 'five rungs and no more'); ok(s.stats.haul[0] > 0, 'a best haul is kept for each realm'); }
// what the rebalance promises
{ const run = { realm: 0, shards: 100, beacons: 3, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 0 }, base = D.settle(D.fresh(), Object.assign({}, run)).haul;
  ok(D.settle(D.fresh(), Object.assign({}, run, { flowShards: 40 })).haul === Math.round((120 * 0.4 + 75) * 1.45), 'star-glass taken in flow counts half again');
  ok(D.settle(D.fresh(), Object.assign({}, run, { timeLeft: 300 })).haul === Math.round(115 * 1.45 * 1.1) && D.settle(D.fresh(), Object.assign({}, run, { timeLeft: 300, perks: { duskPay: 1 } })).haul === Math.round(115 * 1.45 * 1.2) && base === Math.round(115 * 1.45), 'daylight left pays up to a tenth, and Seraphine doubles it');
  ok(D.settle(D.fresh(), Object.assign({}, run, { perks: { beaconPay: 0.3, glassPay: 0.25 } })).haul === Math.round((100 * 0.4 * 1.25 + 75 * 1.3) * 1.45), 'a leader\'s signature reaches the payout');
  ok(D.settle(D.fresh(), Object.assign({}, run, { beacons: 1, extracted: false })).haul === Math.round((40 + 25) * 1.15 * 0.5), 'one beacon of three is worth a third of the bonus');
  ok(D.costOf(1) === 100 && D.costOf(9) === 900 && D.costOf(10) === 900, 'ten at once is a tenth off'); const p = D.fresh(); p.dust = 900; p.pulls = 1; ok(D.pull(p, 10, rng(3), day(0)).length === 10 && p.dust < 900, 'and 900 buys it');
  // while a three-star can still be used, that is the one that falls
  const s3 = D.fresh(); s3.pulls = 1; s3.dust = 1e7; D.RELICS.filter(r => r.rarity === 3 && r.id !== 'candle').forEach(r => s3.relics[r.id] = { lv: D.MAX_RELIC }); let waste = 0, n3 = 0; const rr = rng(11);
  for (let i = 0; i < 60 && !D.maxed(s3, 'candle'); i++) D.pull(s3, 1, rr, day(0)).forEach(o => { if (o.rarity === 3) { n3++; if (o.id !== 'candle') waste++; } }); ok(n3 >= 5 && waste === 0 && D.maxed(s3, 'candle'), 'three-star calls go to what is not yet complete');
  D.CLIMBERS.forEach(c => { const sig = c.kit.filter(f => ['beaconPay', 'errandPay', 'duskPay', 'glassPay', 'ringPay', 'vault', 'wispPay', 'dust'].some(k => f[k])); ok(sig.length >= 1, c.id + ' has something a boon cannot give'); });
  const sv = D.fresh(); sv.climbers.tatter = { stars: 0, lv: 1 }; ok(D.build(sv, S, 'tatter').t.pips === 2 && D.build(sv, S, 'pip').t.pips === 0, '"+1 air jump" means a second one'); }
// grades at the extremes
{ const g = (o) => D.gradeOf(Object.assign({ realm: 0, shards: 0, beacons: 3, beaconsTotal: 3, vaults: ['chimney', 'pillar', 'islet'], vaultsTotal: 3, extracted: true, falls: 0, timeLeft: 60, errandsDone: ['a', 'b', 'c'], errandsTotal: 3 }, o)).grade;
  ok(g({}) === 'S', 'everything is an S'); ok(g({ beacons: 2 }) !== 'S' && g({ vaults: ['chimney'] }) !== 'S' && g({ errandsDone: ['a'] }) !== 'S' && g({ falls: 3 }) !== 'S' && g({ falls: 1, timeLeft: 5 }) !== 'S', 'an S needs all of it'); ok(g({ falls: 1 }) === 'S' && g({ timeLeft: 25 }) === 'S', 'with a little grace');
  ok(g({ beacons: 0, vaults: [], errandsDone: [], timeLeft: 2, falls: 4 }) === 'C', 'a bare extraction is a C'); ok(g({ beacons: 0, vaults: [], errandsDone: [] }) === 'C', 'even a tidy one'); ok(g({ extracted: false }) === 'D', 'nightfall is a D'); ok(g({ vaults: ['chimney'], falls: 2 }) === 'A' && g({ beacons: 2, vaults: ['chimney'], errandsDone: ['a'], falls: 2 }) === 'B', 'the middle grades');
  ok(D.gradeOf({ beacons: 3, beaconsTotal: 3, vaults: ['chimney', 'pillar'], extracted: true, falls: 0, timeLeft: 60 }).grade === 'S', 'without totals, two vaults and no errands is the bar');
  const s = D.fresh(); D.settle(s, { realm: 1, shards: 0, beacons: 1, beaconsTotal: 4, vaults: [], vaultsTotal: 4, extracted: true, falls: 5, timeLeft: 0 }); ok(s.stats.bg[1] === 'C' && s.stats.grades.C === 1, 'grade recorded');
  D.settle(s, { realm: 1, shards: 0, beacons: 4, beaconsTotal: 4, vaults: ['a', 'b', 'c', 'd'], vaultsTotal: 4, extracted: true, falls: 0, timeLeft: 50 }); D.settle(s, { realm: 1, shards: 0, beacons: 0, beaconsTotal: 4, vaults: [], extracted: false, falls: 0, timeLeft: 0 }); ok(s.stats.bg[1] === 'S' && s.stats.grades.S === 1 && s.stats.grades.D === 1, 'best grade per realm sticks'); }
// lore unlocks in order, one per memory, and each first one pays 100
{ ok(D.LORE.length >= 24 && D.LORE.every(l => l.id && l.title && l.text.length > 40) && new Set(D.LORE.map(l => l.id)).size === D.LORE.length, 'lore entries'); const s = D.fresh(), run = () => ({ realm: 0, shards: 0, beacons: 0, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 0, memory: true });
  for (let i = 0; i < D.LORE.length; i++) { const r = D.settle(s, run()); ok(r.memory === D.LORE[i] && r.memoryDust === 60 && r.dust === 60 && s.lore === i + 1, 'memory ' + i + ' in order'); }
  const r = D.settle(s, run()); ok(r.memory === null && r.memoryDust === 20 && s.lore === D.LORE.length && s.stats.memories === D.LORE.length + 1, 'past the last page'); ok(D.settle(s, Object.assign(run(), { memory: false })).dust === 0, 'no memory, no pay'); }

// errands: three, distinct, the same for the same seed, and nothing a realm does not have
{ const kinds = {}; for (let realm = 0; realm < 5; realm++) for (let seed = 1; seed < 400; seed++) { const a = D.pickErrands(seed * 2654435761 >>> 0, realm), b = D.pickErrands(seed * 2654435761 >>> 0, realm); ok(JSON.stringify(a) === JSON.stringify(b), 'errands are deterministic');
    ok(a.length === 3 && new Set(a.map(e => e.k)).size === 3 && new Set(a.map(e => e.id)).size === 3, 'three different errands'); a.forEach(e => { kinds[e.k] = (kinds[e.k] || 0) + 1; ok(e.n > 0 && typeof e.name === 'string' && e.name.indexOf('#') < 0 && e.id, 'errand shape'); ok(e.k !== 'wisps' || realm >= 2, 'no wisp errands before the Hoarfrost Stair'); ok(e.k !== 'rings' || realm >= 1, 'no ring errands in Dawn Shoals');
      if (e.k === 'beacons') ok(e.n === 99 ? /every/.test(e.name) : e.n <= 3, 'beacon counts'); if (e.k === 'nofall' || e.k === 'flow' || e.k === 'memory') ok(e.n === 1, 'n is 1'); }); }
  ok(['shards', 'beacons', 'vaults', 'wisps', 'rings', 'nofall', 'time', 'flow', 'memory'].every(k => kinds[k] > 20), 'every kind of errand turns up'); ok(JSON.stringify(D.pickErrands(5, 3)) !== JSON.stringify(D.pickErrands(6, 3)), 'different seeds differ');
  const sh = r => { for (let seed = 1; ; seed++) { const e = D.pickErrands(seed, r).filter(q => q.k === 'shards')[0]; if (e) return e.n; } }; ok(sh(0) < sh(2) && sh(2) < sh(4), 'counts scale with the realm'); ok(/^Bring home \d+ star-glass$/.test(D.pickErrands(1, 0).concat(D.pickErrands(2, 0), D.pickErrands(3, 0), D.pickErrands(4, 0), D.pickErrands(5, 0), D.pickErrands(6, 0)).filter(e => e.k === 'shards')[0].name), 'errand text'); }
// the daily expedition: the same all day, different tomorrow, first trip home pays extra
{ const s = D.fresh(), a = D.daily(s, day(5)), b = D.daily(s, new Date(2026, 0, 6, 23, 30)), c = D.daily(s, day(6)); ok(a.seed === b.seed && a.day === b.day && a.mutator.id === b.mutator.id, 'the daily holds all day'); ok(a.seed !== c.seed && a.day !== c.day && a.mutator.id !== c.mutator.id, 'and turns over at midnight');
  ok(a.realm === 0 && !a.done && a.best === 0 && a.seed === (a.seed >>> 0), 'daily shape'); s.xp = 1e6; ok(D.daily(s, day(5)).realm === 4, 'the daily is in the highest realm open'); s.xp = 1600; ok(D.daily(s, day(5)).realm === 1, 'and no higher');
  for (let i = 0; i < 16; i++) { const m0 = D.daily(D.fresh(), day(i)).mutator; ok(m0.wispMul === 1 && m0.ringMul === 1, 'no wisp or ring days where there are none'); s.xp = 700; ok(D.daily(s, day(i)).mutator.wispMul === 1, 'nor wisp days in the Gilded Reach'); }
  s.xp = 1e6; const seen = {}; for (let i = 0; i < 16; i++) { const m = D.daily(s, day(i)).mutator; seen[m.id] = 1; ['day', 'pay', 'jump', 'run', 'glassMul', 'wispMul', 'ringMul'].forEach(k => ok(typeof m[k] === 'number' && m[k] > 0.5 && m[k] <= 2, 'mutator ' + m.id + ' ' + k)); ok(typeof m.glide === 'boolean' && m.name && m.text, 'mutator shape'); }
  ok(Object.keys(seen).length >= 6 && Object.keys(seen).length === D.MUTATORS.length, 'every mutator takes a turn');
  s.xp = 700; const run = { realm: 1, shards: 20, beacons: 1, beaconsTotal: 4, vaults: [], extracted: true, falls: 0, timeLeft: 10, daily: true, payMul: 1.5 };
  const night = D.settle(s, Object.assign({}, run, { extracted: false }), day(5)); ok(!night.dailyFirst && night.dailyDust === 0 && !D.daily(s, day(5)).done && D.daily(s, day(5)).best === night.dust, 'nightfall does not finish the daily');
  const r1 = D.settle(s, Object.assign({}, run), day(5)); ok(r1.dailyFirst && r1.dailyDust === Math.round(150 * 1.1) && r1.dust === r1.haul + r1.dailyDust && r1.haul === Math.round((8 + 25) * 1.1125 * 1.1 * 1.5 * 1.01), 'first trip home pays the bonus and the mutator'); ok(D.daily(s, day(5)).done && D.daily(s, day(5)).best === r1.dust, 'daily recorded');
  const r2 = D.settle(s, Object.assign({}, run, { shards: 600 }), day(5)); ok(!r2.dailyFirst && r2.dailyDust === 0 && D.daily(s, day(5)).best === r2.dust && r2.dust > r1.dust && Math.abs(r2.mul - 1.1) < 1e-9, 'the second trip pays no bonus and no mutator, but can set the best'); ok(s.stats.dailies === 1, 'dailies counted once a day');
  ok(!D.daily(s, day(6)).done && D.daily(s, day(6)).best === 0, 'a new day starts clean'); ok(D.settle(s, Object.assign({}, run), day(6)).dailyFirst && s.stats.dailies === 2, 'and pays again');
  const n = D.fresh(); D.settle(n, Object.assign({}, run, { daily: false }), day(5)); ok(!D.daily(n, day(5)).done, 'an ordinary run is not the daily'); }

// the Path: every rank's reward, once
{ const s = D.fresh(); let dust = s.dust, glass = 0, motes = 0, trails = 0, picks = 0, n = 0;
  for (let r = 2; r <= D.MAX_RANK; r++) { const p = D.pathAt(r); ok(p && p.rank === r && p.label.length > 4 && (p.dust || p.glass || p.motes || p.trail || p.pick), 'rank ' + r + ' gives something'); dust += p.dust || 0; glass += p.glass || 0; motes += p.motes || 0; if (p.trail) trails++; if (p.pick) picks++; n++; ok((p.realm ? p.realm.rank : r) === r, 'realm on its rank'); }
  ok(D.pathAt(1) === null && D.pathAt(D.MAX_RANK + 1) === null, 'nothing off the ends'); ok([4, 7, 11, 16].every(r => D.pathAt(r).realm) && !D.pathAt(5).realm, 'realm unlocks sit on the track'); ok(trails === D.TRAILS.length && trails >= 5 && picks >= 2, 'trails and choices on the track');
  ok(D.pathAt(4).pick.type === 'relic' && D.pathAt(4).pick.rarity === 4 && D.pathAt(12).pick.rarity === 5, 'a four-star relic at 4, a five-star at 12');
  const got = []; let xp = 0; while (D.rankOf(xp).rank < D.MAX_RANK) { xp += 137; s.xp = xp; D.pathSync(s).forEach(p => got.push(p.rank)); ok(D.pathSync(s).length === 0, 'asking again gives nothing'); }
  ok(got.join() === Array.from({ length: n }, (_, i) => i + 2).join(), 'each rank granted exactly once, in order'); ok(s.dust === dust && s.glass === glass && s.motes === motes && Object.keys(s.trails).length === trails && s.picks.length === picks && s.path === D.MAX_RANK, 'totals match the table');
  ok(s.trail === 'dawn' && D.trailColor(s) === D.TRAILS[0].color, 'the first trail puts itself on'); ok(D.setTrail(s, 'hollow') && D.trailColor(s) === 0xfff3c8 && D.setTrail(s, null) && D.trailColor(s) === null, 'trails swap for free'); const f = D.fresh(); ok(D.trailColor(f) === null && !D.setTrail(f, 'dawn') && f.trail === null, 'a trail must be earned'); f.trail = 'dawn'; ok(D.trailColor(f) === null, 'and owned');
  D.TRAILS.forEach(t => ok(t.id && t.name && typeof t.color === 'number' && D.pathAt(t.rank).trail === t.id, 'trail ' + t.id));
  // rewards arrive through settle, and a choice is redeemed once
  const t = D.fresh(); t.xp = 1490; const r = D.settle(t, { realm: 0, shards: 50, beacons: 3, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 9 }); ok(r.rankFrom === 3 && r.rankTo === 4 && r.rankRewards.map(p => p.rank).join() === '2,3,4' && t.picks.length === 1 && t.trails.dawn && r.unlocked[0] === D.REALMS[1], 'settle grants what is owed, and reports the realm that opened');
  const t2 = D.fresh(); t2.xp = 500; ok(D.settle(t2, { realm: 0, shards: 50, beacons: 3, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 9 }).unlocked.length === 0, 'and nothing opens on an ordinary rank');
  const ch = D.choices(t, t.picks[0]); ok(ch.length === 10 && ch.every(x => x.type === 'relic' && x.rarity === 4), 'ten four-star relics to choose from'); ok(D.choose(t, 4, 'codex') === null && D.choose(t, 4, 'wren') === null && D.choose(t, 9, 'piton') === null && t.picks.length === 1, 'only what was offered');
  const c = D.choose(t, 4, 'piton'); ok(c && c.isNew && t.relics.piton.lv === 1 && t.picks.length === 0 && D.choose(t, 4, 'piton') === null, 'chosen once'); t.picks.push({ rank: 20, type: 'climber', rarity: 5 }); D.CLIMBERS.forEach(x => { if (x.rarity === 5 && x.id !== 'nyx') t.climbers[x.id] = { stars: 5, lv: 1 }; }); ok(D.choices(t, t.picks[0]).map(x => x.id).join() === 'nyx', 'complete ones are left out of the choice'); }
// the daily gift: seven days round, no penalty for a gap
{ const s = D.fresh(); let d = 0, m = 0, g = 0; ok(D.GIFTS.length === 7 && D.gift(s, day(0)).ready && D.gift(s, day(0)).index === 0, 'a gift is waiting'); const order = [];
  for (let i = 0; i < 14; i++) { const dy = day(i * 3), gi = D.gift(s, dy).index, r = D.claimGift(s, dy); ok(r === D.GIFTS[i % 7] && gi === i % 7, 'gift ' + i + ' continues the cycle after a gap'); order.push(gi); d += r.dust || 0; g += r.glass || 0; m += r.motes || 0; ok(D.claimGift(s, dy) === null && !D.gift(s, new Date(2026, 0, 1 + i * 3, 23, 59)).ready, 'one a day'); ok(D.gift(s, day(i * 3 + 1)).ready, 'another tomorrow'); }
  ok(s.dust === 300 + d && s.glass === g && s.motes === m && d > 0 && g > 0 && m > 0, 'gifts banked: a mix of all three'); }

// deeds
const ms = D.missionList(q); ok(ms.filter(m => m.done && !m.claimed).length >= 4, 'missions complete'); const before = q.dust; ok(D.claim(q, 'm-first') === 120 && q.dust === before + 120 && D.claim(q, 'm-first') === 0, 'claim once');
ok(D.missionList(q).filter(m => m.daily).length === 3, 'three dailies'); ok(new Set(ms.map(m => m.id)).size === ms.length, 'deed ids are unique'); ok(ms.every(m => m.daily ? m.g === 'today' : D.GROUPS.some(g => g[0] === m.g)) && D.GROUPS.every(g => ms.some(m => m.g === g[0])), 'every deed has a heading, every heading a deed'); ok(ms.every(m => m.dust > 0 && m.n > 0 && m.name && m.text), 'deed shape');
{ for (let i = 0; i < 40; i++) { const lowr = D.missionList(D.fresh(), day(i)).filter(m => m.daily), s = D.fresh(); s.xp = 1e6; const high = D.missionList(s, day(i)).filter(m => m.daily); ok(lowr.length === 3 && high.length === 3 && new Set(high.map(m => m.id)).size === 3, 'three different dailies on day ' + i); ok(lowr.every(m => m.id !== 'd-wisps' && m.id !== 'd-rings'), 'no wisp or ring dailies before those realms open'); }
  const keys = {}; for (let i = 0; i < 60; i++) { const s = D.fresh(); s.xp = 1e6; D.missionList(s, day(i)).filter(m => m.daily).forEach(m => keys[m.id] = 1); } ok(['d-wisps', 'd-rings', 'd-errands', 'd-flows', 'd-beacons', 'd-glass'].every(k => keys[k]), 'the new keys are in the daily pool');
  const s = full(); s.motes = 0; s.lore = D.LORE.length; s.xp = 1e6; s.pulls = 99; s.buddy = 'wren'; s.slots = ['tonic', 'fletch', 'threader'];
  const st = s.stats; Object.assign(st, { extracts: 9, clean: 1, early: 1, errands: 60, dailies: 7, beacons: 60, vaults: 20, glass: 4000, rings: 100, wisps: 200, flows: 10, trades: 1, vk: { chimney: 1, pillar: 1, islet: 1 }, perfect: { 0: 1, 1: 1, 2: 1, 3: 1, 4: 1 }, grades: { S: 5, A: 1 }, bg: { 0: 'S', 1: 'S', 2: 'S', 3: 'S', 4: 'S' }, sets: { gale: 1, lamp: 1, stone: 1, tide: 1 }, buddy: 3 });
  const list = D.missionList(s, day(0)).filter(m => !m.daily); ok(list.every(m => m.done), 'every deed can be done: ' + list.filter(m => !m.done).map(m => m.id)); let dust = s.dust, motes = 0; list.forEach(m => { dust += m.dust; motes += m.motes; ok(D.claim(s, m.id, day(0)) === m.dust, 'claims ' + m.id); }); ok(s.dust === dust && s.motes === motes && motes > 100 && D.claimable(s, day(0)) === 0, 'deeds pay stardust and motes, once');
  const t = D.fresh(); t.climbers.wren = { stars: 0, lv: 1 }; t.buddy = 'wren'; ['tonic', 'fletch', 'threader'].forEach(id => t.relics[id] = { lv: 1 }); t.slots = ['tonic', 'fletch', 'threader']; D.settle(t, { realm: 0, shards: 1, beacons: 0, beaconsTotal: 3, vaults: [], extracted: true, falls: 0, timeLeft: 1 }, day(0)); ok(t.stats.sets.gale === 1 && t.stats.buddy === 1, 'families and companions are noted when a run ends');
  ok(D.missionList(t, day(0)).filter(m => m.id === 'm-set1' || m.id === 'm-buddy').every(m => m.done), 'and their deeds are done'); }
D.persist(mem, q); const q2 = D.load(mem); ok(JSON.stringify(q2) === JSON.stringify(q), 'save round trip'); ok(D.load({ getItem() { return '{bad'; } }).dust === 300, 'broken save starts fresh'); ok(D.load(null).dust === 300 && D.load({ getItem() { return null; } }).v === 2, 'no save starts fresh');
{ const s = D.load(mem), ref = s; s.motes = 9; D.reset(s); ok(ref === s && JSON.stringify(s) === JSON.stringify(D.fresh()), 'starting over wipes the save in place'); }
q.glass = 0; ok(!D.levelUp(q, 'pip'), 'no level without glass'); q.glass = 90; ok(D.levelUp(q, 'pip') && q.climbers.pip.lv === 2 && q.glass === 0, 'level up spends glass');
console.log('realms', D.REALMS.map(r => r.name + '@' + r.rank).join(', '), '| featured today', D.featured().name, 'and', D.featured(null, 'reliquary').name, '| today', D.daily(D.fresh()).mutator.name, '| lore', D.LORE.length, '| deeds', ms.length - 3, '| fails', fails);
if (fails) process.exitCode = 1;
