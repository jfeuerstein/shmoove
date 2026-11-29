/* Shmoove — the game loop: an expedition from daylight to dusk, the camera, touch and keyboard input, the HUD,
   and the 3D side of the home screen and the starfall. Menus live in ui.js and talk to this through window.Game. */
(function () {
  'use strict';
  var S = window.Sim, Wd = window.World, D = window.Data, G = window.Gfx, THREE = window.THREE;
  var Sfx = window.Sfx = window.Sfx || {}; ['unlock', 'setMuted', 'music', 'setDay', 'jump', 'airJump', 'kick', 'land', 'spring', 'dive', 'stomp', 'glide', 'mantle', 'step', 'glass', 'beacon', 'vault', 'fall', 'respawn', 'tick', 'extract', 'nightfall', 'ui', 'uiBack', 'equip', 'levelUp', 'claim', 'deny', 'starFall', 'starLand', 'reveal', 'rankUp'].forEach(function (k) { if (typeof Sfx[k] !== 'function') Sfx[k] = function () { }; });
  function $(q) { return document.querySelector(q); }
  var app = $('#app'), canvas = $('#gl'), STEP = 1 / 120, HOME_SEED = 7919, FIRST_SEED = 4242;
  var store = null; try { store = window.localStorage; store.getItem('x'); } catch (e) { store = null; }
  var save = D.load(store);
  var Game = window.Game = { save: save, mode: 'load', stage: { t: 0.5, dist: 8.2, h: 2.3, lookY: 1.5, shift: 0, spin: 0.07 }, on: {} };
  var saveWarned = false;
  Game.persist = function () { var okk = false; try { if (store) { store.setItem('shmoove-save-v1', JSON.stringify(save)); okk = true; } } catch (e) { okk = false; } if (!okk && !saveWarned) { saveWarned = true; setTimeout(function () { toast('Progress cannot be saved here', 'This browser is blocking storage. Private browsing does that.', 6); }, 1500); } };
  function opt(k, d) { return save.opt && save.opt[k] != null ? save.opt[k] : d; }
  function buzz(ms) { try { if (navigator.vibrate && opt('haptics', true)) navigator.vibrate(ms); } catch (e) { /* unsupported */ } }

  /* ---------------- scene ---------------- */
  var scene, env, camera, parts, blob, heroLight, T = null, W = null, shardFx = null, rig = null, time = 0, dayT = 0.5, paused = false;
  var cam = { yaw: 0, pitch: 0.3, dist: 11, x: 0, y: 2, z: 0, manual: 0, shake: 0 }, focus = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
  function setMode(m) { if (m !== Game.mode && m !== 'result') { toastT = 0; $('#toast').classList.remove('on'); } Game.mode = m; app.className = m + (paused ? ' paused' : '') + (run && run.picking && m === 'play' ? ' boon' : '') + (opt('lefty', false) ? ' lefty' : '') + (run && run.over && (m === 'play' || m === 'result') ? ' over' : '') + (app.classList.contains('sheet') && m === 'home' ? ' sheet' : ''); if (env && T) env.setAz(m === 'home' || m === 'reveal' ? Math.PI / 2 - (Math.atan2(front()[0], front()[1]) + 1.25) : 0.9); }
  Game.setMode = setMode;

  function setWorld(seed, tier, theme, o) {
    if (W) G.disposeWorld(W);
    T = Wd.Isles(seed, tier, o); W = G.buildWorld(T, theme || 'dawn'); env.setGrade(G.theme); scene.add(W.root); shardFx = G.makeShards(W.root, T.shards);
    Game.T = T; Game.W = W;
  }
  function setHero(cid) {
    var c = D.byId[cid] || D.byId.pip, r = G.rig(c.model);
    if (rig && rig !== r) scene.remove(rig.root);
    rig = r; rig.reset(); if (rig.root.parent !== scene) scene.add(rig.root); rig.root.visible = true; rig.play('idle', 0.2);
    var sp = T.start(); rig.root.position.set(sp.x, sp.y - 0.05, sp.z); rig.root.rotation.y = sp.yaw;
    Game.heroId = c.id;
  }
  Game.setHero = setHero;
  function front() { var a = T.gate.rot * Math.PI / 2; return [Math.sin(a), Math.cos(a)]; }

  function goHome() {
    paused = false; run = null; $('#vig').style.opacity = 0; if (!T || T.seed !== HOME_SEED || T.tier !== 0) setWorld(HOME_SEED, 0, 'dawn');
    T.beacons.forEach(function (b, i) { G.lightBeacon(W, i); });
    setHero(save.active); var f = front(); cam.yaw = Math.atan2(f[0], f[1]) + 0.35; Game.stage.t = 0.52; Game.stage.shift = 0; Game.stage.dist = 8.2; Game.stage.h = 2.3; Game.stage.lookY = 1.5; Game.stage.spin = 0.07;
    setMode('home'); Sfx.music('home'); if (Game.on.home) Game.on.home();
  }
  Game.goHome = goHome;

  /* ---------------- a run ---------------- */
  var run = null, acc = 0;
  function startRun(o) {
    o = o || {}; var dl = o.daily && D.daily ? D.daily(save) : null, mut = dl ? dl.mutator : null, realm = D.REALMS[o.first ? 0 : dl ? dl.realm : Math.min(save.realm, D.topRealm ? D.topRealm(save) : 0, D.REALMS.length - 1)], seed = o.first ? FIRST_SEED : dl ? dl.seed >>> 0 : (Math.random() * 4294967296) >>> 0, kit = D.build(save, S);
    var asc = !dl && !o.first && D.ascentOf ? D.ascentOf(save, realm.id) : { level: 0, day: 1, wisps: 1 };
    setWorld(seed, realm.id, realm.theme, mut ? { wispMul: mut.wispMul || 1, ringMul: mut.ringMul || 1 } : o.first ? { near: true } : asc.level ? { wispMul: asc.wisps } : null); setHero(save.active);
    if (mut) { var mj = mut.jump || 1, mr = mut.run || 1; kit.t.jumpHeight *= mj; kit.t.apexTime *= Math.sqrt(mj); kit.t.runSpeed *= mr; kit.t.maxSpeed *= mr; if (mut.glide && !kit.m.glide) { kit.m.glide = true; kit.R.moves.push('glide'); } }
    var sp = T.start(), p = S.makePlayer(sp.x, sp.y, sp.z, sp.yaw), day = Math.round((realm.day + kit.R.day) * (mut && mut.day || 1) * asc.day);
    run = { p: p, cfg: { m: kit.m, t: kit.t }, R: kit.R, realm: realm.id, day: day, left: day, started: false, shards: 0, streak: 0, streakT: 0, beacons: 0, vaults: [], falls: 0, saves: kit.R.saves, over: false, gateT: 0, leftHub: false, stepT: 0, tickT: 0, hint: save.stats.runs < 2 ? 1 : 0, hintT: 0, t0: time, fade: 0, respawnT: 0, endT: 0, lastIsle: null,
      wisps: 0, rings: 0, flow: 0, flowT: 0, flowOn: false, flowPeak: 0, invuln: 0, guard: kit.R.wispGuard || 0, boons: [], picking: false, memory: false, daily: !!dl, dailyDay: dl ? dl.day : null, ascent: asc.level, mutator: mut, payMul: mut && mut.pay || 1, glassMul: mut && mut.glassMul || 1, baseRun: kit.t.runSpeed, baseMax: kit.t.maxSpeed, trail: D.trailColor ? D.trailColor(save) : null,
      errands: (D.pickErrands ? D.pickErrands(seed, realm.id) : []).map(function (e) { return { id: e.id, k: e.k, n: e.n, name: e.name, done: false }; }) };
    p.stam = S.pipCount(run.cfg);
    cam.yaw = sp.yaw + Math.PI - 1.05; cam.pitch = 0.3; cam.dist = 11; cam.manual = 1.2; focus.set(sp.x, sp.y + 1.3, sp.z);   // off to one side, so the first frame is sky and islands rather than the gate's lintel
    dayT = 0.03; acc = 0; paused = false; run.flowShards = 0; run.moveBoon = false; run.offerT = 0; run.gustT = 10; run.gustOn = 0; run.gustSign = 1; run.gustWarned = false;
    camera.clearViewOffset(); st.shift = 0; curShift = 0; Game.stage.shift = 0;   // the menus slide the view up to clear a sheet; a run must not inherit that
    syncButtons(); buildHud(); clearInput(); setMode('play'); Sfx.music('run'); Sfx.setDay(0);
    if (run.hint) toast(realm.name, 'Light a beacon, then come home through the gate before dark.', 3.2);
    else toast(mut ? mut.name : realm.name + (asc.level ? ' \u00b7 Ascent ' + asc.level : ''), mut ? mut.text : T.beacons.length + ' beacons to light. Be home before dark.', 3.6);
  }
  function syncButtons() { $('#b-dive').hidden = !run.cfg.m.dive; $('#b-crouch').hidden = !(run.cfg.m.slide || run.cfg.m.stomp || run.cfg.m.highJump); }
  Game.startRun = startRun;

  function endRun(extracted) {
    if (!run || run.over) return; run.over = true; run.extracted = extracted;
    run.errands.forEach(function (e) { if (!e.done && errandMet(e, true)) e.done = true; });
    var res = D.settle(save, { realm: run.realm, shards: run.shards, beacons: run.beacons, beaconsTotal: T.beacons.length, vaults: run.vaults, vaultsTotal: T.vaults.length, extracted: extracted, falls: run.falls, timeLeft: run.left, dustBonus: run.R.dust, vaultBonus: run.R.vault,
      wisps: run.wisps, rings: run.rings, wispPay: run.R.wispPay || 0, flowPeak: run.flowPeak, flowShards: run.flowShards, perks: run.R, errandsDone: run.errands.filter(function (e) { return e.done; }).map(function (e) { return e.id; }), errandsTotal: run.errands.length, memory: run.memory, daily: run.daily, dailyDay: run.dailyDay, ascent: run.ascent, payMul: run.payMul, glassMul: run.glassMul });
    $('#app').classList.remove('boon'); run.picking = false; run.respawnT = 0; run.fade = 0; run.invuln = 0; $('#vig').style.opacity = 0; rig.root.visible = true;
    Game.persist(); run.res = res; clearInput(); setMode('play');
    if (extracted) { Sfx.extract(); parts.emit(60, run.p.x, run.p.y + 1, run.p.z, { color: 0xffd774, speed: 5, life: 1.2, size: 0.7, g: 1 }); buzz([20, 40, 20]); }
    else { Sfx.nightfall(); buzz([40, 60, 90]); }
    Sfx.music(extracted ? 'home' : 'night');
    setTimeout(function () { if (run && run.over) { setMode('result'); if (Game.on.result) Game.on.result(run, res, T); } }, extracted ? 1300 : 1700);
  }
  Game.endRun = endRun;

  /* ---------------- HUD ---------------- */
  var toastT = 0, marks = [];
  function toast(text, sub, secs) { var e = $('#toast'); e.textContent = text; if (sub) { var s = document.createElement('small'); s.textContent = sub; e.appendChild(s); } e.classList.add('on'); toastT = secs || 2.4; }
  Game.toast = toast; Game.clearToast = function () { toastT = 0; $('#toast').classList.remove('on'); };
  function buildHud() {
    var b = '', v = '', i; for (i = 0; i < T.beacons.length; i++) b += '<i></i>'; for (i = 0; i < T.vaults.length; i++) v += '<i></i>';
    $('#h-beacons').innerHTML = b; $('#h-vaults').innerHTML = v; $('#h-glassn').textContent = '0';
    var box = $('#marks'); box.innerHTML = ''; marks = [];
    function mk(cls, o, kind) { var e = document.createElement('div'); e.className = 'mark ' + cls; e.innerHTML = '<b></b><span></span>'; box.appendChild(e); marks.push({ e: e, o: o, kind: kind, t: e.lastChild, last: '' }); }
    T.beacons.forEach(function (o) { mk('', o, 'beacon'); }); T.vaults.forEach(function (o) { mk('vault', o, 'vault'); }); mk('gate', T.gate, 'gate');
    hudPips(true); setTimeout(function () { var r = $('#h-pips').getBoundingClientRect(), a = app.getBoundingClientRect(); markTop = Math.max(150, r.bottom - a.top + 30); }, 60); $('#h-flow').className = ''; $('#h-flow').firstChild.style.width = '0%'; $('#h-floats').innerHTML = '';
  }
  function floater(text, cls) { var box = $('#h-floats'); if (box.children.length > 3) box.removeChild(box.firstChild); var e = document.createElement('div'); e.className = 'fl ' + (cls || ''); e.textContent = text; box.appendChild(e); setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 1100); }
  function gain(sec) { run.left += sec; if (run.left > run.day) run.day = run.left; floater('+' + (Math.round(sec * 10) / 10) + ' s', 'up'); }
  function addFlow(x) {
    run.flow = Math.min(1, run.flow + x * (run.R.flowGain || 1)); run.flowT = 2.4 * (run.R.flowHold || 1);
    if (run.flow >= 1 && !run.flowOn) { run.flowOn = true; run.flowPeak = 1; Sfx.levelUp(); floater('Flow', 'flow'); buzz(15); hintOnce('flow', 'Flow', 'Keep moving: you run faster and star-glass is worth more while it lasts.'); }
  }
  function errandMet(e, final) {
    var k = e.k, n = e.n;
    if (k === 'shards') return run.shards >= n; if (k === 'beacons') return run.beacons >= (n >= 99 ? T.beacons.length : n); if (k === 'vaults') return run.vaults.length >= n;
    if (k === 'wisps') return run.wisps >= n; if (k === 'rings') return run.rings >= n; if (k === 'flow') return run.flowPeak >= 1; if (k === 'memory') return run.memory;
    if (!final || !run.extracted) return false;
    if (k === 'nofall') return run.falls === 0; if (k === 'time') return run.left >= n; return false;
  }
  function hintOnce(key, text, sub) { save.seen = save.seen || {}; if ((save.seen[key] || 0) >= 2 || toastT > 0.4) return false; save.seen[key] = (save.seen[key] || 0) + 1; toast(text, sub, 3.6); return true; }
  function hudPips(force) {
    var pm = S.pipCount(run.cfg), s = ''; for (var q = 0; q < pm; q++) s += '<i class="' + (run.p.stam >= q + 0.99 ? 'f' : '') + '"></i>';
    var pe = $('#h-pips'); if (force || pe.dataset.h !== s) { pe.innerHTML = s; pe.dataset.h = s; }
  }
  var frameN = 0;
  function hud() {
    if (!run) return; var P = run.p;
    if ((frameN % 6) === 0) {
      var s = Math.max(0, Math.ceil(run.left)), te = $('#h-time'); te.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); te.className = 'num' + (s <= 15 && !run.over ? ' low' : '');
      var f = Math.max(0, Math.min(1, run.left / run.day)), a = Math.PI * (1 - f), ox = 84 + Math.cos(a) * -74, oy = 54 - Math.sin(a) * 74;
      $('#h-orb').setAttribute('transform', 'translate(' + ox.toFixed(1) + ' ' + oy.toFixed(1) + ')'); $('#h-arc').setAttribute('stroke-dasharray', ((1 - f) * 100).toFixed(1) + ' 100');
      $('#h-glassn').textContent = run.shards; hudPips(false); var fe = $('#h-flow'); fe.firstChild.style.width = Math.round(run.flow * 100) + '%'; fe.className = run.flowOn ? 'on' : run.flow > 0.02 ? 'some' : '';
      $('#vig').style.opacity = run.fade > 0 ? Math.min(1, run.fade * 2.5) : run.left < 15 && !run.over ? 0.35 + 0.2 * Math.sin(time * 6) : 0;
    }
    // edge markers for what is left to do: clear of the clock and its pips, out of the bottom third, never on top of
    // each other. A target behind the camera goes to the nearer side edge, not across the middle of the screen.
    var w = app.clientWidth, h = app.clientHeight, top = markTop || 150, bot = h * 0.6, placed = [];
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i], o = m.o, show = m.kind === 'gate' ? (run.beacons > 0 || run.left < 45 || run.vaults.length > 0) : m.kind === 'beacon' ? !o.lit : !o.open;
      var dx = o.x - P.x, dy = o.y - P.y, dz = o.z - P.z, dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (m.kind === 'vault' && dist > 45) show = false;
      if (!show || dist < 7 || run.over) { if (m.vis) { m.e.style.opacity = 0; m.vis = false; } continue; }
      vA.set(o.x, o.y + (m.kind === 'gate' ? 3 : 2.6), o.z).project(camera);
      var behind = vA.z > 1, sx = (vA.x * 0.5 + 0.5) * w, sy = (-vA.y * 0.5 + 0.5) * h;
      if (behind) { sx = sx < w / 2 ? w - 26 : 26; sy = top + (bot - top) * 0.55; }
      var cx = Math.max(26, Math.min(w - 26, sx)), cy = Math.max(top, Math.min(bot, sy));
      for (var q = 0, guard = 0; q < placed.length && guard < 40; q++) { if (Math.abs(placed[q][0] - cx) < 46 && Math.abs(placed[q][1] - cy) < 44) { cy = placed[q][1] + 46; if (cy > bot) { cy = top + ((cy - bot) % 46); cx += cx < w / 2 ? 50 : -50; } q = -1; guard++; } }
      placed.push([cx, cy]);
      m.e.style.transform = 'translate(' + cx.toFixed(0) + 'px,' + cy.toFixed(0) + 'px)'; if (!m.vis) { m.e.style.opacity = 1; m.vis = true; }
      if ((frameN % 12) === 0) { var txt = Math.round(dist) + ' m'; if (txt !== m.last) { m.t.textContent = txt; m.last = txt; } }
    }
  }
  var markTop = 0;

  /* ---------------- input ---------------- */
  var keys = {}, pad = { mx: 0, my: 0, jump: false, dive: false, crouch: false }, ptr = {};
  function clearInput() { keys = {}; pad.mx = pad.my = 0; pad.jump = pad.dive = pad.crouch = false; ptr = {}; var j = $('#joy'); j.classList.add('idle'); j.firstChild.style.transform = ''; j.style.left = ''; j.style.top = ''; ['#b-jump', '#b-dive', '#b-crouch'].forEach(function (q) { $(q).classList.remove('down'); }); }
  function inRect(el, x, y, grow) { if (el.hidden) return false; var r = el.getBoundingClientRect(); return x > r.left - grow && x < r.right + grow && y > r.top - grow && y < r.bottom + grow; }
  var ctl = $('#ctl');
  ctl.addEventListener('pointerdown', function (e) {
    Sfx.unlock();
    var r = app.getBoundingClientRect(), x = e.clientX, y = e.clientY, kind;
    if (inRect($('#b-dive'), x, y, 8)) kind = 'dive';
    else if (inRect($('#b-crouch'), x, y, 8)) kind = 'crouch';
    else if ((x - r.left < r.width * 0.5) !== !!opt('lefty', false)) kind = 'joy';   // the running thumb's half: the left, unless they asked for the right
    else if (y - r.top > r.height * 0.6 || inRect($('#b-jump'), x, y, 30)) kind = 'jump';   // the lower right is Jump
    else kind = 'look';                                                                       // the sky is the camera
    if (kind === 'joy') { for (var id in ptr) if (ptr[id].kind === 'joy') { kind = 'look'; break; } }
    if (kind === 'joy') { var j = $('#joy'); j.style.left = (x - r.left) + 'px'; j.style.top = (y - r.top) + 'px'; j.classList.remove('idle'); }
    else if (kind !== 'look') { pad[kind] = true; $('#b-' + kind).classList.add('down'); }
    ptr[e.pointerId] = { kind: kind, x0: x, y0: y, lx: x, ly: y, moved: 0 };
    try { ctl.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    e.preventDefault();
  });
  ctl.addEventListener('pointermove', function (e) {
    var p = ptr[e.pointerId]; if (!p) return;
    if (p.kind === 'joy') {
      var dx = (e.clientX - p.x0) / 44, dy = (e.clientY - p.y0) / 44, l = Math.sqrt(dx * dx + dy * dy);
      if (l > 1) { dx /= l; dy /= l; p.x0 = e.clientX - dx * 44; p.y0 = e.clientY - dy * 44; var r = app.getBoundingClientRect(), j = $('#joy'); j.style.left = (p.x0 - r.left) + 'px'; j.style.top = (p.y0 - r.top) + 'px'; }
      pad.mx = dx; pad.my = -dy; $('#joy').firstChild.style.transform = 'translate(' + dx * 30 + 'px,' + dy * 30 + 'px)';
    } else {                                                  // any right-hand finger turns the camera as it moves
      var mx = e.clientX - p.lx, my = e.clientY - p.ly; p.lx = e.clientX; p.ly = e.clientY; p.moved += Math.abs(mx) + Math.abs(my);
      if (p.kind === 'look' || p.moved > 14) { var sn = opt('sens', 1); cam.yaw -= mx * 0.0065 * sn; cam.pitch = Math.max(0.08, Math.min(1.05, cam.pitch + my * 0.004 * sn * (opt('invertY', false) ? -1 : 1))); cam.manual = 2.2; }
    }
  });
  function pup(e) {
    var p = ptr[e.pointerId]; if (!p) return; delete ptr[e.pointerId];
    if (p.kind === 'joy') { pad.mx = pad.my = 0; var j = $('#joy'); j.classList.add('idle'); j.firstChild.style.transform = ''; j.style.left = ''; j.style.top = ''; }
    else if (p.kind !== 'look') { var still = false; for (var id in ptr) if (ptr[id].kind === p.kind) still = true; if (!still) { pad[p.kind] = false; $('#b-' + p.kind).classList.remove('down'); } }
  }
  ctl.addEventListener('pointerup', pup); ctl.addEventListener('pointercancel', pup);
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  var KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, Space: 1, KeyJ: 1, KeyK: 1, KeyC: 1, ShiftLeft: 1, ShiftRight: 1, KeyQ: 1, KeyE: 1 };
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (Game.mode === 'play' && run && !run.over) setPaused(!paused); return; }
    if (KEYS[e.code] && Game.mode === 'play') { keys[e.code] = true; e.preventDefault(); Sfx.unlock(); }
  });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });
  function readInput(dt) {
    var mx = pad.mx, my = pad.my;
    if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1; if (keys.KeyW || keys.ArrowUp) my += 1; if (keys.KeyS || keys.ArrowDown) my -= 1;
    if (keys.KeyQ || keys.ArrowLeft) { cam.yaw += 2.2 * dt; cam.manual = 1.2; } if (keys.KeyE || keys.ArrowRight) { cam.yaw -= 2.2 * dt; cam.manual = 1.2; }
    var gps = navigator.getGamepads ? navigator.getGamepads() : [], jump = pad.jump || !!keys.Space, dive = pad.dive || !!(keys.KeyJ || keys.ShiftLeft || keys.ShiftRight), crouch = pad.crouch || !!(keys.KeyK || keys.KeyC);
    for (var i = 0; i < gps.length; i++) { var g = gps[i]; if (!g || !g.connected || g.axes.length < 2) continue; if (Math.abs(g.axes[0]) + Math.abs(g.axes[1]) > 0.25) { mx += g.axes[0]; my -= g.axes[1]; } if (g.axes.length > 3 && Math.abs(g.axes[2]) > 0.2) { cam.yaw -= g.axes[2] * 2.4 * dt; cam.manual = 1.2; } if (g.buttons[0] && g.buttons[0].pressed) jump = true; if (g.buttons[2] && g.buttons[2].pressed) dive = true; if ((g.buttons[1] && g.buttons[1].pressed) || (g.buttons[7] && g.buttons[7].pressed)) crouch = true; break; }
    // stick up is away from the camera
    var fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    return { mx: fx * my - fz * mx, mz: fz * my + fx * mx, jump: jump, dive: dive && run.cfg.m.dive, crouch: crouch, grab: false, raw: Math.abs(mx) + Math.abs(my) };
  }
  function setPaused(v) {
    paused = v; app.classList.toggle('paused', v); clearInput(); lastTs = 0; if (v) Game.clearToast();
    if (v && run) { var box = $('#p-errands'); box.innerHTML = ''; run.errands.forEach(function (e) { var d = document.createElement('div'); d.className = e.done ? 'done' : ''; d.textContent = e.name; box.appendChild(d); }); if (run.boons.length) { var bl = document.createElement('p'); bl.textContent = 'Boons: ' + run.boons.join(', '); box.appendChild(bl); }
      var lg = document.createElement('p'); lg.className = 'legend'; lg.textContent = 'Under the clock: drops are beacons, squares are vaults, the bar is flow' + (S.pipCount(run.cfg) ? ', diamonds are air jumps' : '') + '. Markers: a drop is a beacon, a square a vault, the ring is the gate.'; box.appendChild(lg); }
  }
  Game.setPaused = setPaused;

  /* ---------------- run update ---------------- */
  function events() {
    var P = run.p;
    for (var i = 0; i < P.ev.length; i++) {
      var e = P.ev[i];
      if (e.k === 'jump') { rig.sqV = 5; parts.emit(e.type === 'bounce' ? 10 : 4, P.x, P.y + 0.1, P.z, { speed: 1.6, life: 0.4, size: 0.5, up: 0.2, color: 0xfff2d8 }); if (e.type === 'bounce' || e.type === 'triple') Sfx.spring(); else Sfx.jump(); }
      else if (e.k === 'airjump') { rig.sqV = 4; parts.emit(12, P.x, P.y + 0.2, P.z, { speed: 2.4, life: 0.5, size: 0.6, color: 0x6fe9d6, up: -0.2 }); Sfx.airJump(); }
      else if (e.k === 'kick') { addFlow(0.1); rig.sqV = 4; parts.emit(6, P.x - P.wnx * 0.3, P.y + 0.6, P.z - P.wnz * 0.3, { speed: 1.6, life: 0.35, size: 0.45, color: 0xfff2d8 }); Sfx.kick(); buzz(8); }
      else if (e.k === 'spring') { addFlow(0.08); rig.sqV = 7; parts.emit(16, P.x, P.y, P.z, { speed: 3, life: 0.6, size: 0.6, color: 0x6fe9d6 }); Sfx.spring(); buzz(15); }
      else if (e.k === 'dive') { addFlow(0.05); Sfx.dive(); } else if (e.k === 'stomp') Sfx.stomp(); else if (e.k === 'glide') Sfx.glide(); else if (e.k === 'mantle') Sfx.mantle();
      else if (e.k === 'land') { if (e.was === 'stomp' && P.gs && P.gs.sealed) breakSeal(P.gs);
        rig.sqV = Math.max(-9, e.vy * 0.28); parts.emit(e.was === 'stomp' ? 14 : 5, P.x, P.y + 0.1, P.z, { speed: e.was === 'stomp' ? 3.4 : 1.8, life: 0.4, size: 0.5, up: 0.1, color: 0xfff2d8 }); Sfx.land(-e.vy); if (e.vy < -18) { buzz(12); cam.shake = 0.25; } }
    }
    P.ev.length = 0;
  }
  function breakSeal(s) {
    for (var i = 0; i < T.vaults.length; i++) { var o = T.vaults[i]; if (o.s !== s || o.open) continue;
      o.open = true; run.vaults.push(o.kind); G.openVault(W, i); Sfx.vault(); Sfx.stomp(); buzz([20, 20, 40]); cam.shake = 0.35; addFlow(0.25); $('#h-vaults').children[run.vaults.length - 1].className = 'open';
      parts.emit(30, o.x, o.y + 0.3, o.z, { color: 0xfff2d8, speed: 4, life: 0.7, size: 0.5, g: 7 }); parts.emit(40, o.x, o.y + 0.8, o.z, { color: 0xffd774, speed: 4, life: 1.0, size: 0.6, g: 4, up: 0.9 });
      toast('Vault opened', 'Its stardust comes home with you.', 2.2); }
  }
  function respawn() {
    var P = run.p, a = run.lastIsle || T.isles[T.hub], free = run.saves > 0;
    run.falls++; run.flow = 0; run.flowOn = false; if (free) run.saves--; else { run.left -= run.R.fallCost; floater('\u2212' + Math.round(run.R.fallCost) + ' s', 'down'); }
    Sfx.fall(); buzz(30); run.fade = 0.6; run.respawnT = 0.28;
    toast(free ? 'Caught' : 'Into the cloud sea', free ? 'The first fall is free.' : '−' + Math.round(run.R.fallCost) + ' s of daylight', 1.8);
    // back to the last firm footing: never onto a stone that has since dropped away, or a ferry that has sailed
    var sf = P.safe, gs = sf ? S.groundAt(T, sf.x, sf.z, sf.y + 0.5) : null, firm = gs && gs.s && gs.s.c !== 'crumble' && gs.s.c !== 'mover' && Math.abs(gs.y - sf.y) < 0.6 && sf.y > T.killY + 4;
    run.respawnAt = firm ? sf : { x: a.cx, y: a.h, z: a.cz + a.hd - 1.5 };
  }
  function update(dt) {
    var P = run.p, inp = readInput(dt), n = 0;
    if (run.respawnT > 0) {
      run.respawnT -= dt; if (run.respawnT <= 0) { var q = run.respawnAt; P.x = q.x; P.y = q.y + 0.3; P.z = q.z; P.vx = P.vy = P.vz = 0; P.state = 'air'; P.grounded = false; P.air = null; P.rope = null; Sfx.respawn(); parts.emit(18, P.x, P.y + 0.8, P.z, { color: 0x6fe9d6, speed: 2, life: 0.6, size: 0.6 }); }
      return;
    }
    if (!run.started && (inp.raw > 0.2 || inp.jump)) run.started = true;
    acc += dt;
    while (acc >= STEP && n < 8) {
      S.step(P, T, run.cfg, inp, STEP); events(); acc -= STEP; n++;
      if (run.gustOn > 0 && !P.grounded && P.state !== 'hang' && P.state !== 'mantle' && P.state !== 'climb' && P.state !== 'wall') { P.vx += T.gustX * run.gustSign * T.gust * STEP; P.vz += T.gustZ * run.gustSign * T.gust * STEP; }
      for (var di = 0; di < T.drafts.length; di++) {            // thermals: step in and go up
        var dr = T.drafts[di], ddx = P.x - dr.x, ddz = P.z - dr.z; if (ddx * ddx + ddz * ddz > dr.r * dr.r || P.y < dr.y0 - 0.3 || P.y > dr.y1 || P.state === 'stomp' || P.state === 'mantle' || P.state === 'hang') continue;
        if (P.grounded) { if (P.y > dr.y0 + 0.5) continue; P.grounded = false; P.state = 'air'; P.gs = null; P.y += 0.06; P.vy = 5; P.air = null; if (!run.inDraft) { Sfx.glide(); hintOnce('draft', 'A thermal', 'It carries you up. Steer off it at the top.'); } }
        var lift = P.state === 'glide' ? 7 : 10; if (P.vy < lift) P.vy = Math.min(lift, P.vy + 75 * STEP); P.cut = false; run.inDraft = 0.3;
      }
      var r = 1.3 * run.R.magnet * (run.flowOn ? 1.4 : 1), r2 = r * r, L = T.shards;
      for (var k = 0; k < L.length; k++) {
        var sh = L[k]; if (sh.taken) continue;
        var dx = sh.x - P.x, dz = sh.z - P.z; if (dx > 12 || dx < -12 || dz > 12 || dz < -12) continue;
        var dy = sh.y - (P.y + 0.9), d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < r2 || d2 < 1.7) {
          sh.taken = true; run.shards++; run.streak = run.streakT > 0 ? run.streak + 1 : 0; run.streakT = 1.6; run.left += run.R.glassTime * (run.flowOn ? 1.5 : 1); if (run.left > run.day) run.day = run.left; if (run.flowOn) run.flowShards++; addFlow(0.045 + Math.min(0.05, run.streak * 0.006));
          Sfx.glass(run.streak); parts.emit(7, sh.x, sh.y, sh.z, { color: 0x8ff5e6, speed: 2.6, life: 0.5, size: 0.55 });
        } else if (d2 < r2 * 5) { var pull = STEP * 11 / Math.sqrt(d2); sh.x -= dx * pull; sh.y -= dy * pull; sh.z -= dz * pull; }
      }
    }
    if (n === 8) acc = 0;
    run.streakT -= dt; if (run.fade > 0) run.fade -= dt; if (run.inDraft > 0) run.inDraft -= dt; if (run.invuln > 0) run.invuln -= dt;
    // flow fades when you stop doing things
    run.flowT -= dt; if (run.flowT <= 0 && run.flow > 0) { run.flow = Math.max(0, run.flow - dt * (run.flowOn ? 0.16 : 0.3) / (run.R.flowHold || 1)); if (run.flowOn && run.flow < 0.4) run.flowOn = false; }
    run.cfg.t.runSpeed = run.baseRun * (run.flowOn ? 1.07 : 1); run.cfg.t.maxSpeed = run.baseMax * (run.flowOn ? 1.07 : 1);
    things(dt);
    // gusts: a second of warning, then three seconds of wind that leans on anyone in the air
    if (T.gust && run.started) {
      run.gustT -= dt;
      if (run.gustOn > 0) { run.gustOn -= dt; for (var gk = 0; gk < 2; gk++) parts.emit(1, focus.x + (Math.random() - 0.5) * 30, focus.y - 1 + Math.random() * 8, focus.z + (Math.random() - 0.5) * 30, { color: 0xdfe8ff, speed: 0.3, life: 0.7, size: 0.28, g: 0, up: 0, vx: T.gustX * run.gustSign * 26, vz: T.gustZ * run.gustSign * 26 }); }
      else if (run.gustT <= 0) { run.gustOn = 3; run.gustT = 9 + Math.random() * 6; run.gustWarned = false; }
      else if (run.gustT < 1.2 && !run.gustWarned) { run.gustWarned = true; run.gustSign = Math.random() < 0.5 ? -1 : 1; Sfx.glide(); floater('Gust', 'flow'); hintOnce('gust', 'A gust', 'The wind is rising. It leans on you while you are in the air: lean back.'); }
    }
    if (run.started && !run.over) run.left -= dt;
    // footsteps and the glide swell
    var sp = Math.sqrt(P.vx * P.vx + P.vz * P.vz);
    if (P.state === 'ground' && sp > 2) { run.stepT -= dt * sp / 7; if (run.stepT <= 0) { run.stepT = 0.3; Sfx.step(); } }
    if (P.state === 'glide' && (frameN & 3) === 0) parts.emit(1, P.x, P.y + 2, P.z, { color: 0xffe9a8, speed: 0.4, life: 0.5, size: 0.35, g: 0.5 });
    if ((run.flowOn || run.trail) && sp > 3 && (frameN & 1) === 0) parts.emit(1, P.x, P.y + 0.5, P.z, { color: run.flowOn ? 0xffd774 : run.trail, speed: 0.3, life: 0.5, size: 0.4, g: 0 });
    if ((P.state === 'dive' || sp > 9.5) && (frameN & 1) === 0) parts.emit(1, P.x, P.y + 0.7, P.z, { color: 0xfff2d8, speed: 0.3, life: 0.35, size: 0.4, g: 0 });
    // where we are
    if (P.grounded && P.gs && P.gs.c === 'isle') { run.lastIsle = T.isles[P.gs.isle]; if (P.gs.isle !== T.hub) run.leftHub = true; }
    var i, o, dx2, dz2, dy2;
    for (i = 0; i < T.beacons.length; i++) {
      o = T.beacons[i]; if (o.lit) continue; dx2 = o.x - P.x; dz2 = o.z - P.z; dy2 = o.y - P.y;
      if (dx2 * dx2 + dz2 * dz2 < o.r * o.r && dy2 > -2.4 && dy2 < 0.6) {
        o.lit = true; run.beacons++; gain(run.R.beaconTime); addFlow(0.3); G.lightBeacon(W, i); Sfx.beacon(); buzz([15, 30, 15]); run.offerT = 0.9;
        parts.emit(50, o.x, o.y + 1.4, o.z, { color: 0xffb040, speed: 5, life: 1.0, size: 0.7, g: -1.5, up: 0.6 }); $('#h-beacons').children[i] && ($('#h-beacons').children[run.beacons - 1].className = 'lit');
        toast(run.beacons >= T.beacons.length ? 'Every beacon burns' : 'Beacon lit', '+' + Math.round(run.R.beaconTime) + ' s of daylight' + (run.beacons >= T.beacons.length ? '. Go home rich.' : ''), 2.4);
      }
    }
    for (i = 0; i < T.vaults.length; i++) {
      o = T.vaults[i]; if (o.open) continue; dx2 = o.x - P.x; dz2 = o.z - P.z; dy2 = o.y - P.y;
      if (!run.vaultSeen && dx2 * dx2 + dz2 * dz2 < 120 && o.kind !== 'cache') { run.vaultSeen = true; var VH = { chimney: ['A vault up a chimney', 'Jump at one wall, then jump again, and again, to kick your way up.'], pillar: ['A vault on a pillar', 'Too tall for a plain jump. A high jump, an air jump or a climb would reach it.'], islet: ['A vault across the gap', 'Too far for a plain jump. A glide, a dive, a long jump or an air jump would carry it.'], sealed: ['A sealed vault', 'The lid gives only to a stomp: Crouch in the air, right above it.'], spire: ['A vault on a spire', 'Nothing to kick off. Climb it, or find a way to come down on it from above.'] }; if (VH[o.kind]) hintOnce('v-' + o.kind, VH[o.kind][0], VH[o.kind][1]); }
      if (o.kind === 'sealed') continue;                      // opened by a stomp on its lid, in events()
      if (dx2 * dx2 + dz2 * dz2 < 3.2 && dy2 > -1.5 && dy2 < 1.2) {
        o.open = true; run.vaults.push(o.kind); G.openVault(W, i); Sfx.vault(); buzz([10, 20, 30]); $('#h-vaults').children[run.vaults.length - 1].className = 'open';
        parts.emit(40, o.x, o.y + 0.8, o.z, { color: 0xffd774, speed: 4, life: 1.0, size: 0.6, g: 4, up: 0.9 });
        toast(o.kind === 'cache' ? 'Cache opened' : 'Vault opened', 'Its stardust comes home with you.', 2.2); addFlow(0.2);
      }
    }
    // the gate takes you home once you have been somewhere
    var gt = T.gate; dx2 = gt.x - P.x; dz2 = gt.z - P.z;
    var inGate = run.leftHub && P.grounded && dx2 * dx2 + dz2 * dz2 < gt.r * gt.r && Math.abs(P.y - gt.y) < 1;
    run.gateT = inGate ? run.gateT + dt : Math.max(0, run.gateT - dt * 2);
    $('#h-gate').classList.toggle('on', run.gateT > 0.05); if (run.gateT > 0) $('#h-ring').setAttribute('stroke-dasharray', Math.min(100, run.gateT / 0.9 * 100).toFixed(0) + ' 100');
    W.gate.mesh.material.uniforms.uOn.value = run.leftHub ? 0.8 : 0.35;
    if (run.gateT >= 0.9) { endRun(true); return; }
    if (run.offerT > 0) { run.offerT -= dt; if (run.offerT <= 0 && !run.over) offerBoons(); }
    for (i = 0; i < run.errands.length; i++) { var er = run.errands[i]; if (!er.done && errandMet(er, false)) { er.done = true; Sfx.claim(); floater('Errand done', 'flow'); } }
    // falling, and the dark
    if (P.y < T.killY && !run.over) respawn();
    if (run.left <= 15 && run.left > 0) { run.tickT -= dt; if (run.tickT <= 0) { run.tickT = 1; Sfx.tick(); } }
    if (run.left <= 0 && !run.over) { run.left = 0; toast('Night fell', 'Half of what you carried is lost in the dark.', 2.6); endRun(false); return; }
    if (!run.toldE && run.started && run.hint === 0 && save.stats.runs >= 2 && time - run.t0 > 4.2 && toastT <= 0 && run.errands.length) { run.toldE = true; toast('Errands', run.errands.map(function (e) { return e.name; }).join(' \u00b7 '), 4.2); }
    // say what this climber can do that the plain kit cannot
    if (!run.told && (run.toldE || save.stats.runs < 2) && run.started && run.hint === 0 && time - run.t0 > 9 && toastT <= 0) { run.told = true; var mv = run.R.moves.map(function (k) { return D.MOVE_TEXT[k][0]; }); if (mv.length) toast(D.byId[save.active].name, mv.join(' \u00b7 '), 3.2); }
    // the first two expeditions are talked through, one thing at a time, each when it is needed
    if (run.hint) { run.hintT += dt; var sp0 = T.spawn, moved = Math.abs(P.x - sp0.x) + Math.abs(P.z - sp0.z);
      if (run.hint === 1 && run.hintT > 3.4) { if (moved < 4) { if (toastT <= 0) toast('Left thumb runs', 'Right thumb jumps: hold it for height. Drag the sky to look around.', 3.6); } else run.hint = 2; }
      else if (run.hint === 2 && toastT <= 0) { toast('Follow a teal marker', 'Each leads to a beacon. Jump the gaps, and push into a ledge to pull yourself up.', 4.4); run.hint = 3; }
      else if (run.hint === 3 && run.beacons > 0 && !run.picking && run.offerT <= 0 && toastT <= 0) { toast('Now the gate', 'Stand in it to go home with what you carry. Or light more first: every beacon makes the haul worth more.', 5); run.hint = 0; } }
    dayT = 0.03 + 0.93 * Math.pow(1 - Math.max(0, run.left) / run.day, 0.85); Sfx.setDay(1 - run.left / run.day);
  }

  /* ---------------- ferries, wisps, rings, crumbling stones, the memory ---------------- */
  function things(dt) {
    var P = run.p, i, v0 = 2 * run.cfg.t.jumpHeight / run.cfg.t.apexTime, sp;
    for (i = 0; i < T.movers.length; i++) {
      var mv = T.movers[i], s = mv.s; if (mv.bx == null) { mv.bx = (s.x0 + s.x1) / 2; mv.bz = (s.z0 + s.z1) / 2; mv.by = s.y1; }
      var f = 0.5 - 0.5 * Math.cos(time * 6.283 / mv.period + mv.phase), nx = mv.bx + mv.dx * f, nz = mv.bz + mv.dz * f, ny = mv.by + mv.dy * f, mx = nx - (s.x0 + s.x1) / 2, mz = nz - (s.z0 + s.z1) / 2, my = ny - s.y1;
      s.x0 += mx; s.x1 += mx; s.z0 += mz; s.z1 += mz; s.y0 += my; s.y1 += my;
      if (P.grounded && P.gs === s) { P.x += mx; P.z += mz; P.y += my; hintOnce('ferry', 'A ferry', 'It crosses on its own. Ride it or race it.'); }
      else if (P.ws === s && (P.state === 'hang' || P.state === 'wall' || P.state === 'climb' || P.state === 'mantle')) { P.x += mx; P.z += mz; P.y += my; if (P.mant) { P.mant.x0 += mx; P.mant.x1 += mx; P.mant.z0 += mz; P.mant.z1 += mz; P.mant.y0 += my; P.mant.y1 += my; } }
    }
    for (i = 0; i < T.wisps.length; i++) {
      var w = T.wisps[i]; if (!w.alive) continue;
      if (w.orbit) { var a = time * w.speed / w.orbit + w.phase; w.px = w.x + Math.cos(a) * w.orbit; w.pz = w.z + Math.sin(a) * w.orbit; w.face = -a; }
      else if (w.range > 0) { var ph = time * w.speed / w.range + w.phase, sw = Math.sin(ph); w.px = w.x + w.ax * w.range * sw; w.pz = w.z + w.az * w.range * sw; w.face = Math.atan2(w.ax, w.az) + (Math.cos(ph) < 0 ? Math.PI : 0); }
      else { w.px = w.x; w.pz = w.z; }
      w.py = w.y; var dx = w.px - P.x, dz = w.pz - P.z, d2 = dx * dx + dz * dz, dy = P.y - w.y;
      if (d2 < 220 && !run.wispSeen) { run.wispSeen = true; hintOnce('wisp', 'Wisps', 'Land on one to burst it for star-glass. Walk into one and it takes your daylight.'); }
      if (d2 > 1.25 || dy > 1.3 || dy < -1.9 || run.over) continue;
      if ((P.vy < -0.5 && dy > -0.25) || P.state === 'stomp' || P.state === 'dive') {
        w.alive = false; run.wisps++; var glass = Math.round(3 * (1 + (run.R.wispPay || 0))); run.shards += glass; gain(2); addFlow(0.25);
        P.vy = v0 * (P.state === 'stomp' ? 1.3 : 1.05); P.state = 'air'; P.grounded = false; P.gs = null; P.cut = false; P.lowG = 1; P.diveUsed = false; P.armed = false; P.stam = S.pipCount(run.cfg); rig.sqV = 6;
        parts.emit(26, w.px, w.y, w.pz, { color: 0xb07cff, speed: 4, life: 0.8, size: 0.6 }); parts.emit(8, w.px, w.y, w.pz, { color: 0x8ff5e6, speed: 2.5, life: 0.7, size: 0.5 }); Sfx.spring(); Sfx.glass(run.streak + 4); buzz(18);
      } else if (run.invuln <= 0) {
        var d = Math.sqrt(d2) || 1; run.invuln = 1.4; cam.shake = 0.3; run.flow = 0; run.flowOn = false; Sfx.deny(); buzz([25, 30, 25]);
        P.vx = -dx / d * 8; P.vz = -dz / d * 8; P.vy = 7; P.y += 0.06; P.state = 'air'; P.grounded = false; P.gs = null; P.cut = false; P.lock = 0.25;
        if (run.guard > 0) { run.guard--; floater('Warded', 'flow'); } else { run.left -= 4; floater('\u22124 s', 'down'); }
        parts.emit(14, P.x, P.y + 0.9, P.z, { color: 0xb07cff, speed: 3, life: 0.5, size: 0.5 });
      }
    }
    for (i = 0; i < T.rings.length; i++) {
      var rg = T.rings[i]; if (rg.hit) continue; var rx = rg.x - P.x, ry = rg.y - (P.y + 0.9), rz = rg.z - P.z; if (rx > 30 || rx < -30 || rz > 30 || rz < -30) continue;
      if (!run.ringSeen && rx * rx + rz * rz < 150) { run.ringSeen = true; hintOnce('ring', 'Rings', 'Pass through one for a push and a little daylight.'); }
      if (rx * rx + ry * ry + rz * rz > 2.9) continue;
      rg.hit = true; run.rings++; gain(run.R.ringTime == null ? 1.5 : run.R.ringTime); addFlow(0.18); Sfx.airJump(); buzz(10);
      sp = Math.sqrt(P.vx * P.vx + P.vz * P.vz); P.cut = false; P.diveUsed = false; P.stam = Math.min(S.pipCount(run.cfg), P.stam + 1);
      if (rg.up) { P.vy = Math.max(P.vy, 23); P.state = P.state === 'glide' ? 'air' : P.state; }
      else { var ns = Math.min(run.cfg.t.maxSpeed, Math.max(sp * 1.15, run.cfg.t.runSpeed * 1.5)), ux = sp > 1 ? P.vx / sp : Math.sin(P.yaw), uz = sp > 1 ? P.vz / sp : Math.cos(P.yaw); P.vx = ux * ns; P.vz = uz * ns; if (!P.grounded) P.vy = Math.max(P.vy, 3.5); }
      parts.emit(22, rg.x, rg.y, rg.z, { color: 0xffd774, speed: 4, life: 0.6, size: 0.55 });
    }
    for (i = 0; i < T.crumbles.length; i++) {
      var c = T.crumbles[i];
      if (c.gone) { c.back -= dt; if (c.back <= 0 && !(P.x > c.s.x0 - 0.5 && P.x < c.s.x1 + 0.5 && P.z > c.s.z0 - 0.5 && P.z < c.s.z1 + 0.5 && P.y < c.s.y1 + 0.2 && P.y > c.s.y0 - 2)) { c.gone = false; c.t = 0; T.solids.push(c.s); } continue; }
      if (c.t > 0 || (P.grounded && P.gs === c.s)) { if (c.t === 0) { Sfx.mantle(); hintOnce('crumble', 'Crumbling stones', 'They drop a moment after you land. Keep moving.'); } c.t += dt; }
      if (c.t > 0.8) { c.gone = true; c.back = 5; var ix = T.solids.indexOf(c.s); if (ix >= 0) T.solids.splice(ix, 1); if (P.ws === c.s && (P.state === 'hang' || P.state === 'wall' || P.state === 'climb' || P.state === 'mantle')) { P.state = 'air'; P.mant = null; P.ws = null; } parts.emit(14, (c.s.x0 + c.s.x1) / 2, c.s.y1, (c.s.z0 + c.s.z1) / 2, { color: 0xfff2d8, speed: 2.4, life: 0.6, size: 0.5, g: 6 }); Sfx.land(9); }
    }
    for (i = 0; i < T.drafts.length; i++) { var dr = T.drafts[i]; if ((frameN & 3) === 0 && Math.abs(dr.x - P.x) < 45 && Math.abs(dr.z - P.z) < 45) { var da = Math.random() * 6.283, rr = Math.random() * dr.r; parts.emit(1, dr.x + Math.cos(da) * rr, dr.y0 + Math.random() * 6, dr.z + Math.sin(da) * rr, { color: 0xcffff4, speed: 0.2, life: 1.4, size: 0.35, g: -5, spread: 0.1 }); } }
    var m = T.memory; if (m && !m.taken) { var ex = m.x - P.x, ey = m.y - (P.y + 0.9), ez = m.z - P.z; if (ex * ex + ey * ey + ez * ez < 3.4) { m.taken = true; run.memory = true; Sfx.levelUp(); buzz([10, 30, 10]); parts.emit(40, m.x, m.y, m.z, { color: 0xffe9a0, speed: 4, life: 1.1, size: 0.6, g: 1 }); toast('A memory', 'Someone left this here. Read it at home, under Deeds, in the Journal.', 3.6); } }
  }

  /* ---------------- boons: each beacon you light offers one of three, for this expedition only ---------------- */
  function mv(k) { return { id: k, name: D.MOVE_TEXT[k][0], text: D.MOVE_TEXT[k][1], move: true, can: function (r) { return !r.cfg.m[k === 'slide' ? 'slide' : k]; }, apply: function (r) { if (k === 'slide') { r.cfg.m.slide = true; r.cfg.m.longJump = true; } else r.cfg.m[k] = true; if ((k === 'airJump' || k === 'climb') && r.cfg.t.pips < (k === 'climb' ? 2 : 1)) r.cfg.t.pips = k === 'climb' ? 2 : 1; if (r.R.moves.indexOf(k) < 0) r.R.moves.push(k); } }; }
  var BOONS = [mv('airJump'), mv('glide'), mv('dive'), mv('slide'), mv('stomp'), mv('chain'), mv('highJump'), mv('climb'),
    { id: 'pip', name: 'Second breath', text: 'One more air jump before you have to land.', can: function (r) { return (r.cfg.m.airJump || r.cfg.m.climb) && r.cfg.t.pips < 4; }, apply: function (r) { r.cfg.t.pips += 1; } },
    { id: 'swift', name: 'Tailwind', text: 'Run 8% faster.', can: function (r) { return r.baseRun < 9.6; }, apply: function (r) { r.baseRun *= 1.08; r.baseMax *= 1.08; } },
    { id: 'legs', name: 'Spring heels', text: 'Every jump goes 10% higher.', can: function (r) { return r.cfg.t.jumpHeight < 3.5; }, apply: function (r) { r.cfg.t.jumpHeight *= 1.1; r.cfg.t.apexTime *= 1.05; } },
    { id: 'lode', name: 'Lodestone', text: 'Star-glass flies to you from much further away.', can: function (r) { return r.R.magnet < 3; }, apply: function (r) { r.R.magnet += 0.9; } },
    { id: 'dusk', name: 'Long dusk', text: 'Thirty more seconds of daylight, now.', can: function () { return true; }, apply: function (r) { r.day += 30; r.left += 30; } },
    { id: 'wind', name: 'Second wind', text: 'Your next fall costs nothing.', can: function (r) { return r.saves < 2; }, apply: function (r) { r.saves += 1; } },
    { id: 'glassy', name: 'Hourglass', text: 'Each star-glass is worth another quarter-second.', can: function () { return true; }, apply: function (r) { r.R.glassTime += 0.25; } },
    { id: 'gilt', name: 'Gilded hands', text: 'Bring home 10% more stardust.', can: function (r) { return r.R.dust < (D.DUST_CAP || 0.4); }, apply: function (r) { r.R.dust += 0.1; } },
    { id: 'river', name: 'Riverstep', text: 'Flow builds half again as fast and lasts longer.', can: function (r) { return (r.R.flowGain || 1) < 2; }, apply: function (r) { r.R.flowGain = (r.R.flowGain || 1) + 0.5; r.R.flowHold = (r.R.flowHold || 1) + 0.4; } },
    { id: 'ward', name: 'Lantern ward', text: 'The next two wisps that touch you take nothing.', can: function () { return T.wisps.length > 0; }, apply: function (r) { r.guard += 2; } }];
  function knownMoves() {
    var k = {}; function take(f) { if (f && f.move) k[f.move] = 1; }
    Object.keys(save.climbers).forEach(function (id) { var c = D.byId[id]; if (!c) return; c.kit.forEach(take); c.stars.slice(0, save.climbers[id].stars).forEach(take); });
    Object.keys(save.relics).forEach(function (id) { var r = D.byId[id]; if (r) r.fx.forEach(take); });
    return k;
  }
  function offerBoons() {
    // A beacon can teach one move per expedition, and only a move someone in your company already knows: a wider
    // roster means a wider draft, and a boon never replaces having the climber.
    var known = knownMoves(), pool = BOONS.filter(function (b) { return b.can(run) && run.boons.indexOf(b.name) < 0; }), picks = [];
    var moves = run.moveBoon ? [] : pool.filter(function (b) { return b.move && known[b.id]; }), rest = pool.filter(function (b) { return !b.move; });
    if (moves.length) picks.push(moves[Math.floor(Math.random() * moves.length)]);
    while (picks.length < 3 && picks.length < rest.length + (moves.length ? 1 : 0)) { var b = rest[Math.floor(Math.random() * rest.length)]; if (picks.indexOf(b) < 0) picks.push(b); }
    if (!picks.length) return;
    picks.sort(function () { return Math.random() - 0.5; });
    var box = $('#bn-cards'); box.innerHTML = '';
    picks.forEach(function (b) {
      var e = document.createElement('button'); e.type = 'button'; e.className = 'bn-card' + (b.move ? ' move' : '');
      var h = document.createElement('b'), tg = document.createElement('em'), tx = document.createElement('span'); h.textContent = b.name; tg.textContent = b.move ? 'Move' : 'Boon'; tx.textContent = b.text; e.appendChild(h); e.appendChild(tg); e.appendChild(tx);
      e.addEventListener('click', function () { if (!run || !run.picking || performance.now() < run.pickAt) return; Sfx.unlock(); b.apply(run); run.boons.push(b.name); if (b.move) run.moveBoon = true; run.picking = false; app.classList.remove('boon'); run.p.stam = S.pipCount(run.cfg); syncButtons(); hudPips(true); Sfx.levelUp(); buzz(20); clearInput(); lastTs = 0; toast(b.name, 'Yours until you are home.', 2); });
      box.appendChild(e);
    });
    run.picking = true; run.pickAt = performance.now() + 700; app.classList.add('boon'); clearInput();   // the cards arrive where the thumbs already are: they do not listen for the first moment
  }
  Game.offerBoons = offerBoons;

  // after the run is decided, let the climber come to rest before they celebrate or sit down
  var NOINPUT = { mx: 0, mz: 0, jump: false, dive: false, crouch: false, grab: false };
  function settleOver(dt) {
    var P = run.p; run.endT += dt; if (run.posed) return;
    for (var n = 0; n < 4 && !P.grounded; n++) { S.step(P, T, run.cfg, NOINPUT, STEP); P.ev.length = 0; }
    if (P.y < T.killY) { var a = run.lastIsle || T.isles[T.hub]; P.x = a.cx; P.y = a.h; P.z = a.cz + a.hd - 1.5; P.vx = P.vy = P.vz = 0; P.grounded = true; P.state = 'ground'; }
    if (P.grounded || run.endT > 2.5) { run.posed = true; P.vx = P.vz = 0; rig.reset(); if (run.extracted) { var fr = front(); P.yaw = Math.atan2(fr[0], fr[1]); } rig.root.rotation.y = P.yaw; rig.name = ''; rig.play(run.extracted ? 'cheer' : 'rest', 0.25); }
  }

  /* ---------------- camera ---------------- */
  function segHit(ax, ay, az, bx, by, bz) {                   // how far along a to b before a solid is in the way
    var best = 1, L = T.solids, dx = bx - ax, dy = by - ay, dz = bz - az, m = 0.35;
    for (var i = 0; i < L.length; i++) {
      var s = L[i]; if (s.c === 'prop') continue; var t0 = 0, t1 = best, a, b, inv;
      if (Math.abs(dx) < 1e-6) { if (ax < s.x0 - m || ax > s.x1 + m) continue; } else { inv = 1 / dx; a = (s.x0 - m - ax) * inv; b = (s.x1 + m - ax) * inv; if (a > b) { var t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (Math.abs(dy) < 1e-6) { if (ay < s.y0 - m || ay > s.y1 + m) continue; } else { inv = 1 / dy; a = (s.y0 - m - ay) * inv; b = (s.y1 + m - ay) * inv; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-6) { if (az < s.z0 - m || az > s.z1 + m) continue; } else { inv = 1 / dz; a = (s.z0 - m - az) * inv; b = (s.z1 + m - az) * inv; if (a > b) { t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
      if (t0 < best) best = t0;
    }
    return best;
  }
  function runCamera(dt) {
    var P = run.p, sp = Math.sqrt(P.vx * P.vx + P.vz * P.vz);
    cam.manual -= dt;
    if (cam.manual <= 0 && sp > 2.5 && !run.over) {             // drift behind the way you are running; never swing round when you run at the camera
      var want = Math.atan2(-P.vx, -P.vz), d = want - cam.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      cam.yaw += Math.sin(d) * Math.min(1, sp / 7) * 1.5 * dt;
    }
    if (run.over && run.posed) { var wy = P.yaw + 0.5 + Math.sin(time * 0.4) * 0.3, dd0 = wy - cam.yaw; while (dd0 > Math.PI) dd0 -= 2 * Math.PI; while (dd0 < -Math.PI) dd0 += 2 * Math.PI; cam.yaw += dd0 * Math.min(1, 2.5 * dt); cam.pitch += (0.16 - cam.pitch) * Math.min(1, 2.5 * dt); }
    var ty = (P.grounded || P.state === 'hang' || P.state === 'wall' || P.state === 'climb' || P.state === 'glide') ? P.y : Math.max(focus.y - 1.3 - 2.2, Math.min(P.y, focus.y - 1.3 + 2.6));
    if (P.y < focus.y - 1.3 - 2.2 || run.respawnT > 0) ty = P.y;
    focus.x += (P.x - focus.x) * Math.min(1, 12 * dt); focus.z += (P.z - focus.z) * Math.min(1, 12 * dt); focus.y += (ty + 1.3 - focus.y) * Math.min(1, 6 * dt);
    var dist = run.over ? 7 : 11, cp = Math.cos(cam.pitch), ox = Math.sin(cam.yaw) * cp, oy = Math.sin(cam.pitch), oz = Math.cos(cam.yaw) * cp;
    var hit = segHit(focus.x, focus.y + 0.4, focus.z, focus.x + ox * dist, focus.y + 0.4 + oy * dist, focus.z + oz * dist), dd = Math.max(2.4, dist * hit - 0.2);
    cam.dist += (dd - cam.dist) * Math.min(1, (dd < cam.dist ? 18 : 3) * dt);
    var sh = cam.shake > 0 ? (cam.shake -= dt, Math.sin(time * 70) * cam.shake * 0.4) : 0;
    camera.position.set(focus.x + ox * cam.dist, focus.y + 0.4 + oy * cam.dist + sh, focus.z + oz * cam.dist);
    camera.lookAt(focus.x, focus.y + 1.7, focus.z);
  }

  /* ---------------- the home stage and the starfall ---------------- */
  var cine = null, st = { dist: 9.5, h: 3, lookY: 1.25, shift: 0 }, curShift = -1, star = null, shown = null;
  function stageCamera(dt) {
    var sg = Game.stage, k = Math.min(1, 3.5 * dt), sp = T.start(), f = front();
    st.dist += (sg.dist - st.dist) * k; st.h += (sg.h - st.h) * k; st.lookY += (sg.lookY - st.lookY) * k; st.shift += (sg.shift - st.shift) * k;
    if (cine) {
      var gx = spot().x, gy = T.gate.y, gz = spot().z, cxp = gx + f[0] * cine.dist, czp = gz + f[1] * cine.dist;
      cine.look.lerp(cine.want, Math.min(1, cine.rate * dt)); cine.dist += (cine.wantDist - cine.dist) * Math.min(1, 3 * dt); cine.h += (cine.wantH - cine.h) * Math.min(1, 3 * dt);
      var shk = cam.shake > 0 ? (cam.shake -= dt, Math.sin(time * 80) * cam.shake * 0.5) : 0;
      camera.position.set(cxp + Math.sin(time * 0.3) * 0.25, gy + cine.h + shk, czp); camera.lookAt(cine.look);
    } else {
      cam.yaw += sg.spin * dt * (Math.sin(time * 0.11) > 0 ? 1 : -1) * 0.35;
      var base = Math.atan2(f[0], f[1]), d = cam.yaw - base; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; d = Math.max(-0.75, Math.min(0.75, d)); cam.yaw = base + d;
      camera.position.set(sp.x + Math.sin(cam.yaw) * st.dist, sp.y + st.h, sp.z + Math.cos(cam.yaw) * st.dist); camera.lookAt(sp.x, sp.y + st.lookY, sp.z);
    }
    if (Math.abs(st.shift - curShift) > 0.002) { curShift = st.shift; var w = app.clientWidth, h = app.clientHeight; if (Math.abs(curShift) < 0.003) camera.clearViewOffset(); else camera.setViewOffset(w, h, 0, h * curShift, w, h); }
    focus.set(sp.x, sp.y + 1, sp.z);
  }
  var RC = { 3: 0x7fa9ee, 4: 0xc39bff, 5: 0xffd774 };
  function spot() { var g = T.gate, f = front(); return { x: g.x + f[0] * 3.4, y: g.y - 0.32, z: g.z + f[1] * 3.4 }; }   // where a fallen star lands: on the grass before the gate
  Game.cineStart = function () {
    var g = spot(); cine = { look: new THREE.Vector3(g.x, g.y + 14, g.z), want: new THREE.Vector3(g.x, g.y + 16, g.z), rate: 3, dist: 9, wantDist: 9, h: 1.3, wantH: 1.3 };
    rig.root.visible = false; T.shards.forEach(function (s) { s.taken = true; }); Game.stage.t = 0.94; Game.stage.shift = 0; setMode('reveal'); Sfx.music('summon');
    if (!star) { star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: G.softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); star.visible = false; scene.add(star); }
  };
  Game.cineStar = function (rarity, quick, onLand) {
    var g = spot(), f = front(), dur = quick ? 0.55 : 1.5;
    cine.fall = { t: 0, dur: dur, rarity: rarity, onLand: onLand, from: new THREE.Vector3(g.x - f[1] * 26 - f[0] * 30, g.y + 62, g.z + f[0] * 26 - f[1] * 30), to: new THREE.Vector3(g.x, g.y + 1.1, g.z) };
    cine.rate = quick ? 9 : 4; cine.wantDist = 9; cine.wantH = 1.3; clearShown(); star.visible = true; Sfx.starFall(rarity);
  };
  function clearShown() { if (!shown) return; if (shown.rig) { shown.rig.root.visible = false; if (shown.rig !== rig) scene.remove(shown.rig.root); shown.rig.reset(); } if (shown.obj) scene.remove(shown.obj); if (shown.beam) scene.remove(shown.beam); shown = null; heroLight.intensity = 0; }
  Game.cineShow = function (res) {
    var g = spot(), f = front(), it = D.byId[res.id], yaw = Math.atan2(f[0], f[1]); clearShown(); shown = { t: 0, rarity: res.rarity };
    if (it.type === 'climber') { var r = G.rig(it.model); r.reset(); scene.add(r.root); r.root.visible = true; r.root.position.set(g.x, g.y, g.z); r.root.rotation.y = yaw; r.name = ''; r.play('cheer', 0.05); shown.rig = r; cine.want.set(g.x, g.y + 0.55, g.z); cine.wantDist = 6.2; cine.wantH = 1.5; }
    else { var src = G.props[it.prop], o = src.clone(), box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), s = 0.95 / Math.max(sz.x, sz.y, sz.z), hold = new THREE.Group(); o.position.sub(c); hold.add(o); hold.scale.setScalar(s); hold.position.set(g.x, g.y + 1.5, g.z); hold.rotation.y = yaw; scene.add(hold); shown.obj = hold; shown.yaw = yaw; cine.want.set(g.x, g.y + 0.75, g.z); cine.wantDist = 5.4; cine.wantH = 1.6; }
    cine.rate = 5; heroLight.position.set(g.x + f[0] * 3, g.y + 3.2, g.z + f[1] * 3); heroLight.intensity = 1.5; heroLight.color.setHex(res.rarity === 5 ? 0xffe2a0 : res.rarity === 4 ? 0xe2ccff : 0xd8e6ff);
    Sfx.reveal(res.rarity);
  };
  Game.cineSkip = function () { if (cine) cine.fall = null; if (star) star.visible = false; };
  Game.cineEnd = function () { clearShown(); cine = null; if (star) star.visible = false; T.shards.forEach(function (s) { s.taken = false; }); goHome(); };
  function cineUpdate(dt) {
    if (!cine) return; var fl = cine.fall;
    if (fl) {
      fl.t += dt; var k = Math.min(1, fl.t / fl.dur), e = k * k, col = k > 0.5 ? RC[fl.rarity] : 0xffffff;
      star.position.lerpVectors(fl.from, fl.to, e); star.position.y += Math.sin(k * Math.PI) * 6; star.quaternion.copy(camera.quaternion); var sc = 5 + (fl.rarity - 3) * 2.5; star.scale.set(sc, sc, sc); star.material.color.setHex(col);
      parts.emit(fl.rarity === 5 ? 5 : 3, star.position.x, star.position.y, star.position.z, { color: col, speed: 1.4, life: 0.9, size: 0.6 + (fl.rarity - 3) * 0.25, g: 0.6, spread: 0.6 });
      cine.want.copy(star.position);
      if (k >= 1) {
        cine.fall = null; star.visible = false; cam.shake = 0.3 + (fl.rarity - 3) * 0.15; parts.emit(40 + (fl.rarity - 3) * 45, fl.to.x, fl.to.y, fl.to.z, { color: RC[fl.rarity], speed: 6 + (fl.rarity - 3) * 2, life: 1.3, size: 0.55, g: 2.5, up: 0.5 });
        var fe = $('#flash'); fe.style.transition = 'none'; fe.style.background = fl.rarity === 5 ? '#fff3c8' : fl.rarity === 4 ? '#ead9ff' : '#e6f0ff'; fe.style.opacity = fl.rarity === 5 ? 1 : 0.75; void fe.offsetWidth; fe.style.transition = 'opacity ' + (fl.rarity === 5 ? 0.9 : 0.5) + 's'; fe.style.opacity = 0;
        Sfx.starLand(fl.rarity); buzz(fl.rarity === 5 ? [30, 40, 60, 40, 120] : 25); if (fl.onLand) fl.onLand();
      }
    }
    if (shown) {
      shown.t += dt;
      if (shown.rig) { shown.rig.idle(dt); if (shown.t > 1.6 && shown.rig.name === 'cheer') shown.rig.play('idle', 0.3); }
      if (shown.obj) { shown.obj.rotation.y = shown.yaw + shown.t * 1.3; shown.obj.position.y = spot().y + 1.5 + Math.sin(shown.t * 2) * 0.08; }
      if ((frameN & 3) === 0) parts.emit(1, spot().x, spot().y + 0.3, spot().z, { color: RC[shown.rarity], speed: 1.0, life: 1.2, size: 0.28, g: -1.2, spread: 2.4, up: 0.8 });
    }
  }

  /* ---------------- frame ---------------- */
  var lastTs = 0, qT = 0, qN = 0, qBad = 0, curT = 0.5;
  function resize() { var w = app.clientWidth, h = app.clientHeight; if (!w || !h || !camera) return; G.resize(w, h); camera.aspect = w / h; camera.fov = w / h < 0.75 ? 62 : w / h < 1.2 ? 54 : 46; camera.updateProjectionMatrix(); curShift = -1; }
  function frame(ts) {
    requestAnimationFrame(frame);
    var raw = lastTs ? (ts - lastTs) / 1000 : 0.016, dt = Math.min(0.05, raw); lastTs = ts; frameN++;
    if (document.hidden) return;
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').classList.remove('on'); }
    var m = Game.mode, playing = (m === 'play' || m === 'result') && run;
    if (playing) {
      if (!paused && !run.picking) { time += dt; if (!run.over) update(dt); else settleOver(dt); if (run.posed) { rig.idle(dt); rig.root.position.set(run.p.x, run.p.y, run.p.z); } else rig.fromSim(run.p, dt); runCamera(dt); hud(); }
      if (run && run.over && !run.extracted) dayT += (1 - dayT) * Math.min(1, dt * 1.2);
      curT = dayT;
    } else {
      time += dt; if (rig && rig.root.visible) rig.idle(dt); cineUpdate(dt); stageCamera(dt);
      curT += (Game.stage.t - curT) * Math.min(1, dt * 2.2);
    }
    if (run && playing) { var P = run.p, g0 = S.groundAt(T, P.x, P.z, P.y + 0.3), hgt = P.y - g0.y, ss = Math.max(0.45, 1 - hgt / 16); blob.visible = g0.y > -1e5 && hgt > 0.25; blob.position.set(P.x, g0.y + 0.04, P.z); blob.scale.set(ss, ss, ss); blob.material.opacity = 0.35 + 0.5 * ss; rig.root.visible = !(run.respawnT > 0) && !(run.invuln > 0 && (frameN & 4)); } else blob.visible = false;
    // each realm has its own weather drifting past the camera
    var wx = G.theme && G.theme.weather; if (wx && (frameN % wx.every) === 0 && !(run && (paused || run.picking))) parts.emit(1, focus.x + (Math.random() - 0.5) * 26, focus.y + wx.y0 + Math.random() * 9, focus.z + (Math.random() - 0.5) * 26, wx);
    var still = playing && (paused || run.picking) ? 0 : dt;
    env.setTime(curT); env.update(still, camera, focus, T.seaY); G.fxUpdate(W, still, camera, time); shardFx.update(time); parts.update(still, app.clientHeight * G.pr);
    G.renderer.render(scene, camera);
    // if the phone cannot keep up, give back some resolution
    qT += raw; qN++;
    if (qT >= 2.5) { var ms = qT / qN * 1000; qT = 0; qN = 0; if (ms > 21 && !paused) { if (++qBad >= 2 && G.tier < 3) { qBad = 0; G.setTier(G.tier + 1, env); try { store && store.setItem('shmoove-q', String(G.tier)); } catch (e) { /* fine */ } } } else qBad = 0; }
  }

  /* ---------------- boot ---------------- */
  function boot() {
    if (!THREE || !G.init || !G.init(canvas)) { app.className = 'nogl'; return; }
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 0.5, 0.25, 900); Game.scene = scene; Game.camera = camera;
    env = new G.Env(scene, {}); parts = G.makeParticles(scene, 520); blob = G.blobShadow(scene);
    heroLight = new THREE.PointLight(0xffe2a0, 0, 16, 1.6); scene.add(heroLight);
    var q0 = 0; try { q0 = parseInt(store && store.getItem('shmoove-q'), 10) || 0; } catch (e) { q0 = 0; } if (q0 > 0) G.setTier(Math.min(3, q0), env);
    // a phone under memory pressure can take the drawing context away; three.js rebuilds it, we stop the clock meanwhile
    canvas.addEventListener('webglcontextlost', function () { if (Game.mode === 'play' && run && !run.over) setPaused(true); }, false);
    canvas.addEventListener('webglcontextrestored', function () { resize(); lastTs = 0; }, false);
    resize(); if (window.ResizeObserver) new ResizeObserver(resize).observe(app); window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);
    Sfx.setMuted(!!save.mute);
    G.load(function (f) { $('#l-bar').firstChild.style.width = Math.round(f * 100) + '%'; }).then(function () {
      G.makeThumbs(); resize(); setWorld(HOME_SEED, 0, 'dawn'); env.setTime(0.52); requestAnimationFrame(frame);
      if (save.stats.runs === 0 && save.pulls === 0 && !save.tutorial) {   // a first visit plays before it reads a menu
        setHero(save.active); $('#l-bar').style.display = 'none'; $('#l-msg').textContent = 'A ruin in the sky, a sun going down, and a lamplighter with a job to finish.';
        var bb = $('#b-begin'); bb.hidden = false; bb.addEventListener('click', function () { Sfx.unlock(); Sfx.ui(); save.tutorial = 1; Game.persist(); startRun({ first: true }); if (Game.on.ready) Game.on.ready(); });
      } else { goHome(); if (Game.on.ready) Game.on.ready(); }
    }).catch(function (err) { $('#l-msg').textContent = 'The islands would not load. Check your connection and try again.'; var rb = $('#b-begin'); rb.textContent = 'Try again'; rb.hidden = false; rb.onclick = function () { location.reload(); }; if (window.console) console.error(err); });
  }
  $('#b-pause').addEventListener('click', function () { if (Game.mode === 'play' && run && !run.over) { Sfx.ui(); setPaused(true); } });
  $('#b-resume').addEventListener('click', function () { Sfx.unlock(); Sfx.ui(); setPaused(false); });
  ctl.addEventListener('pointerup', function () { Sfx.unlock(); });
  var quitT = 0, quitArmed = false;
  $('#b-quit').addEventListener('click', function () {
    var b = $('#b-quit'); if (!quitArmed) { quitArmed = true; Sfx.deny(); b.textContent = 'Tap again: keep half, go home'; clearTimeout(quitT); quitT = setTimeout(function () { quitArmed = false; b.textContent = 'Give up the day'; }, 3500); return; }
    clearTimeout(quitT); quitArmed = false; b.textContent = 'Give up the day'; Sfx.uiBack(); setPaused(false); if (run && !run.over) { toast('You turned back', 'Half of what you carried is lost.', 2); endRun(false); } });
  if (window.matchMedia) { var land = window.matchMedia('(orientation: landscape) and (max-height: 500px)'), onLand = function () { if (land.matches && Game.mode === 'play' && run && !run.over && !paused) setPaused(true); }; if (land.addEventListener) land.addEventListener('change', onLand); else if (land.addListener) land.addListener(onLand); }
  document.addEventListener('visibilitychange', function () { if (document.hidden && Game.mode === 'play' && run && !run.over) setPaused(true); lastTs = 0; });
  window.__shmoove = { get run() { return run; }, get T() { return T; }, cam: cam, pad: pad, endRun: endRun, Game: Game };
  boot();
})();
