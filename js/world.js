/* Shmoove — the archipelago. An open cluster of floating ruin islands on a loose grid, joined by broken bridges.
   Every bridge can be crossed both ways with run, jump, ledge grab and wall kick alone. Vaults are the exception:
   each one asks for a wall-kick climb or for a move that only some climbers and relics have. */
(function (root) {
  'use strict';

  var CELL = 34, SLAB = 3, ISLET_GAP = 8;                     // an islet vault sits this far out: past a plain jump even with a tailwind
  var TIERS = [
    { cols: 3, rows: 3, drop: 1, beacons: 3, vaults: 2, rise: [1.2, 3.0], gap: 2.4, rings: 1, drafts: 1, wisps: 0, caches: 1, ferries: 0, chains: 0 },
    { cols: 4, rows: 3, drop: 2, beacons: 4, vaults: 3, rise: [1.6, 4.0], gap: 2.6, rings: 3, drafts: 3, wisps: 2, caches: 1, ferries: 0, chains: 0 },
    { cols: 4, rows: 3, drop: 1, beacons: 4, vaults: 3, rise: [1.8, 4.4], gap: 2.7, rings: 2, drafts: 1, wisps: 5, caches: 3, ferries: 1, chains: 0 },
    { cols: 4, rows: 4, drop: 3, beacons: 5, vaults: 4, rise: [2.0, 5.2], gap: 2.8, rings: 3, drafts: 2, wisps: 8, caches: 2, ferries: 2, chains: 1, gust: 3 },
    { cols: 4, rows: 4, drop: 1, beacons: 6, vaults: 5, rise: [2.0, 5.4], gap: 2.8, rings: 4, drafts: 3, wisps: 10, caches: 3, ferries: 2, chains: 2, gust: 3 }
  ];
  var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];              // side 0 +x, 1 +z, 2 -x, 3 -z

  function rng(seed) {
    var a = seed >>> 0;
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  function Isles(seed, tier, opts) {
    opts = opts || {};
    var R = rng(seed), P = TIERS[Math.max(0, Math.min(TIERS.length - 1, tier | 0))];
    function r(a, b) { return a + (b - a) * R(); }
    function pick(a) { return a[Math.floor(R() * a.length)]; }
    var T = { seed: seed, tier: tier | 0, solids: [], shards: [], decor: [], isles: [], bridges: [], beacons: [], vaults: [], chimneys: [], springs: [], gate: null, anchors: [], rings: [], drafts: [], wisps: [], crumbles: [], movers: [], memory: null };

    function solid(x0, x1, z0, z1, y0, y1, c, extra) {
      var s = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y0, y1: y1, c: c };
      if (extra) for (var k in extra) s[k] = extra[k];
      T.solids.push(s); return s;
    }
    function shard(x, y, z) { T.shards.push({ x: x, y: y, z: z, taken: false }); }
    function decor(k, x, y, z, rot, o) { var d = { k: k, x: x, y: y, z: z, rot: rot || 0 }; if (o) for (var q in o) d[q] = o[q]; T.decor.push(d); return d; }

    /* ---- which cells hold an island ---- */
    var cols = P.cols, rows = P.rows, grid = [], c, w, i, j;
    for (c = 0; c < cols * rows; c++) grid.push(true);
    var hubC = Math.floor(r(cols > 3 ? 1 : 1, cols > 3 ? 3 : 2)), hubR = Math.floor(r(rows > 3 ? 1 : 1, rows > 3 ? 3 : 2)), hubI = hubR * cols + hubC;
    function connected() {
      var seen = {}, q = [hubI], n = 0; seen[hubI] = 1;
      while (q.length) { var k = q.pop(), kc = k % cols, kr = (k - kc) / cols; n++; for (var d = 0; d < 4; d++) { var nc = kc + DIRS[d][0], nr = kr + DIRS[d][1], ni = nr * cols + nc; if (nc < 0 || nr < 0 || nc >= cols || nr >= rows || !grid[ni] || seen[ni]) continue; seen[ni] = 1; q.push(ni); } }
      var tot = 0; for (var g = 0; g < grid.length; g++) if (grid[g]) tot++;
      return n === tot;
    }
    for (var tries = 0, dropped = 0; tries < 30 && dropped < P.drop; tries++) { var k0 = Math.floor(R() * grid.length); if (k0 === hubI || !grid[k0]) continue; grid[k0] = false; if (connected()) dropped++; else grid[k0] = true; }

    var at = {};
    for (c = 0; c < grid.length; c++) {
      if (!grid[c]) continue;
      var gc = c % cols, gr = (c - gc) / cols, hub = c === hubI;
      var isle = { i: T.isles.length, cell: c, gc: gc, gr: gr, hub: hub, cx: (gc - hubC) * CELL + (hub ? 0 : r(-3, 3)), cz: (gr - hubR) * CELL + (hub ? 0 : r(-3, 3)), hw: hub ? 9.5 : r(7.2, 10), hd: hub ? 9.5 : r(7.2, 10), h: 0, depth: 0, par: null, mouth: [null, null, null, null], kind: hub ? 'gate' : 'ruin', rects: [], nb: [null, null, null, null] };
      T.isles.push(isle); at[c] = isle;
    }
    T.isles.forEach(function (a) { for (var d = 0; d < 4; d++) { var nc = a.gc + DIRS[d][0], nr = a.gr + DIRS[d][1]; if (nc >= 0 && nr >= 0 && nc < cols && nr < rows) a.nb[d] = at[nr * cols + nc] || null; } });

    /* ---- a random spanning tree from the hub; islands rise as they get further out, so the way home is downhill ---- */
    var hubIsle = at[hubI], inTree = {}, frontier = [], edges = [];
    inTree[hubIsle.i] = 1;
    function push(a) { for (var d = 0; d < 4; d++) { var b = a.nb[d]; if (b && !inTree[b.i]) frontier.push({ a: a, b: b, d: d }); } }
    push(hubIsle);
    while (frontier.length) {
      var fi = Math.floor(R() * frontier.length), e = frontier.splice(fi, 1)[0];
      if (inTree[e.b.i]) continue;
      inTree[e.b.i] = 1; e.b.par = e.a; e.b.depth = e.a.depth + 1;
      e.b.h = e.a.h + (e.a.depth > 0 && R() < 0.18 ? -r(0.4, 1.6) : r(P.rise[0], P.rise[1]));
      edges.push(e); push(e.b);
    }
    T.isles.forEach(function (a) { for (var d = 0; d < 2; d++) { var b = a.nb[d]; if (!b || b.par === a || a.par === b) continue; if (Math.abs(a.h - b.h) <= 6.5 && R() < 0.6) edges.push({ a: a, b: b, d: d }); } });

    /* ---- island slabs ---- */
    T.isles.forEach(function (a) {
      a.base = solid(a.cx - a.hw, a.cx + a.hw, a.cz - a.hd, a.cz + a.hd, a.h - SLAB, a.h, 'isle', { isle: a.i });
      a.rects.push(a.base);
    });

    /* ---- bridges ---- */
    function bridge(e) {
      var a = e.a, b = e.b, ax = DIRS[e.d][0] !== 0;         // b lies on side e.d of a
      var sgn = DIRS[e.d][0] + DIRS[e.d][1];
      var lo = ax ? Math.max(a.cz - a.hd, b.cz - b.hd) + 2 : Math.max(a.cx - a.hw, b.cx - b.hw) + 2;
      var hi = ax ? Math.min(a.cz + a.hd, b.cz + b.hd) - 2 : Math.min(a.cx + a.hw, b.cx + b.hw) - 2;
      var lane = (lo + hi) / 2 + (hi - lo) * r(-0.4, 0.4);
      a.mouth[e.d] = lane; b.mouth[(e.d + 2) & 3] = lane;
      var ea = ax ? a.cx + sgn * a.hw : a.cz + sgn * a.hd, eb = ax ? b.cx - sgn * b.hw : b.cz - sgn * b.hd;
      var len = Math.abs(eb - ea), low = a.h <= b.h ? a : b, high = low === a ? b : a;
      var u0 = low === a ? ea : eb, dir = low === a ? sgn : -sgn;    // u runs from the low island's edge toward the high one
      function bx(ua, ub, va, vb, y0, y1, cls, extra) {
        var p = u0 + dir * ua, q = u0 + dir * ub;
        return ax ? solid(p, q, lane + va, lane + vb, y0, y1, cls, extra) : solid(lane + va, lane + vb, p, q, y0, y1, cls, extra);
      }
      function sh(u, v, y) { var p = u0 + dir * u; if (ax) shard(p, y, lane + v); else shard(lane + v, y, p); }
      var dh = high.h - low.h, way = [low.base], nHigh = 0, u1 = len, hT = high.h;
      function fit(L) { for (var n = 0; n < 9; n++) if ((n + 1) * 0.6 + n * 1.9 <= L && L <= (n + 1) * P.gap + n * 3.4) return n; return L < 3.2 ? (L <= P.gap ? 0 : 1) : -1; }
      var n = fit(u1);
      while ((n < 0 || hT - low.h > (n + 1) * 0.9) && nHigh < 3 && u1 > 4.5) { nHigh++; u1 -= 2.4; hT -= 2.8; n = fit(u1); }
      if (n < 0) n = Math.max(1, Math.round((u1 - 2) / 4.3));
      // pads: n of them, with n+1 gaps
      var style = R() < 0.4 ? 'pillar' : 'stone';
      var g = u1, L = 0;
      if (n) { var gMax = Math.min(P.gap, (u1 - n * 1.9) / (n + 1)), gMin = Math.max(0.6, (u1 - n * 3.4) / (n + 1)); g = gMax <= gMin ? Math.max(0.6, gMax) : r(Math.max(gMin, Math.min(1.7, gMax)), gMax); L = (u1 - (n + 1) * g) / n; }
      var u = 0, y = low.h, step = (hT - low.h) / (n + 1), pads = [];
      for (var k = 0; k < n; k++) {
        var gk = g, Lk = L, wv = r(1.1, 1.5), off = r(-0.6, 0.6);
        var ny = y + Math.max(-0.9, Math.min(0.95, step + r(-0.3, 0.3)));
        if (k === n - 1) ny = Math.max(hT - 0.95, Math.min(hT + 0.95, ny));
        sh(u + gk / 2, off / 2, Math.max(y, ny) + 1.3);
        var s = bx(u + gk, u + gk + Lk, off - wv, off + wv, style === 'pillar' ? ny - 34 : ny - 0.8, ny, style === 'pillar' ? 'column' : 'pad');
        pads.push(s); way.push(s); u += gk + Lk; y = ny;
        if (Lk > 2.6 && R() < 0.5) sh(u - Lk / 2, off, ny + 1.0);
      }
      sh((u + u1) / 2, 0, Math.max(y, hT) + 1.3);
      // tall steps against the high island: each a solid block the height of the one above
      for (var q = nHigh; q >= 1; q--) { var s2 = bx(len - 2.4 * q, len - 2.4 * (q - 1), -1.7, 1.7, high.h - 2.8 * q - 3.4, high.h - 2.8 * q, 'step'); way.push(s2); }
      way.push(high.base);
      T.bridges.push({ a: low.i, b: high.i, way: way, len: len, dh: dh, axis: ax ? 'x' : 'z', lane: lane, style: style, nHigh: nHigh, pads: pads, u0: u0, dir: dir });
    }
    edges.forEach(bridge);

    /* ---- pairs of neighbours with no bridge get a slow ferry, or a line of wisps to bounce across ---- */
    var spare = [], nFerry = 0, nChain = 0;
    T.isles.forEach(function (a) { for (var d = 0; d < 2; d++) { var b = a.nb[d]; if (b && a.mouth[d] == null && Math.abs(a.h - b.h) <= 5) spare.push({ a: a, b: b, d: d, k: R() }); } });
    spare.sort(function (p, q) { return p.k - q.k; });
    spare.forEach(function (e) {
      var kind = nFerry < P.ferries ? 'ferry' : nChain < P.chains && Math.abs(e.a.h - e.b.h) <= 2.5 ? 'chain' : null; if (!kind) return;
      var a = e.a, b = e.b, ax = e.d === 0, lo = ax ? Math.max(a.cz - a.hd, b.cz - b.hd) + 2 : Math.max(a.cx - a.hw, b.cx - b.hw) + 2, hi = ax ? Math.min(a.cz + a.hd, b.cz + b.hd) - 2 : Math.min(a.cx + a.hw, b.cx + b.hw) - 2, lane = (lo + hi) / 2;
      var ea = ax ? a.cx + a.hw : a.cz + a.hd, eb = ax ? b.cx - b.hw : b.cz - b.hd, len = eb - ea;
      a.mouth[e.d] = lane; b.mouth[e.d + 2] = lane;
      if (kind === 'ferry') {
        nFerry++; var u = ea + 1.9, v = eb - 1.9, sld = ax ? solid(u - 1.4, u + 1.4, lane - 1.4, lane + 1.4, a.h - 0.6, a.h, 'mover') : solid(lane - 1.4, lane + 1.4, u - 1.4, u + 1.4, a.h - 0.6, a.h, 'mover');
        T.movers.push({ s: sld, dx: ax ? v - u : 0, dz: ax ? 0 : v - u, dy: b.h - a.h, period: Math.max(6, (v - u) / 1.7), phase: R() * 6.283, w: 1.4 });
      } else {
        nChain++; var n = Math.max(2, Math.round(len / 3.6)), y = Math.max(a.h, b.h) + 1.0;
        for (var k = 0; k < n; k++) { var t = ea + len * (k + 0.5) / n; T.wisps.push({ x: ax ? t : lane, y: y, z: ax ? lane : t, ax: 0, az: 0, range: 0, speed: 0, phase: R() * 6.283, alive: true, sky: true }); }
      }
    });

    /* ---- what sits on each island ---- */
    var others = T.isles.filter(function (a) { return !a.hub; }); others.forEach(function (a) { a.key = a.depth + R() * 0.9; }); others.sort(function (p, q) { return q.key - p.key; });
    var nB = Math.min(P.beacons, Math.max(1, others.length - 1)), nV = Math.min(P.vaults, others.length - nB);
    others.forEach(function (a, n) { a.kind = n < nB ? 'beacon' : n < nB + nV ? 'vault' : 'ruin'; });
    if (opts.near) {                                            // a first expedition: put one beacon a single bridge from the gate
      var d1 = others.filter(function (a) { return a.depth === 1 && a.kind !== 'beacon'; })[0], sw = others.filter(function (a) { return a.kind === 'beacon'; }).sort(function (p, q) { return p.depth - q.depth; })[0];
      if (d1 && sw && sw.depth > 1) { var kk = d1.kind; d1.kind = 'beacon'; sw.kind = kk; }
    }
    function frame(a, rot) {
      var cs = [1, 0, -1, 0][rot & 3], sn = [0, 1, 0, -1][rot & 3];
      return {
        pt: function (lx, lz) { return [a.cx + lx * cs + lz * sn, a.cz - lx * sn + lz * cs]; },   // the same turn as a three.js rotation.y of rot quarter turns
        box: function (x0, x1, z0, z1, y0, y1, cls, extra) { var p = this.pt(x0, z0), q = this.pt(x1, z1); return solid(p[0], q[0], p[1], q[1], a.h + y0, a.h + y1, cls, extra); },
        shard: function (lx, y, lz) { var p = this.pt(lx, lz); shard(p[0], a.h + y, p[1]); },
        decor: function (k, lx, y, lz, dr, o) { var p = this.pt(lx, lz); return decor(k, p[0], a.h + y, p[1], (rot + (dr || 0)) & 3, o); }
      };
    }
    function freeSide(a) { var out = []; for (var d = 0; d < 4; d++) if (a.mouth[d] == null && !a.nb[d]) out.push(d); return out; }

    // each kind of vault asks for something different: wall kicks, height, distance, a stomp, a climb
    var vaultKinds = ['chimney', 'pillar', 'islet'].concat(P.vaults >= 3 ? ['sealed'] : [], P.vaults >= 4 ? ['spire'] : [], ['chimney', 'islet', 'pillar']), vk = Math.floor(R() * 3), memSpots = [];
    T.isles.forEach(function (a) {
      var rot = Math.floor(R() * 4), F = frame(a, rot), top, p, q, k, sp0;
      a.reserved = [false, false, false, false];
      if (a.kind === 'gate') {
        F.box(-4.2, 4.2, -4.6, -1.4, 0, 0.32, 'dais');
        F.box(-3.5, -2.3, -3.6, -2.4, 0.32, 5.0, 'pillar'); F.box(2.3, 3.5, -3.6, -2.4, 0.32, 5.0, 'pillar');
        F.box(-3.9, 3.9, -3.7, -2.3, 5.0, 5.9, 'lintel');
        p = F.pt(0, -3.0); T.gate = { x: p[0], y: a.h + 0.32, z: p[1], r: 1.7, rot: rot, isle: a.i };
        p = F.pt(0, 3.2); q = F.pt(0, -3.0); T.spawn = { x: p[0], y: a.h + 0.05, z: p[1], yaw: Math.atan2(p[0] - q[0], p[1] - q[1]) };
        F.decor('banner', -2.9, 4.7, -2.67, 0); F.decor('banner', 2.9, 4.7, -2.67, 0);
        F.decor('brazier', -5.4, 0, -0.6, 0); F.decor('brazier', 5.4, 0, -0.6, 0); F.box(-5.9, -4.9, -1.1, -0.1, 0, 1.0, 'prop'); F.box(4.9, 5.9, -1.1, -0.1, 0, 1.0, 'prop');
        for (k = 0; k < 8; k++) { var an = k / 8 * 6.283; F.shard(Math.cos(an) * 6.3, 1.1, 1.5 + Math.sin(an) * 4.2); }
      } else if (a.kind === 'beacon') {
        if (R() < 0.5 && Math.min(a.hw, a.hd) > 7.6) {       // a stepped tower: three pulls up
          F.box(-2, 2, -2, 2, 0, 8.1, 'tower'); F.box(2, 4.3, -2, 2, 0, 2.7, 'block'); F.box(-2, 4.3, 2, 4.3, 0, 5.4, 'block');
          F.shard(3.1, 3.8, 0); F.shard(0, 6.5, 3.1); top = 8.1; a.sub = 'tower';
          F.decor('banner', 0, 7.4, -1.73, 2); F.decor('banner', -1.73, 7.4, 0, 3);
        } else if (R() < 0.34) {                              // a climb of rising pillars to a high table
          for (k = 0; k < 3; k++) { F.box(3.0, 4.4, 2.6 - k * 2.9, 4.0 - k * 2.9, 0, 1.1 * (k + 1), 'pillar'); F.shard(3.7, 1.1 * (k + 1) + 1.2, 3.3 - k * 2.9); }
          F.box(-1.7, 1.7, -4.2, -1.0, 0, 4.4, 'tower'); top = 4.4; a.sub = 'hop'; F.decor('banner', 0, 3.9, -0.73, 0);
          p = F.pt(0, -2.6); T.beacons.push({ x: p[0], y: a.h + top, z: p[1], r: 2.0, lit: false, isle: a.i }); solid(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5, a.h + top, a.h + top + 1.0, 'prop'); top = -1;
        } else if (R() < 0.5) {                               // a slab hung in the air over a spring
          sp0 = F.box(-0.8, 0.8, -0.8, 0.8, 0, 0.24, 'spring', { spring: true }); T.springs.push(sp0);
          F.box(1.9, 5.1, -1.7, 1.7, 4.2, 5.0, 'pad'); for (k = 0; k < 3; k++) F.shard(0, 2.6 + k * 1.3, 0);
          p = F.pt(3.9, 0); T.beacons.push({ x: p[0], y: a.h + 5.0, z: p[1], r: 2.0, lit: false, isle: a.i }); solid(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5, a.h + 5.0, a.h + 6.0, 'prop'); top = -1; a.sub = 'float';
        } else {                                              // a stepped dais
          F.box(-3.8, 3.8, -3.8, 3.8, 0, 1.1, 'block'); F.box(-2.6, 2.6, -2.6, 2.6, 1.1, 2.2, 'block'); F.box(-1.4, 1.4, -1.4, 1.4, 2.2, 3.3, 'block');
          for (k = 0; k < 4; k++) { var sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1; F.box(sx * 3.2 - 0.5, sx * 3.2 + 0.5, sz * 3.2 - 0.5, sz * 3.2 + 0.5, 1.1, 4.3, 'pillar'); F.shard(sx * 3.2, 5.4, sz * 3.2); }
          top = 3.3; a.sub = 'dais';
        }
        if (top > 0) { p = F.pt(0, 0); T.beacons.push({ x: p[0], y: a.h + top, z: p[1], r: 2.0, lit: false, isle: a.i }); solid(p[0] - 0.5, p[0] + 0.5, p[1] - 0.5, p[1] + 0.5, a.h + top, a.h + top + 1.0, 'prop'); }
      } else if (a.kind === 'vault') {
        var kind = vaultKinds[vk++ % vaultKinds.length], fs = freeSide(a);
        if (kind === 'islet' && !fs.length) kind = 'pillar';
        if (kind === 'sealed') {                              // a casket whose lid only gives under a stomp
          var cs = F.box(-1.3, 1.3, -1.3, 1.3, 0, 1.0, 'casket', { sealed: true });
          for (k = 0; k < 4; k++) F.shard((k & 1 ? 1 : -1) * 2.4, 1.2, (k & 2 ? 1 : -1) * 2.4);
          p = F.pt(0, 0); T.vaults.push({ x: p[0], y: a.h + 1.0, z: p[1], kind: kind, open: false, isle: a.i, rot: rot, s: cs });
        } else if (kind === 'spire') {                        // a smooth tower with nothing to kick off: climb it, or come down on it from above
          F.box(-1.5, 1.5, -1.5, 1.5, 0, 9.4, 'tower'); F.decor('banner', 0, 8.6, 1.23, 0);
          for (k = 0; k < 3; k++) F.shard(0, 3 + k * 2.4, 2.1);
          p = F.pt(0, 0); T.vaults.push({ x: p[0], y: a.h + 9.4, z: p[1], kind: kind, open: false, isle: a.i, rot: rot });
        } else if (kind === 'chimney') {                      // wall kicks between a tower and a fin
          var Hc = r(6.6, 8.2);
          F.box(-3.4, 0, -1.7, 1.7, 0, Hc, 'tower'); F.box(3.0, 3.8, -1.7, 1.7, 0, Hc + 0.5, 'fin');
          for (k = 1; k <= 3; k++) F.shard(1.5, Hc * k / 3.4, 0);
          p = F.pt(-1.9, 0); q = F.pt(1.5, 0);
          T.vaults.push({ x: p[0], y: a.h + Hc, z: p[1], kind: kind, open: false, isle: a.i, rot: rot });
          q = F.pt(3.4, 0); memSpots.push({ x: q[0], y: a.h + Hc + 1.9, z: q[1], at: 'fin' }); q = F.pt(1.5, 0);
          T.chimneys.push({ x: q[0], z: q[1], y: a.h, top: a.h + Hc, ux: F.pt(1, 0)[0] - F.pt(0, 0)[0], uz: F.pt(1, 0)[1] - F.pt(0, 0)[1] });
        } else if (kind === 'pillar') {                       // too tall for a plain jump and grab
          F.box(-1.4, 1.4, -1.4, 1.4, 0, 5.2, 'tower');           // nothing stands near it: any footing here would be a way up
          F.decor('tile', -3.4, 0, -3.4, 0); F.decor('tileBroken', 3.4, 0, 3.4, 1); F.decor('candles', 3.2, 0, -3.2, 2);
          F.shard(-3.4, 1.2, -3.4); F.shard(0, 3.2, 2.4); F.shard(0, 3.2, -2.4);
          p = F.pt(0, 0); T.vaults.push({ x: p[0], y: a.h + 5.2, z: p[1], kind: kind, open: false, isle: a.i, rot: rot });
        } else {                                              // an islet across a gap too wide for a plain jump
          var d = pick(fs), G = ISLET_GAP, hx = DIRS[d][0], hz = DIRS[d][1], ex = a.cx + hx * a.hw, ez = a.cz + hz * a.hd, hI = a.h - 0.4;
          a.reserved[d] = true;
          var ix = ex + hx * (G + 2.3), iz = ez + hz * (G + 2.3);
          solid(ix - 2.3, ix + 2.3, iz - 2.3, iz + 2.3, hI - 2.2, hI, 'islet', { islet: true });
          for (k = 1; k <= 3; k++) shard(ex + hx * G * k / 4, a.h + 1.6 + (k === 2 ? 0.5 : 0), ez + hz * G * k / 4);
          T.vaults.push({ x: ix + hx * 0.6, y: hI, z: iz + hz * 0.6, kind: kind, open: false, isle: a.i, rot: (d + 1) & 3 });
          // something to look at on the island itself
          F.box(-2.2, -1.2, -2.2, -1.2, 0, 3.1, 'pillar'); F.box(1.2, 2.2, -2.2, -1.2, 0, 3.1, 'pillar'); F.box(-2.5, 2.5, -2.3, -1.1, 3.1, 3.9, 'lintel');
          F.shard(0, 5.0, -1.7);
        }
      } else {
        var kindR = pick(P.wisps ? ['colonnade', 'spring', 'walls', 'obelisks', 'rotunda', 'ramp', 'nest', 'obelisks', 'rotunda'] : ['colonnade', 'spring', 'walls', 'obelisks', 'rotunda', 'ramp']);
        a.sub = kindR;
        if (kindR === 'colonnade') {
          for (k = -1; k <= 1; k++) { F.box(k * 3.4 - 0.55, k * 3.4 + 0.55, -2.6, -1.5, 0, 3.2, 'pillar'); F.box(k * 3.4 - 0.55, k * 3.4 + 0.55, 1.5, 2.6, 0, k === 1 ? 1.4 : 3.2, 'pillar'); F.shard(k * 3.4, 4.3, -2.05); }
          F.box(-4.1, 0.7, -2.7, -1.4, 3.2, 4.0, 'lintel'); F.shard(-1.7, 5.1, -2.05); F.shard(-3.4, 5.1, -2.05); F.shard(0, 5.1, -2.05);
        } else if (kindR === 'spring') {
          var sp = F.box(-0.8, 0.8, -0.8, 0.8, 0, 0.24, 'spring', { spring: true }); T.springs.push(sp);
          F.box(2.6, 5.0, -1.2, 1.2, 5.2, 6.0, 'pad'); F.box(-5.0, -2.6, -1.2, 1.2, 6.6, 7.4, 'pad');
          for (k = 0; k < 3; k++) { F.shard(0, 3 + k * 1.8, 0); F.shard(3.8, 7.1, -0.7 + k * 0.7); F.shard(-3.8, 8.5, -0.7 + k * 0.7); }
          p = F.pt(-3.8, 0); memSpots.push({ x: p[0], y: a.h + 9.3, z: p[1], at: 'spring' });
        } else if (kindR === 'obelisks') {                    // a rising row of stones, and a ring above the last that throws you at the sky
          for (k = 0; k < 4; k++) { F.box(-4.3 + k * 2.6, -2.9 + k * 2.6, -0.7, 0.7, 0, 1.1 * (k + 1), 'pillar'); F.shard(-3.6 + k * 2.6, 1.1 * (k + 1) + 1.2, 0); }
          p = F.pt(4.2, 0); T.rings.push({ x: p[0], y: a.h + 6.6, z: p[1], up: true, hit: false });
          for (k = 0; k < 5; k++) F.shard(4.2, 8.2 + k * 1.2, 0);
          memSpots.push({ x: p[0], y: a.h + 14.6, z: p[1], at: 'ring' });
        } else if (kindR === 'rotunda') {                     // a square walk on four posts, a spring in the middle to reach it
          sp0 = F.box(-0.8, 0.8, -0.8, 0.8, 0, 0.24, 'spring', { spring: true }); T.springs.push(sp0);
          for (k = 0; k < 4; k++) { var qx = k & 1 ? 1 : -1, qz = k & 2 ? 1 : -1; F.box(qx * 3.6 - 0.6, qx * 3.6 + 0.6, qz * 3.6 - 0.6, qz * 3.6 + 0.6, 0, 3.3, 'pillar'); }
          F.box(-4.2, 4.2, 3.0, 4.2, 3.3, 4.1, 'lintel'); F.box(-4.2, 4.2, -4.2, -3.0, 3.3, 4.1, 'lintel'); F.box(3.0, 4.2, -3.0, 3.0, 3.3, 4.1, 'lintel'); F.box(-4.2, -3.0, -3.0, 3.0, 3.3, 4.1, 'lintel');
          for (k = 0; k < 12; k++) { var ra = k / 12 * 6.283, rm = 3.6 / Math.max(Math.abs(Math.cos(ra)), Math.abs(Math.sin(ra))); F.shard(Math.cos(ra) * rm, 5.2, Math.sin(ra) * rm); }
          F.shard(0, 3.2, 0); F.shard(0, 4.6, 0);
        } else if (kindR === 'ramp') {                        // a long chute to run or slide down, and star-glass flung off the end of it
          var rdir = [[-1, 'x'], [1, 'z'], [1, 'x'], [-1, 'z']][rot & 3];
          F.box(-2.6, 4.2, -1.4, 1.4, -0.2, 3.0, 'ramp', { ramp: { axis: rdir[1], dir: rdir[0], low: a.h } });
          F.box(-4.4, -2.6, -1.4, 1.4, 0, 3.0, 'block'); F.box(-4.4, -2.6, 1.4, 3.2, 0, 1.5, 'block');
          for (k = 0; k < 8; k++) F.shard(-1.8 + k * 1.5, Math.max(0, 3.0 - (k * 1.5 + 0.8) * 0.44) + 1.1 + (k > 4 ? 0.4 : 0), 0);
        } else if (kindR === 'nest') {                        // a hoard, and the wisps that circle it
          F.box(-1, 1, -1, 1, 0, 0.9, 'block'); for (k = 0; k < 6; k++) F.shard((k % 2 - 0.5) * 0.7, 2.0 + Math.floor(k / 2) * 0.9, (k % 3 - 1) * 0.5);
          p = F.pt(0, 0); for (k = 0; k < 3; k++) T.wisps.push({ x: p[0], y: a.h + 1.0, z: p[1], orbit: 3.4, speed: 2.2, phase: k * 2.094, alive: true });
        } else {
          F.box(-4.2, 0.6, -3.4, -2.6, 0, 3.0, 'wall'); F.box(-4.2, -3.4, -2.6, 2.2, 0, 2.1, 'wall'); F.box(2.4, 3.6, 0.8, 2.0, 0, 3.9, 'pillar');
          for (k = 0; k < 4; k++) F.shard(-3.6 + k * 1.3, 4.1, -3.0);
          F.shard(3.0, 5.0, 1.4); F.shard(-3.8, 3.2, 0); F.shard(-3.8, 3.2, 1.4);
        }
      }
      a.rot = rot;
    });

    /* ---- a path of crumbling stones off a free side, to a cache anyone can reach if they keep moving ---- */
    var nCache = 0;
    others.slice().reverse().forEach(function (a) {
      if (nCache >= P.caches) return; var fs = freeSide(a).filter(function (d) { return !a.reserved[d]; }); if (!fs.length) return;
      var d = pick(fs), hx = DIRS[d][0], hz = DIRS[d][1], ex = a.cx + hx * a.hw, ez = a.cz + hz * a.hd, u = 0, y = a.h, k;
      a.reserved[d] = true; nCache++;
      for (k = 0; k < 3; k++) { u += 2.1; y += 0.4; var cx = ex + hx * (u + 1), cz = ez + hz * (u + 1), cs = solid(cx - 1, cx + 1, cz - 1, cz + 1, y - 0.5, y, 'crumble'); T.crumbles.push({ s: cs, t: 0, gone: false }); shard(cx, y + 1.2, cz); u += 2; }
      u += 2.1; var ix = ex + hx * (u + 1.8), iz = ez + hz * (u + 1.8); y += 0.3;
      solid(ix - 1.8, ix + 1.8, iz - 1.8, iz + 1.8, y - 2, y, 'islet', { islet: true });
      T.vaults.push({ x: ix + hx * 0.5, y: y, z: iz + hz * 0.5, kind: 'cache', open: false, isle: a.i, rot: (d + 1) & 3 });
      memSpots.push({ x: ix - hx * 0.9 + hz * 1.1, y: y + 1.2, z: iz - hz * 0.9 + hx * 1.1, at: 'cache' });
    });

    /* ---- lobes on free corners, so islands are not plain rectangles; and loose dressing ---- */
    var lobes = [];
    T.isles.forEach(function (a) {
      for (var k = 0; k < 4; k++) {
        if (R() < 0.3) continue;
        var sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1, dX = sx > 0 ? 0 : 2, dZ = sz > 0 ? 1 : 3;
        if (a.reserved[dX] || a.reserved[dZ]) continue;
        var hs = r(2.6, 4.2), ox = r(0.4, 2.2), oz = r(0.4, 2.2), x = a.cx + sx * (a.hw + ox - hs * 0.3), z = a.cz + sz * (a.hd + oz - hs * 0.3);
        if (a.mouth[dX] != null && Math.abs(a.mouth[dX] - z) < hs + 3) continue;
        if (a.mouth[dZ] != null && Math.abs(a.mouth[dZ] - x) < hs + 3) continue;
        a.rects.push(solid(x - hs, x + hs, z - hs, z + hs, a.h - SLAB, a.h, 'isle', { isle: a.i, lobe: true }));
        if (!a.hub && hs > 3) { lobes.push({ a: a, x: x + sx * 0.4, z: z + sz * 0.4, sx: sx, sz: sz, k: R() }); continue; }
        if (R() < 0.6) { var dk = pick(['rubble', 'urn', 'crates', 'candles']), dx = x + sx * hs * 0.3, dz = z + sz * hs * 0.3; decor(dk, dx, a.h, dz, Math.floor(R() * 4)); if (dk === 'urn' || dk === 'crates') solid(dx - 0.37, dx + 0.37, dz - 0.37, dz + 0.37, a.h, a.h + 0.75, 'prop'); }
        if (R() < 0.5) shard(x + sx * (hs - 1), a.h + 1.1, z + sz * (hs - 1));
      }
      // paving stones and weeds around the rim, clear of the middle
      for (k = 0; k < 7; k++) { var px = r(-a.hw + 1.4, a.hw - 1.4), pz = r(-a.hd + 1.4, a.hd - 1.4); if (Math.abs(px) < 5.4 && Math.abs(pz) < 5.4) continue; decor(pick(['tile', 'tileBroken', 'weeds', 'weeds']), a.cx + px, a.h, a.cz + pz, Math.floor(R() * 4)); }
    });

    /* ---- thermals on the big lobes: jump in and ride up to a slab in the sky ---- */
    lobes.sort(function (p, q) { return p.k - q.k; });
    lobes.forEach(function (L, n) {
      var a = L.a, k;
      if (n < P.drafts) {
        T.drafts.push({ x: L.x, z: L.z, y0: a.h, y1: a.h + 13, r: 1.7 }); decor('grate', L.x, a.h, L.z, 0);
        var px = L.x + L.sx * 3.4, pz = L.z + L.sz * 3.4; solid(px - 1.4, px + 1.4, pz - 1.4, pz + 1.4, a.h + 9.8, a.h + 10.6, 'pad');
        for (k = 0; k < 4; k++) shard(L.x + Math.cos(k * 1.6) * 0.7, a.h + 3 + k * 2.2, L.z + Math.sin(k * 1.6) * 0.7);
        shard(px - 0.6, a.h + 11.7, pz); shard(px + 0.6, a.h + 11.7, pz); memSpots.push({ x: px, y: a.h + 12.6, z: pz, at: 'thermal' });
      } else if (R() < 0.6) { var dk = pick(['rubble', 'urn', 'crates', 'candles']); decor(dk, L.x, a.h, L.z, Math.floor(R() * 4)); if (dk === 'urn' || dk === 'crates') solid(L.x - 0.37, L.x + 0.37, L.z - 0.37, L.z + 0.37, a.h, a.h + 0.75, 'prop'); }
    });

    /* ---- wisps that walk the rims ---- */
    var nW = Math.round(P.wisps * (opts.wispMul || 1));
    for (var wi = 0; wi < nW && others.length; wi++) {
      var wa = others[Math.floor(R() * others.length)], wd = Math.floor(R() * 4), wn = 0;
      while (wn < 4 && wa.mouth[wd] != null) { wd = (wd + 1) & 3; wn++; }   // never on a side where a bridge lands: you could not see it coming
      if (wn === 4) { T.wisps.push({ x: wa.cx, y: wa.h + 1.0, z: wa.cz, orbit: Math.min(wa.hw, wa.hd) - 1.6, speed: r(1.6, 2.4), phase: R() * 6.283, alive: true }); continue; }
      var whx = DIRS[wd][0], whz = DIRS[wd][1];
      T.wisps.push({ x: wa.cx + whx * (wa.hw - 1.5), y: wa.h + 1.0, z: wa.cz + whz * (wa.hd - 1.5), ax: whz ? 1 : 0, az: whx ? 1 : 0, range: (whz ? wa.hw : wa.hd) - 2.6, speed: r(1.6, 2.6), phase: R() * 6.283, alive: true });
    }

    /* ---- rings in the air over the steeper bridges: a line to fly down, or to snatch at with a jump ---- */
    var steep = T.bridges.filter(function (b) { return b.len >= 11; }).sort(function (p, q) { return q.dh - p.dh; }), nR = Math.round(P.rings * (opts.ringMul || 1));
    steep.slice(0, nR).forEach(function (b) {
      var lowI = T.isles[b.a], highI = T.isles[b.b], n = Math.max(3, Math.min(5, Math.round(b.len / 4)));
      for (var k = 0; k < n; k++) { var f = (k + 0.5) / n, u = b.u0 + b.dir * b.len * (1 - f), y = highI.h + 2.2 + (lowI.h - highI.h) * f; T.rings.push({ x: b.axis === 'x' ? u : b.lane, y: y, z: b.axis === 'x' ? b.lane : u, axis: b.axis, hit: false }); }
    });

    /* ---- one memory, somewhere that takes a little finding ---- */
    if (!memSpots.length && T.beacons.length) { var mb = T.beacons[Math.floor(R() * T.beacons.length)]; memSpots.push({ x: mb.x, y: mb.y + 3.2, z: mb.z }); }
    T.rings.forEach(function (g, n) { if (!g.up && n % 4 === 0) memSpots.push({ x: g.x, y: g.y + 2.6, z: g.z, at: 'bridge' }); });   // high over a bridge, above the line of rings
    var kinds = []; memSpots.forEach(function (m) { if (kinds.indexOf(m.at || 'beacon') < 0) kinds.push(m.at || 'beacon'); });
    var mk = kinds[Math.floor(R() * kinds.length)], of = memSpots.filter(function (m) { return (m.at || 'beacon') === mk; });
    T.memory = of.length ? of[Math.floor(R() * of.length)] : null; if (T.memory) T.memory.taken = false;

    // the high realms have weather: now and then a gust leans on anyone in the air. Gentle enough that every bridge still crosses in it.
    T.gust = P.gust || 0; var ga = Math.floor(R() * 4) * Math.PI / 2 + r(-0.5, 0.5); T.gustX = Math.cos(ga); T.gustZ = Math.sin(ga);

    var minH = 1e9, maxH = -1e9; T.isles.forEach(function (a) { minH = Math.min(minH, a.h); maxH = Math.max(maxH, a.h); });
    T.minH = minH; T.maxH = maxH; T.seaY = minH - 16; T.killY = minH - 13; T.hub = hubIsle.i;
    T.start = function () { return T.spawn; };
    T.isleAt = function (x, z) { var best = null, bd = 1e9; for (var n = 0; n < T.isles.length; n++) { var a = T.isles[n], d = Math.max(Math.abs(x - a.cx) - a.hw, Math.abs(z - a.cz) - a.hd); if (d < bd) { bd = d; best = a; } } return best; };
    return T;
  }

  var api = { Isles: Isles, TIERS: TIERS, CELL: CELL, SLAB: SLAB, ISLET_GAP: ISLET_GAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.World = api;
})(typeof window !== 'undefined' ? window : this);
