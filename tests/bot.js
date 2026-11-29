// Crosses every bridge of generated archipelagos in both directions with the starting kit only (run, jump, ledge grab,
// wall kick), and wall-kicks up every vault chimney. usage: node tests/bot.js [seeds] ; node tests/bot.js trace <seed> <tier> <bridge> <dir>
const S = require('../js/sim.js'), Wd = require('../js/world.js'), D = require('../js/data.js');
// the starting kit as the game builds it: Pip, no stars, nothing carried
function cfg0() { const k = D.build(D.fresh(), S); return { m: k.m, t: k.t }; }
function cross(T, way, trace, wind) {
  const s0 = way[0], s1 = way[1];
  const cl = (v, a, b) => Math.min(Math.max(v, a), b);
  const sx = cl((s1.x0 + s1.x1) / 2, s0.x0 + 1.5, s0.x1 - 1.5), sz = cl((s1.z0 + s1.z1) / 2, s0.z0 + 1.5, s0.z1 - 1.5);
  const p = S.makePlayer(sx, s0.y1 + 0.02, sz, 0), cfg = cfg0(), dt = 1 / 120;
  let k = 1, t = 0, rel = 0, lastKt = 0;
  while (t < 120) {
    if (p.grounded && p.gs) { for (let q = k; q < way.length; q++) if (way[q] === p.gs) { k = q + 1; lastKt = t; break; } }
    const E = way[way.length - 1]; if (p.grounded && p.y >= E.y1 - 0.05 && p.x > E.x0 && p.x < E.x1 && p.z > E.z0 && p.z < E.z1) return { ok: true, t };
    if (k >= way.length) return { ok: true, t };
    const s = way[k], mrg = 0.6;
    const cx = (s.x1 - s.x0 > 2 * mrg) ? cl(p.x, s.x0 + mrg, s.x1 - mrg) : (s.x0 + s.x1) / 2, cz = (s.z1 - s.z0 > 2 * mrg) ? cl(p.z, s.z0 + mrg, s.z1 - mrg) : (s.z0 + s.z1) / 2;
    let dx = cx - p.x, dz = cz - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    if (d < 0.35) { const sp = Math.hypot(p.vx, p.vz) || 1; dx = -p.vx / sp * Math.min(1, sp / 3); dz = -p.vz / sp * Math.min(1, sp / 3); }   // over it: brake
    let jump = false;
    if (p.grounded) {
      if (rel > 0) rel--; else {
        const gA = S.groundAt(T, p.x + dx * 0.55, p.z + dz * 0.55, p.y + 0.4).y;
        const gB = S.groundAt(T, p.x + dx * 0.8, p.z + dz * 0.8, p.y + 4.3).y;
        const near = Math.max(s.x0 - p.x, p.x - s.x1, s.z0 - p.z, p.z - s.z1);
        if (s.y1 < p.y - 1.4 && near < 1.2) jump = false;      // a drop onto something close: just walk off
        else if (gA < p.y - 0.45 || (gB > p.y + 0.4 && gB < 1e5)) jump = true;
      }
    } else if (p.state === 'hang') { jump = Math.round(t * 120) % 20 < 3; dx = -p.wnx; dz = -p.wnz; } else { jump = !(p.air && p.air.kind === 'fall' && s.y1 < p.air.y - 1.4) && !(d < 0.25 && p.y > s.y1 + 0.3); rel = 3; }   // over the target already: let go, come down
    if (t < 0.15) jump = false;
    if (trace && Math.round(t * 120) % 6 === 0) console.log(t.toFixed(2), 'k', k, p.state, p.x.toFixed(2), p.y.toFixed(2), p.z.toFixed(2), 'tgt', cx.toFixed(2), s.y1.toFixed(2), cz.toFixed(2));
    S.step(p, T, cfg, { mx: dx, mz: dz, jump, dive: false, crouch: false, grab: false }, dt); if (wind && !p.grounded && p.state !== 'hang' && p.state !== 'mantle') { p.vx += wind[0] * dt; p.vz += wind[1] * dt; } p.ev.length = 0; t += dt;
    if (p.y < Math.min(way[k].y1, way[k - 1].y1) - 6) return { ok: false, why: 'fell', k, t };
    if (t - lastKt > 14) return { ok: false, why: 'stuck', k, t, state: p.state };
  }
  return { ok: false, why: 'timeout', k };
}
function chimney(T, c) {
  const p = S.makePlayer(c.x, c.y + 0.02, c.z, 0), cfg = cfg0();
  let t = 0, dir = 1, jt = 0;
  while (t < 14) {
    let jump = false;
    if (p.grounded) { if (p.y > c.top - 0.2) return true; jump = Math.round(t * 120) % 40 < 30; dir = 1; }
    else if (p.state === 'wall') { jt += 1 / 120; if (jt > 0.06) jump = true; }
    else { jt = 0; if (p.lastWall) dir = (p.lastWall.nx * c.ux + p.lastWall.nz * c.uz) > 0 ? 1 : -1; jump = p.vy > 0 && !p.lastWall; }
    if (p.state === 'hang') jump = Math.round(t * 120) % 12 < 3;
    S.step(p, T, cfg, { mx: c.ux * dir, mz: c.uz * dir, jump, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; t += 1 / 120;
  }
  return false;
}
if (process.argv[2] === 'trace') { const T = Wd.Isles(+process.argv[3], +process.argv[4]), b = T.bridges[+process.argv[5]]; console.log(JSON.stringify(cross(T, +process.argv[6] ? b.way.slice().reverse() : b.way, true))); process.exit(0); }
function springTo(T, sp, tx, ty, tz) {
  const p = S.makePlayer((sp.x0 + sp.x1) / 2, sp.y1 + 0.5, (sp.z0 + sp.z1) / 2, 0), c = cfg0();
  for (let t = 0; t < 6; t += 1 / 120) { let dx = tx - p.x, dz = tz - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; if (d < 0.3) dx = dz = 0; let jump = false; if (p.state === 'hang') { jump = Math.round(t * 120) % 20 < 3; dx = -p.wnx; dz = -p.wnz; }
    S.step(p, T, c, { mx: dx, mz: dz, jump, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; if (p.grounded && Math.abs(p.y - ty) < 0.1 && Math.hypot(p.x - tx, p.z - tz) < 2.4) return true; }
  return false;
}
const N = +process.argv[2] || 60; let fails = 0, nb = 0, nc = 0, nf = 0, st = { isles: 0, shards: 0, solids: 0, vaults: {}, maps: 0 };
for (let seed = 1; seed <= N; seed++) for (let tier = 0; tier < Wd.TIERS.length; tier++) {
  const sd = seed * 7919 + tier, T = Wd.Isles(sd, tier);
  st.maps++; st.isles += T.isles.length; st.shards += T.shards.length; st.solids += T.solids.length; T.vaults.forEach(v => st.vaults[v.kind] = (st.vaults[v.kind] || 0) + 1);
  if (!T.gate || !T.spawn || T.beacons.length < 1) { fails++; console.log('F', sd, tier, 'no gate/beacon'); }
  T.bridges.forEach((b, bi) => { for (let dir = 0; dir < 2; dir++) { nb++; const r = cross(T, dir ? b.way.slice().reverse() : b.way); if (!r.ok) { fails++; if (fails < 25) console.log('F', sd, tier, 'bridge', bi, dir ? 'down' : 'up', r.why, 'k', r.k, 'len', b.len.toFixed(1), 'dh', b.dh.toFixed(1), 'high', b.nHigh, 'pads', b.pads.length, b.style); } } });
  // where gusts blow, every bridge is crossed again with the wind leaning on the climber the whole way, from each side
  if (T.gust) T.bridges.forEach((b, bi) => { for (let k = 0; k < 4; k++) { nb++; const sg = k & 2 ? -1 : 1, r = cross(T, k & 1 ? b.way.slice().reverse() : b.way, false, [T.gustX * T.gust * 1.15 * sg, T.gustZ * T.gust * 1.15 * sg]); if (!r.ok) { fails++; if (fails < 25) console.log('F', sd, tier, 'bridge', bi, 'in a gust', r.why); } } });
  T.chimneys.forEach(c => { nc++; if (!chimney(T, c)) { fails++; console.log('F', sd, tier, 'chimney', (c.top - c.y).toFixed(1)); } });
  // the extras are laid out so they can be used: stones to a cache are hoppable, ferries dock, rings and the memory hang in open air
  const inSolid = (o, y) => T.solids.some(s => s.c !== 'mover' && o.x > s.x0 && o.x < s.x1 && o.z > s.z0 && o.z < s.z1 && y > s.y0 && y < s.y1);
  T.rings.forEach(g => { if (inSolid(g, g.y)) { fails++; console.log('F', sd, tier, 'ring inside stone'); } });
  if (!T.memory || inSolid(T.memory, T.memory.y)) { fails++; console.log('F', sd, tier, 'no memory, or it is buried'); }
  for (let i = 0; i + 1 < T.crumbles.length; i++) { const a = T.crumbles[i].s, b = T.crumbles[i + 1].s, gap = Math.max(a.x0 - b.x1, b.x0 - a.x1, a.z0 - b.z1, b.z0 - a.z1); if (gap < 2.5 && (gap > 2.3 || Math.abs(a.y1 - b.y1) > 1)) { fails++; console.log('F', sd, tier, 'crumble hop', gap.toFixed(2)); } }
  T.movers.forEach(m => { const s = m.s, near = T.isles.some(a => Math.max(a.base.x0 - s.x1, s.x0 - a.base.x1, a.base.z0 - s.z1, s.z0 - a.base.z1) < 0.8 && Math.abs(a.h - s.y1) < 0.05); if (!near) { fails++; console.log('F', sd, tier, 'ferry does not dock'); } });
  T.wisps.forEach(w => { if (!w.sky && T.isles[T.hub] && Math.abs(w.x - T.isles[T.hub].cx) < 9 && Math.abs(w.z - T.isles[T.hub].cz) < 9) { fails++; console.log('F', sd, tier, 'wisp on the gate island'); } });
  // the same seed must give the same world
  const flat = (W) => JSON.stringify([W.solids, W.shards, W.rings, W.drafts, W.wisps, W.memory, W.beacons, W.vaults, W.decor, W.gate, W.spawn, W.movers.map(m => [m.dx, m.dz, m.dy, m.period, m.phase]), W.crumbles.map(c => c.s)]);
  if (flat(T) !== flat(Wd.Isles(sd, tier))) { fails++; console.log('F', sd, tier, 'not deterministic'); }
  // a spring-fed beacon can be reached from its spring, and a ferry docks at both ends
  T.isles.filter(a => a.sub === 'float').forEach(a => { nf++; const b = T.beacons.find(q => q.isle === a.i), sp = T.springs.find(s => Math.abs((s.x0 + s.x1) / 2 - a.cx) < 1 && Math.abs((s.z0 + s.z1) / 2 - a.cz) < 1); if (!springTo(T, sp, b.x + (a.cx - b.x) * 0.33, b.y, b.z + (a.cz - b.z) * 0.33)) { fails++; console.log('F', sd, tier, 'float beacon out of reach'); } });
  T.movers.forEach(m => { const s = m.s, x1 = s.x1 + m.dx, x0 = s.x0 + m.dx, z0 = s.z0 + m.dz, z1 = s.z1 + m.dz, y = s.y1 + m.dy; if (!T.isles.some(a => Math.max(a.base.x0 - x1, x0 - a.base.x1, a.base.z0 - z1, z0 - a.base.z1) < 0.8 && Math.abs(a.h - y) < 0.05)) { fails++; console.log('F', sd, tier, 'ferry does not dock at the far side'); } });
}
console.log('maps', st.maps, 'bridge crossings', nb, 'chimneys', nc, 'spring beacons', nf, 'fails', fails);
console.log('per map: isles', (st.isles / st.maps).toFixed(1), 'shards', (st.shards / st.maps).toFixed(0), 'solids', (st.solids / st.maps).toFixed(0), 'vaults', JSON.stringify(st.vaults));
if (fails) process.exitCode = 1;
