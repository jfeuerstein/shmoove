/* Shmoove — the menus: home, the climbers and relics sheets, the starfall banner and its reveal, deeds, the run tally. */
(function () {
  'use strict';
  var D = window.Data, G = window.Gfx, Game = window.Game, Sfx = window.Sfx || {};
  if (!Game) return;
  var save = Game.save;
  function $(q) { return document.querySelector(q); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function ic(name, cls) { return '<svg class="ic ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>'; }
  function stars(n, of, cls) { var s = '<span class="stars ' + (cls || '') + '">'; for (var i = 0; i < (of || n); i++) s += '<svg class="ic' + (i < n ? '' : ' off') + '"><use href="#i-star"/></svg>'; return s + '</span>'; }
  function tap(e, fn) { e.addEventListener('click', function (ev) { Sfx.unlock && Sfx.unlock(); fn(ev); }); return e; }

  /* ---------------- home ---------------- */
  function refresh() {
    var r = D.rankOf(save.xp), c = D.byId[save.active], realm = D.REALMS[save.realm], locked = r.rank < realm.rank;
    $('#hm-rank').textContent = r.rank; $('#hm-xp').style.width = Math.round(r.into / r.need * 100) + '%';
    $('#hm-dust').textContent = fmt(save.dust); $('#hm-glass').textContent = fmt(save.glass);
    $('#hm-name').textContent = c.name; $('#hm-title').textContent = c.title;
    $('#hm-realm').textContent = realm.name; $('#hm-realmline').innerHTML = locked ? '<span class="lock">Opens at rank ' + realm.rank + '.</span> ' + esc(realm.line) : esc(realm.line) + (realm.mul > 1 ? ' Pays ×' + realm.mul + '.' : '');
    $('#b-prev').disabled = save.realm <= 0; $('#b-next').disabled = save.realm >= D.REALMS.length - 1; $('#b-embark').disabled = locked;
    var n = D.claimable(save), b = $('#hm-badge'); b.textContent = n; b.classList.toggle('on', n > 0);
    var calls = Math.floor(save.dust / D.COST), cb = $('#hm-calls'); cb.textContent = calls > 99 ? '99+' : calls; cb.classList.toggle('on', calls > 0);
    $('#b-snd').classList.toggle('off', !!save.mute);
    $('#sh-dust').lastChild.textContent = fmt(save.dust); $('#sh-glass').lastChild.textContent = fmt(save.glass);
  }
  Game.on.home = function () { refresh(); if (save.pulls === 0 && save.dust >= D.COST && !sheetOpen) setTimeout(function () { if (Game.mode === 'home' && !sheetOpen && save.pulls === 0) Game.toast('The sky owes you three stars', 'Open Starfall and call them down.', 4); }, 900); };
  Game.on.ready = function () { refresh(); };
  tap($('#b-prev'), function () { if (save.realm > 0) { save.realm--; Sfx.ui(); Game.persist(); refresh(); } });
  tap($('#b-next'), function () { if (save.realm < D.REALMS.length - 1) { save.realm++; Sfx.ui(); Game.persist(); refresh(); } });
  tap($('#b-embark'), function () { Sfx.ui(); closeSheet(true); Game.startRun(); });
  tap($('#b-snd'), function () { save.mute = !save.mute; Sfx.setMuted(save.mute); Game.persist(); refresh(); if (!save.mute) Sfx.ui(); });
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) { tap(t, function () { Sfx.ui(); openSheet(t.dataset.tab); }); });

  /* ---------------- sheets ---------------- */
  var sheet = $('#sheet'), body = $('#sh-body'), sheetOpen = null;
  var TITLES = { climbers: 'Climbers', relics: 'Relics', summon: 'Starfall', missions: 'Deeds' };
  function openSheet(tab, arg) {
    sheetOpen = tab; Game.clearToast(); $('#sh-title').textContent = TITLES[tab]; sheet.classList.add('on'); $('#app').classList.add('sheet'); sheet.setAttribute('aria-hidden', 'false'); sheet.classList.toggle('tall', tab === 'missions');
    var sg = Game.stage; sg.shift = tab === 'missions' ? 0 : 0.33; sg.dist = tab === 'climbers' ? 8.4 : 10; sg.h = tab === 'climbers' ? 1.9 : 2.6; sg.lookY = tab === 'climbers' ? 1.1 : 1.5; sg.t = tab === 'summon' ? 0.9 : 0.52; sg.spin = tab === 'climbers' ? 0.25 : 0.07;
    $('#sh-glass').style.display = tab === 'climbers' ? '' : 'none'; $('#sh-dust').style.display = tab === 'summon' || tab === 'missions' ? '' : 'none';
    render(tab, arg); body.scrollTop = 0; refresh();
  }
  function closeSheet(quiet) {
    if (!sheetOpen) return; sheetOpen = null; sheet.classList.remove('on'); $('#app').classList.remove('sheet'); sheet.setAttribute('aria-hidden', 'true');
    var sg = Game.stage; sg.shift = 0; sg.dist = 8.2; sg.h = 2.3; sg.lookY = 1.5; sg.t = 0.52; sg.spin = 0.07;
    if (Game.heroId !== save.active && Game.mode === 'home') Game.setHero(save.active);
    if (!quiet) Sfx.uiBack(); refresh();
  }
  tap($('#b-close'), function () { closeSheet(); });
  function render(tab, arg) { body.innerHTML = ''; ({ climbers: arg ? climberDetail : climberList, relics: relicView, summon: summonView, missions: missionView })[tab](arg); }

  function card(item, opts) {
    opts = opts || {}; var b = el('button', 'card r' + item.rarity + (opts.locked ? ' locked' : '') + (opts.sel ? ' sel' : '')); b.type = 'button';
    b.innerHTML = '<img alt="" src="' + (G.thumbs[item.id] || '') + '">' + stars(item.rarity, item.rarity, 'r' + item.rarity) + (opts.tag ? '<span class="tag ' + (opts.tagCls || '') + '">' + opts.tag + '</span>' : '') + '<span class="foot">' + esc(opts.locked ? '???' : item.name) + '</span>';
    return b;
  }
  function fxList(list, lockedFrom) {
    var ul = el('ul', 'fx');
    list.forEach(function (f, i) {
      var off = lockedFrom != null && i >= lockedFrom, li = el('li', (f.move ? '' : 'stat') + (off ? ' off' : ''));
      li.innerHTML = '<i>' + (lockedFrom != null ? i + 1 : f.move ? '✦' : '+') + '</i><div><b>' + esc(D.fxText(f)) + '</b>' + (f.move ? '<span>' + esc(D.MOVE_TEXT[f.move][1]) + '</span>' : '') + '</div>';
      ul.appendChild(li);
    });
    return ul;
  }

  /* climbers */
  function climberList() {
    var grid = el('div', 'grid three'), list = D.CLIMBERS.slice().sort(function (a, b) { var oa = save.climbers[a.id] ? 1 : 0, ob = save.climbers[b.id] ? 1 : 0; return ob - oa || b.rarity - a.rarity; });
    list.forEach(function (c) {
      var own = save.climbers[c.id], b = card(c, { locked: !own, sel: c.id === save.active, tag: c.id === save.active ? 'Lead' : own ? 'Lv ' + own.lv : '', tagCls: c.id === save.active ? '' : 'lv' });
      tap(b, function () { Sfx.ui(); render('climbers', c.id); body.scrollTop = 0; }); grid.appendChild(b);
    });
    body.appendChild(grid);
    body.appendChild(el('p', 'note', 'Each climber moves differently. Call more of them at the Starfall; calling one you already have earns them a star.'));
    if (Game.heroId !== save.active) Game.setHero(save.active);
  }
  function climberDetail(id) {
    var c = D.byId[id], own = save.climbers[id], d = el('div', 'detail');
    Game.setHero(id);
    var back = el('button', 'btn ghost', '‹ All climbers'); back.type = 'button'; back.style.minHeight = '40px'; back.style.justifySelf = 'start'; back.style.fontSize = '.74rem'; tap(back, function () { Sfx.uiBack(); render('climbers'); }); d.appendChild(back);
    d.appendChild(el('div', 'd-top', '<div><h3>' + esc(c.name) + '</h3><p>' + esc(c.title) + '</p></div>' + stars(c.rarity, c.rarity, 'r' + c.rarity)));
    d.appendChild(el('p', 'quote', esc(c.line)));
    if (own) {
      var lead = el('button', 'btn', id === save.active ? 'Leading the expedition' : 'Lead the expedition'); lead.type = 'button'; lead.disabled = id === save.active;
      tap(lead, function () { save.active = id; Game.persist(); Sfx.equip(); render('climbers', id); refresh(); }); d.appendChild(lead);
    } else d.appendChild(el('p', 'note', 'Not with you yet. Call them down at the Starfall.'));
    d.appendChild(el('div', 'sec', 'Moves'));
    var base = [{ move: null }]; var ul = fxList(c.kit); var li = el('li', ''); li.innerHTML = '<i>✦</i><div><b>Run, jump, ledge grab, wall kick</b><span>Everyone has these. Push into a ledge to pull up; jump at a wall, then jump again.</span></div>'; ul.insertBefore(li, ul.firstChild); d.appendChild(ul);
    d.appendChild(el('div', 'sec', 'Stars ' + (own ? own.stars : 0) + ' / ' + D.MAX_STARS));
    d.appendChild(fxList(c.stars, own ? own.stars : 0));
    if (own) {
      d.appendChild(el('div', 'sec', 'Level ' + own.lv + ' / ' + D.MAX_LEVEL));
      var cost = D.levelCost(own.lv), max = own.lv >= D.MAX_LEVEL, row = el('div', 'row');
      row.appendChild(el('p', 'note', own.lv > 1 ? '+' + (own.lv - 1) * 2 + ' s of daylight, +' + (own.lv - 1) * 4 + '% stardust' : 'Each level: +2 s of daylight, +4% stardust')); row.firstChild.style.textAlign = 'left'; row.firstChild.style.margin = '0';
      var up = el('button', 'btn', max ? 'Max level' : 'Level up <small>' + ic('glass', 'glass') + cost + '</small>'); up.type = 'button'; up.disabled = max;
      tap(up, function () { if (D.levelUp(save, id)) { Sfx.levelUp(); Game.persist(); render('climbers', id); refresh(); } else { Sfx.deny(); Game.toast('Not enough star-glass', 'Gather it on expeditions.', 2); } });
      row.appendChild(up); d.appendChild(row);
    }
    body.appendChild(d);
  }

  /* relics */
  var relicSel = null;
  function relicView() {
    var slots = el('div', 'slots');
    for (var i = 0; i < D.SLOTS; i++) (function (i) {
      var rid = save.slots[i];
      if (rid && save.relics[rid]) { var b = card(D.byId[rid], { tag: 'Lv ' + save.relics[rid].lv, tagCls: 'lv', sel: relicSel === rid }); tap(b, function () { Sfx.ui(); relicSel = rid; render('relics'); }); slots.appendChild(b); }
      else slots.appendChild(el('div', 'slot', 'Empty<br>slot'));
    })(i);
    body.appendChild(slots);
    var owned = D.RELICS.filter(function (r) { return save.relics[r.id]; });
    if (relicSel && save.relics[relicSel]) {
      var r = D.byId[relicSel], lv = save.relics[relicSel].lv, at = save.slots.indexOf(relicSel), d = el('div', 'detail'), fx = r.fx.slice(), per = {};
      d.appendChild(el('div', 'd-top', '<div><h3>' + esc(r.name) + '</h3><p>Relic · Level ' + lv + ' / ' + D.MAX_RELIC + '</p></div>' + stars(r.rarity, r.rarity, 'r' + r.rarity)));
      d.appendChild(el('p', 'quote', esc(r.line)));
      if (lv > 1) { for (var k in r.per) per[k] = r.per[k] * (lv - 1); fx.push(per); } d.appendChild(fxList(fx));
      var bt = el('button', 'btn' + (at >= 0 ? ' ghost' : ''), at >= 0 ? 'Take off' : 'Carry it'); bt.type = 'button';
      tap(bt, function () {
        if (at >= 0) { save.slots[at] = null; Sfx.uiBack(); }
        else { var free = save.slots.indexOf(null); if (free < 0) { Sfx.deny(); Game.toast('All three slots are full', 'Take a relic off first.', 2.2); return; } save.slots[free] = relicSel; Sfx.equip(); }
        Game.persist(); render('relics');
      });
      d.appendChild(bt); body.appendChild(d);
    }
    body.appendChild(el('div', 'sec', 'Your relics ' + owned.length + ' / ' + D.RELICS.length));
    if (!owned.length) body.appendChild(el('p', 'note', 'Relics fall from the sky with the climbers. Carry up to three; each bends the rules a little, and a few teach a whole new move.'));
    var grid = el('div', 'grid');
    D.RELICS.slice().sort(function (a, b) { var oa = save.relics[a.id] ? 1 : 0, ob = save.relics[b.id] ? 1 : 0; return ob - oa || b.rarity - a.rarity; }).forEach(function (r) {
      var own = save.relics[r.id], on = save.slots.indexOf(r.id) >= 0, b = card(r, { locked: !own, sel: relicSel === r.id, tag: on ? 'On' : own ? 'Lv ' + own.lv : '', tagCls: on ? '' : 'lv' });
      if (own) tap(b, function () { Sfx.ui(); relicSel = r.id; render('relics'); body.scrollTop = 0; });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  }

  /* starfall */
  function summonView() {
    var f = D.featured(), left = D.HARD_PITY - save.pity5;
    body.appendChild(el('div', 'banner', '<img alt="" src="' + (G.thumbs[f.id] || '') + '"><small>Tonight’s bright star</small><h3>' + esc(f.name) + '</h3><p>' + esc(f.title) + '. Half of all five-star falls tonight are ' + esc(f.name) + '.</p>'));
    body.appendChild(el('div', 'pity', '<span>A five-star within <b>' + left + '</b> call' + (left === 1 ? '' : 's') + '. A four-star or better in every ten.</span><u><i style="width:' + Math.round(save.pity5 / D.HARD_PITY * 100) + '%"></i></u>'));
    var row = el('div', 'row'), one = el('button', 'btn ghost', 'Call one <small>' + ic('dust', 'dust') + D.COST + '</small>'), ten = el('button', 'btn', 'Call ten <small>' + ic('dust') + D.COST * 10 + '</small>'); one.type = ten.type = 'button';
    tap(one, function () { call(1); }); tap(ten, function () { call(10); }); row.appendChild(one); row.appendChild(ten); body.appendChild(row);
    body.appendChild(el('p', 'rates', 'Five-star 2.5%, rising from call 36. Four-star 13%. Three-star falls are relics.<br>Stardust comes only from playing: expeditions, deeds and rank.'));
  }
  var queue = null, qi = 0, plateOn = false, busy = false;
  function call(n) {
    if (save.dust < D.COST * n) { Sfx.deny(); Game.toast('Not enough stardust', n > 1 && save.dust >= D.COST ? 'Enough for single calls, though.' : 'Bring some home from an expedition.', 2.4); return; }
    var out = D.pull(save, n); if (!out) return; Game.persist(); queue = out; qi = 0; plateOn = false;
    closeSheet(true); $('#rv-sum').classList.remove('on'); $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden'; $('#rv-skip').style.display = n > 1 ? '' : 'none';
    Game.cineStart(); setTimeout(nextStar, 500);
  }
  function nextStar() {
    if (!queue) return; var res = queue[qi]; busy = true; $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden';
    Game.cineStar(res.rarity, qi > 0, function () { if (!queue) return; Game.cineShow(res); setTimeout(function () { if (queue && queue[qi] === res) showPlate(res); }, res.rarity === 5 ? 650 : 320); });
  }
  function showPlate(res) {
    var it = D.byId[res.id]; $('#rv-stars').className = 'stars r' + res.rarity; $('#rv-stars').innerHTML = stars(res.rarity).replace(/^<span[^>]*>|<\/span>$/g, '');
    $('#rv-name').textContent = it.name; $('#rv-title').textContent = it.type === 'climber' ? it.title : 'Relic';
    var tag = $('#rv-tag'); tag.className = res.isNew ? '' : res.refund ? 're' : 'up';
    tag.textContent = res.isNew ? 'New' : res.refund ? 'Already complete · +' + (res.refund.dust ? res.refund.dust + ' stardust' : res.refund.glass + ' star-glass') : it.type === 'climber' ? 'Star ' + res.up + ' of ' + D.MAX_STARS + ' · ' + D.fxText(it.stars[res.up - 1]) : 'Level ' + res.up;
    $('#rv-line').textContent = res.isNew ? it.line : ''; $('#rv-plate').classList.add('on'); $('#rv-tap').style.visibility = ''; plateOn = true; busy = false;
  }
  function summary() {
    var grid = $('#rv-grid'); grid.innerHTML = ''; grid.style.gridTemplateColumns = queue.length > 5 ? '' : 'repeat(' + Math.max(3, queue.length) + ',1fr)';
    queue.forEach(function (res) { grid.appendChild(card(D.byId[res.id], { tag: res.isNew ? 'New' : res.refund ? '' : '+1', tagCls: res.isNew ? '' : 'lv' })); });
    $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden'; $('#rv-skip').style.display = 'none'; $('#rv-sum').classList.add('on'); plateOn = false;
  }
  function finish() { queue = null; $('#rv-sum').classList.remove('on'); Game.cineEnd(); openSheet('summon'); }
  tap($('#reveal'), function (e) {
    if (!queue || e.target.closest('#rv-sum') || e.target.id === 'rv-skip' || !plateOn) return;
    Sfx.ui(); plateOn = false; qi++;
    if (qi < queue.length) nextStar(); else if (queue.length > 1) summary(); else finish();
  });
  tap($('#rv-skip'), function () { if (queue) { Sfx.uiBack(); summary(); } });
  tap($('#rv-done'), function () { Sfx.ui(); finish(); });

  /* deeds */
  function missionView() {
    var list = D.missionList(save).sort(function (a, b) { function k(m) { return m.claimed ? 2 : m.done ? 0 : 1; } return k(a) - k(b) || (b.daily ? 1 : 0) - (a.daily ? 1 : 0); });
    var todo = false;
    list.forEach(function (m) {
      var d = el('div', 'mis' + (m.claimed ? ' claimed' : m.done ? ' done' : ''));
      d.innerHTML = '<div><b>' + esc(m.name) + '</b><p>' + esc(m.daily ? 'Today’s deed' : m.text.replace(/\.$/, '')) + ' · ' + fmt(m.have) + ' / ' + fmt(m.n) + '</p></div><u><i style="width:' + Math.round(m.have / m.n * 100) + '%"></i></u>';
      var b = el('button', 'btn' + (m.done && !m.claimed ? '' : ' ghost'), m.claimed ? 'Claimed' : ic('dust', m.done ? '' : 'dust') + ' ' + m.dust); b.type = 'button'; b.disabled = !m.done || m.claimed;
      tap(b, function () { if (D.claim(save, m.id)) { Sfx.claim(); Game.persist(); render('missions'); refresh(); } });
      d.appendChild(b); body.appendChild(d);
    });
  }

  /* ---------------- the tally after a run ---------------- */
  function countUp(e, to, ms) { var t0 = performance.now(); (function step(t) { var k = Math.min(1, (t - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - k, 3))); e.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); })(t0); }
  Game.on.result = function (run, res, T) {
    $('#r-title').textContent = run.extracted ? (run.beacons >= T.beacons.length ? 'Every beacon lit' : 'Home before dark') : 'Night fell';
    $('#r-line').textContent = run.extracted ? 'You stepped through the gate with ' + Math.max(0, Math.ceil(run.left)) + ' s of daylight to spare.' : 'You found your way back by starlight, with half of what you carried.';
    var rows = [['Star-glass', run.shards, ''], ['Beacons lit', run.beacons + ' / ' + T.beacons.length, run.extracted && run.beacons ? '×' + (1 + 0.15 * run.beacons).toFixed(2) : ''], ['Vaults opened', run.vaults.length + ' / ' + T.vaults.length, ''], [D.REALMS[run.realm].name, '', '×' + res.mul.toFixed(2)]];
    if (!run.extracted) rows.push(['Lost in the dark', '', '×0.50']);
    $('#r-tally').innerHTML = rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b><b class="dust">' + esc(r[2]) + '</b></div>'; }).join('');
    countUp($('#r-dust'), res.dust, 900); countUp($('#r-glass'), res.glass, 900);
    var rk = $('#r-rank'), txt = '';
    if (res.rankTo > res.rankFrom) { txt = 'Rank <b>' + res.rankTo + '</b> · +' + res.rankDust + ' stardust'; res.unlocked.forEach(function (q) { txt += '<br><b>' + esc(q.name) + '</b> is open to you'; }); setTimeout(function () { Sfx.rankUp(); }, 700); }
    else { var r = D.rankOf(save.xp); txt = 'Rank ' + r.rank + ' · ' + fmt(r.need - r.into) + ' stardust to the next'; }
    rk.innerHTML = txt;
  };
  tap($('#b-home'), function () { Sfx.uiBack(); Game.goHome(); });
  tap($('#b-again'), function () { Sfx.ui(); Game.startRun(); });

  /* ---------------- offline ---------------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]nosw/.test(location.search)) window.addEventListener('load', function () { navigator.serviceWorker.register('offline.js').catch(function () { /* the game still runs online */ }); });
})();
