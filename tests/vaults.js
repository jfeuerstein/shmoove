// Vaults are the things the starting kit should not simply walk into. This checks both halves of that:
// the plain kit cannot reach a pillar or islet vault with a plain jump, and the moves meant for them can.
// usage: node tests/vaults.js
const S = require('../js/sim.js'), Wd = require('../js/world.js'), D = require('../js/data.js');
function cfg(moves, pips) { const m = {}; for (const k in S.DEFAULT_M) m[k] = false; m.ledge = true; m.wallKick = true; m.slope = true; (moves || []).forEach(k => { if (k === 'slide') { m.slide = true; m.longJump = true; } else m[k] = true; }); return { m, t: Object.assign({}, S.DEFAULT_T, { pips: pips || 0 }) }; }
function find(kind) { for (let s = 1; s < 400; s++) for (let t = 0; t < 5; t++) { const T = Wd.Isles(s * 31 + t, t), v = T.vaults.find(q => q.kind === kind); if (v) return { T, v }; } }
const at = (p, v) => p.grounded && Math.abs(p.y - v.y) < 0.3 && Math.hypot(p.x - v.x, p.z - v.z) < 2.6;
// run at the islet from the island and leap; `plan` decides the buttons from the state
function islet(c, plan) {
  const { T, v } = find('islet'), a = T.isles[v.isle], dx = Math.sign(Math.round((v.x - a.cx) / 5)), dz = Math.sign(Math.round((v.z - a.cz) / 5));
  const p = S.makePlayer(a.cx + dx * (a.hw - 7) * Math.abs(dx) + (dx ? 0 : (v.x - a.cx)), a.h + 0.02, a.cz + dz * (a.hd - 7) * Math.abs(dz) + (dz ? 0 : (v.z - a.cz)), 0); p.stam = S.pipCount(c);
  const st = { t: 0, left: false, apex: false };
  for (; st.t < 6; st.t += 1 / 120) {
    const edge = S.groundAt(T, p.x + dx * 0.45, p.z + dz * 0.45, p.y + 0.4).y < p.y - 0.5;
    st.g = st.g || p.grounded; if (st.g && !p.grounded) st.left = true; if (st.left && p.vy < 0.5) st.apex = true;
    const b = st.g ? plan(p, st, edge) : {};
    S.step(p, T, c, { mx: dx, mz: dz, jump: !!b.jump, dive: !!b.dive, crouch: !!b.crouch, grab: false }, 1 / 120); p.ev.length = 0;
    if (p.state === 'hang') { for (let k = 0; k < 60; k++) { S.step(p, T, c, { mx: dx, mz: dz, jump: k % 20 < 3, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; } }
    if (at(p, v)) return true; if (p.y < a.h - 8) return false;
  }
  return false;
}
// stand by the pillar and go up it
function pillar(c, plan) {
  const { T, v } = find('pillar'), a = T.isles[v.isle], p = S.makePlayer(v.x + 4.2, a.h + 0.02, v.z, 0); p.stam = S.pipCount(c);
  const st = { t: 0, left: false, apex: false, jumps: 0 };
  for (; st.t < 9; st.t += 1 / 120) {
    st.g = st.g || p.grounded; if (st.g && !p.grounded) st.left = true; if (st.left && p.vy < 0.5) st.apex = true;
    const b = st.g ? plan(p, st, v) : { mx: 0 };
    S.step(p, T, c, { mx: b.mx == null ? -1 : b.mx, mz: 0, jump: !!b.jump, dive: false, crouch: !!b.crouch, grab: false }, 1 / 120); p.ev.length = 0;
    if (p.state === 'hang') { for (let k = 0; k < 60; k++) { S.step(p, T, c, { mx: -1, mz: 0, jump: k % 20 < 3, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; } }
    if (at(p, v)) return true;
  }
  return false;
}
let fails = 0; const want = (name, got, exp) => { if (got !== exp) fails++; console.log((got === exp ? 'ok  ' : 'FAIL'), name, '->', got ? 'reached' : 'not reached'); };
const hop = (p, st, edge) => ({ jump: edge || !p.grounded });
want('islet, plain jump', islet(cfg(), hop), false);
want('islet, air jump', islet(cfg(['airJump'], 1), (p, st, edge) => ({ jump: p.grounded ? edge : !(st.apex && !st.re && (st.re = st.t)) && !(st.re && st.t - st.re < 0.05) })), true);
want('islet, glide', islet(cfg(['glide']), (p, st, edge) => ({ jump: p.grounded ? edge : p.state === 'glide' ? st.t - st.re < 0.75 : !(st.apex && !st.re && (st.re = st.t)) && !(st.re && st.t - st.re < 0.05) })), true);   // glide, then let go over the islet
want('islet, dive', islet(cfg(['dive']), (p, st, edge) => ({ jump: edge || !p.grounded, dive: st.apex })), true);
want('islet, long jump', islet(cfg(['slide']), (p, st, edge) => ({ crouch: p.grounded && st.t > 0.55, jump: (p.grounded && edge) || !p.grounded })), true);
// Pip as the game builds him has a long grace at ledge edges: jumping late, well past the lip, must not carry the gap either
{ const k = D.build(D.fresh(), S); let got = 0; for (let late = 0; late <= 26; late += 2) { let off = -1; if (islet({ m: k.m, t: k.t }, (p, st, edge) => { if (!p.grounded && off < 0) off = st.t; const air = off >= 0 ? Math.round((st.t - off) * 120) : -1; return { jump: air >= late || (st.jumped = st.jumped || air >= late) }; })) got++; }
  want('islet, Pip jumping late off the lip (any of 14 timings)', got > 0, false); }
// a tailwind must not be enough: flow, a boon and a relic can stack to about +25% run speed
{ const fast = cfg(); fast.t.runSpeed *= 1.25; fast.t.maxSpeed *= 1.25; want('islet, plain jump at +25% speed', islet(fast, hop), false); }
const press = (p, st) => p.grounded && st.t > 0.3 && Math.round(st.t * 120) % 30 < 20;
want('pillar, plain jump', pillar(cfg(), (p, st) => ({ jump: p.grounded ? press(p, st) : true })), false);
want('pillar, air jump', pillar(cfg(['airJump'], 1), (p, st, v) => { const near = p.x - v.x < 3.6; return { mx: near ? (st.re && st.t - st.re > 0.1 ? -1 : 0) : -1, jump: near && (p.grounded ? press(p, st) : !(st.apex && !st.re && (st.re = st.t)) && !(st.re && st.t - st.re < 0.05)) }; }), true);   // straight up, again at the top, then in
want('pillar, high jump', pillar(cfg(['highJump']), (p, st, v) => { const near = p.x - v.x < 1.95; return { mx: near ? (p.grounded ? 0 : -1) : -1, crouch: near && p.grounded, jump: near && (p.grounded ? st.t > (st.c = st.c || st.t + 0.5) : true) }; }), true);
want('pillar, wall climb', pillar(cfg(['climb'], 2), (p, st) => ({ jump: p.grounded ? press(p, st) : p.state !== 'climb' && p.state !== 'wall' })), true);
// nothing near a pillar vault to step up from: a 2.6 m block beside it once made the tower a two-jump climb for anyone
{ let bad = 0, n = 0; for (let s = 1; s < 200; s++) for (let t = 0; t < 5; t++) { const T = Wd.Isles(s * 31 + t, t); T.vaults.filter(v => v.kind === 'pillar').forEach(v => { n++; const a = T.isles[v.isle];
    T.solids.forEach(q => { if (q.c === 'isle' || q.c === 'prop' || q.c === 'pad' && q.y1 > a.h + 8) return; const dx = Math.max(q.x0 - v.x, 0, v.x - q.x1), dz = Math.max(q.z0 - v.z, 0, v.z - q.z1), top = q.y1 - a.h; if (Math.hypot(dx, dz) < 7 && Math.hypot(dx, dz) > 0.1 && top > 0.9 && top < 5.1) bad++; }); }); }
  want('pillar vaults with a step nearby (of ' + n + ')', bad > 0, false); }
// a spire is beyond every jump the plain kit has, and within a climber's grip
function spire(c, climbIt) {
  const { T, v } = find('spire'), a = T.isles[v.isle], p = S.makePlayer(v.x + 4.5, a.h + 0.02, v.z, 0); p.stam = S.pipCount(c); let top = 0;
  for (let t = 0; t < 14; t += 1 / 120) { const jump = p.grounded ? Math.round(t * 120) % 30 < 20 && t > 0.3 : (climbIt ? p.state !== 'climb' && p.state !== 'wall' : true);
    S.step(p, T, c, { mx: -1, mz: 0, jump, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; top = Math.max(top, p.y - a.h);
    if (p.state === 'hang') { for (let k = 0; k < 60; k++) { S.step(p, T, c, { mx: -1, mz: 0, jump: k % 20 < 3, dive: false, crouch: false, grab: false }, 1 / 120); p.ev.length = 0; } }
    if (at(p, v)) return true; }
  return false;
}
want('spire, plain kit', spire(cfg(), false), false);
{ const sv = D.fresh(); sv.climbers.garrick = { stars: 0, lv: 1 }; const k = D.build(sv, S, 'garrick'); want('spire, Garrick climbing', spire({ m: k.m, t: k.t }, true), true); }
{ const sv = D.fresh(); sv.relics.piton = { lv: 1 }; sv.slots = ['piton', null, null]; const k = D.build(sv, S, 'pip'); want('spire, Pip with the Wall Piton', spire({ m: k.m, t: k.t }, true), true); }
// a sealed vault is a casket with a flagged lid, one for one
{ let bad = 0, n = 0; for (let s = 1; s < 120; s++) for (let t = 1; t < 5; t++) Wd.Isles(s * 31 + t, t).vaults.filter(q => q.kind === 'sealed').forEach(q => { n++; if (!q.s || !q.s.sealed || Math.abs(q.s.y1 - q.y) > 1e-6) bad++; }); want('sealed vaults without a lid to stomp (of ' + n + ')', bad > 0 || n === 0, false); }
// every climber on the banner can open at least one kind of vault beyond the chimney
D.CLIMBERS.filter(c => c.id !== 'pip').forEach(c => { const mv = c.kit.filter(f => f.move).map(f => f.move); const okIslet = mv.some(m => ['airJump', 'glide', 'dive', 'slide'].includes(m)), okPillar = mv.some(m => ['airJump', 'highJump', 'climb', 'chain', 'stomp'].includes(m)); if (!okIslet && !okPillar) { fails++; console.log('FAIL', c.id, 'opens nothing new'); } });
console.log('fails', fails); if (fails) process.exitCode = 1;
