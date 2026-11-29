// Drives the real game in headless Chromium: a first visit, a guided run, the tally, a call, the menus, a boon, a
// lost drawing context. Needs Playwright (`npm i playwright && npx playwright install chromium`); skips without it.
// usage: node tests/smoke.js
let chromium; try { chromium = require('playwright').chromium; } catch (e) { console.log('smoke: Playwright is not installed, skipped'); process.exit(0); }
const fs = require('fs'), http = require('http'), path = require('path'), ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml', glb: 'model/gltf-binary', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, path.normalize(p)); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); });
(async () => {
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errs = [];
  let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('F', m); } else console.log('ok', m); };
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const ev = (s) => p.evaluate(s), until = (s) => p.waitForFunction(s, null, { timeout: 120000 });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/index.html?nosw=1');
  // a first visit goes straight into a run
  await until("!document.querySelector('#b-begin').hidden"); await p.click('#b-begin'); await until("Game.mode === 'play'");
  ok(await ev("__shmoove.T.beacons.some(function (b) { return __shmoove.T.isles[b.isle].depth === 1; })"), 'the first map has a beacon one bridge from the gate');
  ok(await ev("__shmoove.run.realm === 0 && !__shmoove.run.daily && __shmoove.T.wisps.length === 0"), 'the first run is a plain one in the first realm');
  // light a beacon: daylight is added in full, a boon is offered and taken
  const left0 = await ev("(function () { var r = __shmoove.run, b = __shmoove.T.beacons[0]; r.started = true; r.p.x = b.x + 1.1; r.p.y = b.y + 0.2; r.p.z = b.z; r.p.vx = r.p.vy = r.p.vz = 0; return r.left; })()");
  await until("__shmoove.run.beacons === 1"); ok(await ev("__shmoove.run.left") > left0 + 15, 'a beacon lit at full daylight still adds its seconds');
  await until("document.querySelector('#app').classList.contains('boon')"); ok(await ev("document.querySelectorAll('.bn-card.move').length") === 0, 'a lone lamplighter is offered no moves: nobody in the company knows one');
  await ev("document.querySelector('.bn-card').click()"); ok(await ev("__shmoove.run.picking"), 'a tap in the first moment of a draft is not taken as a choice');
  await p.waitForTimeout(900); await p.click('.bn-card'); await until("!__shmoove.run.picking"); ok(await ev("__shmoove.run.boons.length") === 1, 'a boon is taken');
  await p.click('#b-pause'); ok(await ev("document.querySelectorAll('#p-errands div').length") === 3, 'pause lists three errands'); await p.click('#b-resume');
  await p.click('#b-pause'); await p.click('#b-quit'); ok(await ev("!__shmoove.run.over && document.querySelector('#app').classList.contains('paused')"), 'one tap on Give up does not end the run'); await p.click('#b-resume');
  // the drawing context is taken away and given back
  await ev("(function () { var gl = Gfx.renderer.getContext(), x = gl.getExtension('WEBGL_lose_context'); window.__lc = x; x.loseContext(); })()"); await p.waitForTimeout(400);
  ok(await ev("document.querySelector('#app').classList.contains('paused')"), 'losing the context pauses the run'); await ev("window.__lc.restoreContext()"); await p.waitForTimeout(800); await p.click('#b-resume');
  await p.waitForTimeout(600); ok(await ev("Gfx.renderer.info.render.triangles") > 1000, 'and it draws again once the context is back');
  // home through the gate, the tally, then home
  await ev("__shmoove.endRun(true)"); await until("Game.mode === 'result'"); ok(await ev("/^[SABC]$/.test(document.querySelector('#r-grade').textContent)"), 'the tally shows a grade');
  await p.click('#b-home'); await until("Game.mode === 'home'"); await until("document.querySelector('#gift').classList.contains('on')"); await p.click('#gf-claim');
  ok(await ev("getComputedStyle(document.querySelector('#b-daily')).display") === 'none', 'the daily waits until rank 3');
  // the first call is a climber, and they lead
  await p.click('.tab[data-tab=summon]'); await p.click('#sh-body .row .btn:first-child'); await until("document.querySelector('#rv-plate').classList.contains('on')"); await p.touchscreen.tap(195, 300); await until("Game.mode === 'home'");
  ok(await ev("Game.save.active !== 'pip' && Object.keys(Game.save.climbers).length === 2"), 'the first climber called leads without a trip through the menus');
  // closing a sheet and embarking at once must not carry the menu camera into the run
  await p.waitForTimeout(1200); await ev("document.querySelector('#b-close').click(); document.querySelector('#b-embark').click()"); await until("Game.mode === 'play'");
  ok(await ev("!(Game.camera.view && Game.camera.view.enabled)"), 'a run starts with the camera unshifted');
  await p.waitForTimeout(300); await ev("Game.offerBoons()"); ok(await ev("document.querySelectorAll('.bn-card.move').length") <= 1, 'at most one move in a draft');
  await ev("__shmoove.endRun(false)"); await until("Game.mode === 'result'"); ok(await ev("document.querySelector('#r-grade').textContent") === 'D', 'nightfall is a D');
  // a locked realm says so on the button and cannot be embarked on, by any route
  await p.click('#b-home'); await until("Game.mode === 'home'"); await ev("Game.save.realm = 4; Game.goHome()");
  ok(await ev("document.querySelector('#b-embark').disabled && /rank/.test(document.querySelector('#b-embark').textContent)"), 'a locked realm names its rank on the button');
  await ev("Game.startRun()"); await until("Game.mode === 'play'"); ok(await ev("__shmoove.run.realm") === 0, 'and a run can only start in an open realm'); await ev("__shmoove.endRun(false)"); await until("Game.mode === 'result'");
  ok(await ev("getComputedStyle(document.querySelector('#ctl')).display") === 'none', 'the controls are put away once the day is decided');
  // sideways on a phone shows one message
  await p.setViewportSize({ width: 844, height: 390 }); ok(await ev("getComputedStyle(document.querySelector('#turn')).display") === 'grid', 'landscape on a phone asks to be turned upright'); await p.setViewportSize({ width: 390, height: 844 });
  ok(errs.length === 0, 'no page or console errors' + (errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''));
  console.log('fails', fails); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('F smoke crashed:', e.message.split('\n')[0]); process.exit(1); });
