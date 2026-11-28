// The banner, the save and the kit builder. usage: node tests/gacha.js
const D = require('../js/data.js'), S = require('../js/sim.js');
let fails = 0; const ok = (c, msg) => { if (!c) { fails++; console.log('F', msg); } };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// rates and pity over many pulls
const rnd = rng(7), s = D.fresh(); s.dust = 1e9; const cnt = { 3: 0, 4: 0, 5: 0 }; let since5 = 0, worst5 = 0, since4 = 0, worst4 = 0, N = 0;
for (let i = 0; i < 4000; i++) { const out = D.pull(s, 10, rnd); ok(out.length === 10, 'ten results'); ok(out.some(r => r.rarity >= 4), 'a ten-pull holds a 4-star or better');
  out.forEach(r => { N++; cnt[r.rarity]++; since5++; since4++; if (r.rarity === 5) { worst5 = Math.max(worst5, since5); since5 = 0; } if (r.rarity >= 4) { worst4 = Math.max(worst4, since4); since4 = 0; } ok(D.byId[r.id].rarity === r.rarity, 'rarity matches item'); ok(r.id !== 'pip', 'the starter is not on the banner'); }); }
console.log('pulls', N, '5-star', (cnt[5] / N * 100).toFixed(2) + '%', '4-star', (cnt[4] / N * 100).toFixed(2) + '%', 'longest wait for 5-star', worst5, 'for 4-star+', worst4);
ok(worst5 <= D.HARD_PITY, 'hard pity holds'); ok(worst4 <= 10, '4-star within ten'); ok(cnt[5] / N > 0.03 && cnt[5] / N < 0.06, '5-star rate in range');
ok(Object.keys(s.climbers).length === D.CLIMBERS.length, 'every climber can be pulled'); ok(Object.keys(s.relics).length === D.RELICS.length, 'every relic can be pulled');
D.CLIMBERS.forEach(c => ok(s.climbers[c.id].stars <= D.MAX_STARS, 'stars capped')); D.RELICS.forEach(r => ok(s.relics[r.id].lv <= D.MAX_RELIC, 'relic level capped'));
// the first star ever called is a four-star climber
for (let i = 0; i < 40; i++) { const f = D.fresh(); const o = D.pull(f, 1, rng(100 + i))[0]; ok(o.rarity === 4 && o.type === 'climber' && o.isNew, 'first call is a new four-star climber'); }
// cannot pull without stardust; a single costs COST
const p = D.fresh(); p.dust = 99; ok(D.pull(p, 1, rnd) === null && p.dust === 99, 'no pull without stardust'); p.dust = 100; ok(D.pull(p, 1, rnd).length === 1 && p.dust <= 250, 'one pull costs 100');
// every kit builds a sane controller config, and every climber's signature moves are on
D.CLIMBERS.forEach(c => { const sv = D.fresh(); sv.climbers[c.id] = { stars: 5, lv: 10 }; sv.active = c.id; D.RELICS.forEach(r => sv.relics[r.id] = { lv: 5 });
  for (let i = 0; i < D.RELICS.length; i += 3) { sv.slots = [D.RELICS[i].id, (D.RELICS[i + 1] || {}).id || null, (D.RELICS[i + 2] || {}).id || null]; const k = D.build(sv, S);
    ok(k.m.ledge && k.m.wallKick, 'base kit kept'); ok(k.t.runSpeed > 6 && k.t.runSpeed < 10 && k.t.jumpHeight > 2.3 && k.t.jumpHeight < 3.6, 'tuning in range ' + c.id); ok(k.t.pips >= 0 && k.t.pips <= 4, 'pips'); ok(k.R.fallCost >= 2 && k.t.glideSink >= 1 && k.t.wallSlide > 0.3, 'floors'); ok(isFinite(k.t.apexTime) && k.R.glassTime > 0, 'finite');
    c.kit.forEach(f => { if (f.move) ok(f.move === 'slide' ? k.m.slide && k.m.longJump : k.m[f.move], c.id + ' has ' + f.move); }); } });
const base = D.build(D.fresh(), S); ok(!base.m.glide && !base.m.dive && !base.m.airJump && base.t.pips === 0, 'the starter has the starting kit only');
// text for every effect
D.CLIMBERS.forEach(c => c.kit.concat(c.stars).forEach(f => ok(D.fxText(f).length > 2, 'text for ' + JSON.stringify(f)))); D.RELICS.forEach(r => r.fx.concat([r.per]).forEach(f => ok(D.fxText(f).length > 2, 'text for ' + JSON.stringify(f))));
// a run pays out, ranks up and feeds missions; the save survives a round trip
const q = D.fresh(), mem = { v: null, getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
const res = D.settle(q, { realm: 0, shards: 50, beacons: 3, beaconsTotal: 3, vaults: ['chimney'], extracted: true, falls: 0, timeLeft: 50, dustBonus: 0, vaultBonus: 0 });
ok(res.dust === Math.round((30 + 105 + 50) * 1.45), 'run payout ' + res.dust); ok(q.dust === 300 + res.dust + res.rankDust, 'dust banked'); ok(res.rankTo >= 2, 'ranked up');
const lost = D.settle(D.fresh(), { realm: 0, shards: 50, beacons: 3, beaconsTotal: 3, vaults: [], extracted: false, falls: 2, timeLeft: 0 }); ok(lost.dust === Math.round(135 * 0.5), 'nightfall halves the haul');
const ms = D.missionList(q); ok(ms.filter(m => m.done && !m.claimed).length >= 4, 'missions complete'); const before = q.dust; ok(D.claim(q, 'm-first') === 200 && q.dust === before + 200 && D.claim(q, 'm-first') === 0, 'claim once');
ok(D.missionList(q).filter(m => m.daily).length === 3, 'three dailies');
D.persist(mem, q); const q2 = D.load(mem); ok(JSON.stringify(q2) === JSON.stringify(q), 'save round trip'); ok(D.load({ getItem() { return '{bad'; } }).dust === 300, 'broken save starts fresh');
ok(!D.levelUp(q, 'pip'), 'no level without glass'); q.glass = 90; ok(D.levelUp(q, 'pip') && q.climbers.pip.lv === 2 && q.glass === 0, 'level up spends glass');
console.log('realms', D.REALMS.map(r => r.name + '@' + r.rank).join(', '), '| featured today', D.featured().name, '| fails', fails);
if (fails) process.exitCode = 1;
