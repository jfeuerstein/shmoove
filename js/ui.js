/* Shmoove — the menus: home and the daily, the climbers and relics sheets, the two banners and their reveal, the exchange,
   deeds, the Path, the journal, settings, the daily gift, the run tally. */
(function () {
  'use strict';
  var D = window.Data, G = window.Gfx, Game = window.Game, Sfx = window.Sfx || {};
  if (!Game) return;
  var save = Game.save;
  function $(q) { return document.querySelector(q); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function btn(cls, html) { var b = el('button', cls, html); b.type = 'button'; return b; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function short(n) { n = Math.round(n); return n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'k' : fmt(n); }   // the top bar has room for five characters, not for a fortune
  function ic(name, cls) { return '<svg class="ic ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>'; }
  function stars(n, of, cls) { var s = '<span class="stars ' + (cls || '') + '">'; for (var i = 0; i < (of || n); i++) s += '<svg class="ic' + (i < n ? '' : ' off') + '"><use href="#i-star"/></svg>'; return s + '</span>'; }
  function tap(e, fn) { e.addEventListener('click', function (ev) { Sfx.unlock && Sfx.unlock(); fn(ev); }); return e; }
  function pay(o, plain) { var s = []; if (o.dust) s.push(ic('dust', plain ? '' : 'dust') + fmt(o.dust)); if (o.glass) s.push(ic('glass', plain ? '' : 'glass') + fmt(o.glass)); if (o.motes) s.push(ic('mote', plain ? '' : 'mote') + fmt(o.motes)); return s.join(' '); }
  function payText(o) { var s = []; if (o.dust) s.push(fmt(o.dust) + ' stardust'); if (o.glass) s.push(fmt(o.glass) + ' star-glass'); if (o.motes) s.push(fmt(o.motes) + ' starmotes'); return s.join(' and '); }
  function fxLine(list) { return list.map(function (f) { return D.fxText(f); }).join(', '); }
  function ownOf(it) { return it.type === 'climber' ? save.climbers[it.id] : save.relics[it.id]; }
  function buddy() { return save.buddy && save.climbers[save.buddy] && save.buddy !== save.active ? D.byId[save.buddy] : null; }

  /* ---------------- home ---------------- */
  function refresh() {
    var r = D.rankOf(save.xp), c = D.byId[save.active], realm = D.REALMS[save.realm], locked = r.rank < realm.rank, bud = buddy(), best = save.stats.bg[realm.id], dl = D.daily(save);
    $('#hm-rank').textContent = r.rank; $('#hm-xp').style.width = Math.round(r.into / r.need * 100) + '%'; $('#b-rank').classList.toggle('due', save.picks.length > 0);
    $('#hm-dust').textContent = short(save.dust); $('#hm-glass').textContent = short(save.glass);
    $('#hm-name').textContent = c.name; $('#hm-title').textContent = c.title; $('#hm-buddy').textContent = bud ? 'with ' + bud.name + ' · ' + D.fxText(bud.aura) : '';
    $('#hm-realm').textContent = realm.name; $('#hm-realmline').innerHTML = (locked ? '<span class="lock">Opens at rank ' + realm.rank + '.</span> ' : '') + esc(realm.line);
    $('#hm-dots').innerHTML = D.REALMS.map(function (q) { return '<i class="' + (q.id === save.realm ? 'on' : r.rank < q.rank ? 'shut' : '') + '"></i>'; }).join('');
    var haul = save.stats.haul && save.stats.haul[realm.id], asc = D.ascentOf(save, realm.id);
    $('#hm-realmmeta').textContent = [realm.mul > 1 ? 'Pays ×' + realm.mul : '', best ? 'Best ' + best : '', haul ? fmt(haul) + ' stardust' : ''].filter(Boolean).join(' · ');
    $('#hm-asc').hidden = locked || asc.open < 1; $('#hm-asctext').textContent = asc.level ? 'Ascent ' + asc.level + ' · −' + Math.round((1 - asc.day) * 100) + '% day · pay ×' + asc.pay.toFixed(2) : 'Ascent 0 · as it was';
    $('#b-ascdn').disabled = asc.level <= 0; $('#b-ascup').disabled = asc.level >= asc.open;
    $('#b-prev').disabled = save.realm <= 0; $('#b-next').disabled = save.realm >= D.REALMS.length - 1; $('#b-embark').disabled = locked; $('#b-embark').textContent = locked ? 'Opens at rank ' + realm.rank : 'Embark';
    $('#hm-dailywhere').textContent = dl.done ? 'Daily · done · best ' + fmt(dl.best) : 'Daily · ' + D.REALMS[dl.realm].name; $('#hm-daily').textContent = dl.mutator.name; $('#hm-dailytext').textContent = dl.mutator.text;
    $('#hm-dailygo').textContent = dl.done ? 'Practice' : 'Go'; $('#b-daily').classList.toggle('done', dl.done);
    $('#b-daily').style.display = r.rank >= 3 ? '' : 'none';      // one thing at a time: the daily and its mutators wait until the basics are known
    var n = D.claimable(save) + save.picks.length, b = $('#hm-badge'); b.textContent = n; b.classList.toggle('on', n > 0);
    var calls = Math.floor(save.dust / D.COST), cb = $('#hm-calls'); cb.textContent = calls > 99 ? '99+' : calls; cb.classList.toggle('on', calls > 0);
    $('#sh-dust').lastChild.textContent = fmt(save.dust); $('#sh-glass').lastChild.textContent = fmt(save.glass); $('#sh-motes').lastChild.textContent = fmt(save.motes);
  }
  function nudge() { if (save.pulls === 0 && save.dust >= D.COST) setTimeout(function () { if (Game.mode === 'home' && !sheetOpen && !giftOpen && save.pulls === 0) { var owed = Math.floor(save.dust / D.COST); Game.toast(owed > 1 ? 'The sky owes you ' + owed + ' stars' : 'The sky owes you a star', 'Open Starfall and call ' + (owed > 1 ? 'them' : 'it') + ' down. The first is always a new climber.', 4.5); } }, 900); }
  // the daily row took the ground the climber stood on: aim the camera lower so they stand clear of it, lower still on a short screen
  function homeLook() { var rows = ($('#hm-asc').hidden ? 0 : 0.3) + ($('#b-daily').style.display === 'none' ? -0.45 : 0); return Math.max(-0.3, Math.min(1.3, 0.85 - rows - (844 - $('#app').clientHeight) * 0.0056)); }   // each row of home UI takes ground the climber stood on: aim lower to lift them clear
  Game.on.home = function () { refresh(); if (!sheetOpen) Game.stage.lookY = homeLook(); if (!sheetOpen && !giftCheck()) nudge(); };
  Game.on.ready = function () {
    var owed = D.pathSync(save); if (owed.length) Game.persist();    // a save from before the Path is paid for the ranks it already holds
    refresh(); if (owed.length) { owedMsg = owed.length + (owed.length > 1 ? ' rank rewards are yours.' : ' rank reward is yours.'); if (!giftOpen) owedToast(); }
  };
  var owedMsg = null;
  function owedToast() { Game.toast('The Path remembers', owedMsg, 3.4); owedMsg = null; }
  tap($('#b-prev'), function () { if (save.realm > 0) { save.realm--; Sfx.ui(); Game.persist(); refresh(); } });
  tap($('#b-next'), function () { if (save.realm < D.REALMS.length - 1) { save.realm++; Sfx.ui(); Game.persist(); refresh(); } });
  tap($('#b-ascdn'), function () { D.setAscent(save, save.realm, D.ascentOf(save, save.realm).level - 1); Sfx.ui(); Game.persist(); refresh(); });
  tap($('#b-ascup'), function () { D.setAscent(save, save.realm, D.ascentOf(save, save.realm).level + 1); Sfx.ui(); Game.persist(); refresh(); });
  tap($('#b-embark'), function () { Sfx.ui(); closeSheet(true); Game.startRun(); });
  tap($('#b-daily'), function (e) { if (!e.target.closest('#hm-dailygo')) { Sfx.ui(); Game.toast($('#hm-daily').textContent, $('#hm-dailytext').textContent + ' Press Go to set out.', 3); return; } Sfx.ui(); closeSheet(true); Game.startRun({ daily: true }); });   // only Go starts it: the row sits right above Embark
  tap($('#b-set'), function () { Sfx.ui(); openSheet('settings'); });
  tap($('#b-rank'), function () { Sfx.ui(); openSheet('missions', null, 'path'); });
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) { tap(t, function () { Sfx.ui(); openSheet(t.dataset.tab); }); });

  /* ---------------- sheets ---------------- */
  var sheet = $('#sheet'), body = $('#sh-body'), sheetOpen = null;
  var TITLES = { climbers: 'Climbers', relics: 'Relics', settings: 'Settings' };
  var SUBS = { summon: [['starfall', 'Starfall'], ['reliquary', 'Reliquary'], ['exchange', 'Exchange']], missions: [['deeds', 'Deeds'], ['path', 'The Path'], ['journal', 'Journal']] }, sub = { summon: 'starfall', missions: 'deeds' };
  var CHIPS = { climbers: 'glass', starfall: 'motes dust', reliquary: 'motes dust', exchange: 'motes', deeds: 'motes dust', path: 'motes' };
  function openSheet(tab, arg, sb) {
    if (sb) sub[tab] = sb;
    sheetOpen = tab; Game.clearToast(); sheet.classList.add('on'); $('#app').classList.add('sheet'); sheet.setAttribute('aria-hidden', 'false'); sheet.classList.toggle('tall', tab === 'missions');
    var sg = Game.stage; sg.shift = tab === 'missions' ? 0 : 0.33; sg.dist = tab === 'climbers' ? 8.4 : 10; sg.h = tab === 'climbers' ? 1.9 : 2.6; sg.lookY = tab === 'climbers' ? 1.1 : 1.5; sg.t = tab === 'summon' ? 0.9 : 0.52; sg.spin = tab === 'climbers' ? 0.25 : 0.07;
    render(tab, arg); body.scrollTop = 0;
  }
  function closeSheet(quiet) {
    if (!sheetOpen) return; sheetOpen = null; sheet.classList.remove('on'); $('#app').classList.remove('sheet'); sheet.setAttribute('aria-hidden', 'true');
    var sg = Game.stage; sg.shift = 0; sg.dist = 8.2; sg.h = 2.3; sg.lookY = homeLook(); sg.t = 0.52; sg.spin = 0.07;
    if (Game.heroId !== save.active && Game.mode === 'home') Game.setHero(save.active);
    if (!quiet) Sfx.uiBack(); refresh();
  }
  tap($('#b-close'), function () { closeSheet(); });
  $('#gl').addEventListener('click', function () { if (sheetOpen && Game.mode === 'home') closeSheet(); });   // tapping the scene above a sheet puts it away
  function render(tab, arg) {
    var list = SUBS[tab], cur = list ? sub[tab] : tab, sg = $('#sh-seg'), chips = CHIPS[cur] || '';
    body.innerHTML = ''; sg.innerHTML = '';
    $('#sh-title').textContent = list ? list.filter(function (q) { return q[0] === cur; })[0][1] : TITLES[tab];
    ['glass', 'dust', 'motes'].forEach(function (k) { $('#sh-' + k).style.display = chips.indexOf(k) >= 0 ? '' : 'none'; });
    if (list) list.forEach(function (q) {
      var due = q[0] === 'deeds' ? D.claimable(save) : q[0] === 'path' ? save.picks.length : 0, b = btn(q[0] === cur ? 'on' : '', esc(q[1]) + (due ? '<em></em>' : '')); b.setAttribute('aria-pressed', q[0] === cur ? 'true' : 'false');
      tap(b, function () { if (sub[tab] === q[0] && !arg) return; Sfx.ui(); sub[tab] = q[0]; render(tab); body.scrollTop = 0; }); sg.appendChild(b);
    });
    ({ climbers: arg ? climberDetail : climberList, relics: relicView, settings: settingsView, starfall: summonView, reliquary: summonView, exchange: exchangeView, deeds: missionView, path: arg ? pickView : pathView, journal: journalView })[cur](arg);
    refresh();
  }

  function card(item, opts) {
    opts = opts || {}; var b = btn('card r' + item.rarity + (opts.locked ? ' locked' : '') + (opts.sel ? ' sel' : '') + (opts.dim ? ' dim' : ''));
    b.innerHTML = '<img alt="" src="' + (G.thumbs[item.id] || '') + '">' + stars(item.rarity, item.rarity, 'r' + item.rarity) + (item.set && !opts.locked ? '<svg class="fam"><use href="#i-set-' + item.set + '"/></svg>' : '') + (opts.tag ? '<span class="tag ' + (opts.tagCls || '') + '">' + opts.tag + '</span>' : '') + '<span class="foot">' + esc(opts.locked ? '???' : item.name) + '</span>';
    return b;
  }
  function fxList(list, lockedFrom, sub2) {
    var ul = el('ul', 'fx');
    list.forEach(function (f, i) {
      var off = lockedFrom != null && i >= lockedFrom, li = el('li', (f.move ? '' : 'stat') + (off ? ' off' : ''));
      li.innerHTML = '<i>' + (lockedFrom != null ? i + 1 : f.move ? '✦' : '+') + '</i><div><b>' + esc(D.fxText(f)) + '</b>' + (f.move ? '<span>' + esc(D.MOVE_TEXT[f.move][1]) + '</span>' : sub2 ? '<span>' + esc(sub2) + '</span>' : '') + '</div>';
      ul.appendChild(li);
    });
    return ul;
  }
  function backBtn(label, fn) { var b = btn('btn ghost', '‹ ' + label); b.style.minHeight = '40px'; b.style.justifySelf = 'start'; b.style.fontSize = '.74rem'; tap(b, function () { Sfx.uiBack(); fn(); body.scrollTop = 0; }); return b; }

  /* climbers */
  function climberList() {
    var grid = el('div', 'grid three'), list = D.CLIMBERS.slice().sort(function (a, b) { var oa = save.climbers[a.id] ? 1 : 0, ob = save.climbers[b.id] ? 1 : 0; return ob - oa || b.rarity - a.rarity; }), bud = buddy();
    list.forEach(function (c) {
      var own = save.climbers[c.id], lead = c.id === save.active, wth = bud && bud.id === c.id, b = card(c, { locked: !own, sel: lead, tag: lead ? 'Lead' : wth ? 'With' : own ? 'Lv ' + own.lv : '', tagCls: lead || wth ? '' : 'lv' });
      tap(b, function () { Sfx.ui(); render('climbers', c.id); body.scrollTop = 0; }); grid.appendChild(b);
    });
    body.appendChild(grid);
    body.appendChild(el('p', 'note', 'Each climber moves differently. One leads; a second can come along and lend a hand. Calling one you already have earns them a star.'));
    if (Game.heroId !== save.active) Game.setHero(save.active);
  }
  function climberDetail(id) {
    var c = D.byId[id], own = save.climbers[id], d = el('div', 'detail'), lead = id === save.active, wth = save.buddy === id && !lead;
    Game.setHero(id);
    d.appendChild(backBtn('All climbers', function () { render('climbers'); }));
    d.appendChild(el('div', 'd-top', '<div><h3>' + esc(c.name) + '</h3><p>' + esc(c.title) + '</p></div>' + stars(c.rarity, c.rarity, 'r' + c.rarity)));
    d.appendChild(el('p', 'quote', esc(c.line)));
    if (own) {
      var lb = btn('btn', lead ? 'Leading the expedition' : 'Lead the expedition'); lb.disabled = lead;
      tap(lb, function () { D.setLead(save, id); Game.persist(); Sfx.equip(); render('climbers', id); }); d.appendChild(lb);
      if (!lead) { var bb = btn('btn ghost slim', wth ? 'Travelling with you' : 'Bring along'); tap(bb, function () { D.setBuddy(save, wth ? null : id); Game.persist(); if (wth) Sfx.uiBack(); else Sfx.equip(); render('climbers', id); }); d.appendChild(bb); }
    } else d.appendChild(el('p', 'note', 'Not with you yet. Call them down at the Starfall, or trade for them at the Exchange.'));
    d.appendChild(el('div', 'sec', 'Moves'));
    var ul = fxList(c.kit), li = el('li', ''); li.innerHTML = '<i>✦</i><div><b>Run, jump, ledge grab, wall kick</b><span>Everyone has these. Push into a ledge to pull up; jump at a wall, then jump again.</span></div>'; ul.insertBefore(li, ul.firstChild); d.appendChild(ul);
    d.appendChild(el('div', 'sec', 'As a companion'));
    d.appendChild(fxList([c.aura], null, wth ? 'Lent to ' + D.byId[save.active].name + ' while ' + c.name + ' travels with you.' : 'Lent to whoever leads when ' + c.name + ' comes along.'));
    d.appendChild(el('div', 'sec', 'Stars ' + (own ? own.stars : 0) + ' / ' + D.MAX_STARS));
    d.appendChild(fxList(c.stars, own ? own.stars : 0));
    if (own) {
      d.appendChild(el('div', 'sec', 'Level ' + own.lv + ' / ' + D.MAX_LEVEL));
      var cost = D.levelCost(own.lv), max = own.lv >= D.MAX_LEVEL, row = el('div', 'row');
      row.appendChild(el('p', 'note', own.lv > 1 ? '+' + (own.lv - 1) * 2 + ' s of daylight, +' + (own.lv - 1) * 2 + '% stardust' : 'Each level: +2 s of daylight, +2% stardust')); row.firstChild.style.textAlign = 'left'; row.firstChild.style.margin = '0';
      var up = btn('btn', max ? 'Max level' : 'Level up <small>' + ic('glass', 'glass') + cost + '</small>'); up.disabled = max;
      tap(up, function () { if (D.levelUp(save, id)) { Sfx.levelUp(); Game.persist(); render('climbers', id); } else { Sfx.deny(); Game.toast('Not enough star-glass', 'Gather it on expeditions.', 2); } });
      row.appendChild(up); d.appendChild(row);
    }
    body.appendChild(d);
  }

  /* relics */
  var relicSel = null;
  function relicDetail(r, own, extra) {
    var d = el('div', 'detail box'), fx = r.fx.slice(), per = {}, lv = own ? own.lv : 1;
    d.appendChild(el('div', 'd-top', '<div><h3>' + esc(r.name) + '</h3><p>' + D.setById[r.set].name + (own ? ' · Level ' + lv + ' / ' + D.MAX_RELIC : ' · Relic') + '</p></div>' + stars(r.rarity, r.rarity, 'r' + r.rarity)));
    d.appendChild(el('p', 'quote', esc(r.line)));
    if (lv > 1) { for (var k in r.per) per[k] = r.per[k] * (lv - 1); fx.push(per); } d.appendChild(fxList(fx));
    if (extra) d.appendChild(extra);
    return d;
  }
  function relicView() {
    var slots = el('div', 'slots'), sets = D.setsOf(save).filter(function (s) { return s.n > 0; });
    for (var i = 0; i < D.SLOTS; i++) (function (i) {
      var rid = save.slots[i];
      if (rid && save.relics[rid]) { var b = card(D.byId[rid], { tag: 'Lv ' + save.relics[rid].lv, tagCls: 'lv', sel: relicSel === rid }); tap(b, function () { Sfx.ui(); relicSel = rid; render('relics'); }); slots.appendChild(b); }
      else slots.appendChild(el('div', 'slot', 'Empty<br>slot'));
    })(i);
    body.appendChild(slots);
    if (sets.length) {
      var fams = el('div', 'fams');
      sets.forEach(function (s) { fams.appendChild(el('div', 'famrow', ic('set-' + s.id) + '<div><b>' + s.name + '<small>' + s.n + ' carried</small></b><span class="' + (s.n >= 2 ? 'on' : '') + '">Two: ' + esc(fxLine(s.two)) + '</span><span class="' + (s.n >= 3 ? 'on' : '') + '">Three: ' + esc(fxLine(s.three)) + '</span></div>')); });
      body.appendChild(fams);
    }
    var owned = D.RELICS.filter(function (r) { return save.relics[r.id]; });
    if (relicSel && save.relics[relicSel]) {
      var at = save.slots.indexOf(relicSel), bt = btn('btn' + (at >= 0 ? ' ghost' : ''), at >= 0 ? 'Take off' : 'Carry it');
      tap(bt, function () {
        if (at >= 0) { save.slots[at] = null; Sfx.uiBack(); }
        else { var free = save.slots.indexOf(null); if (free < 0) { Sfx.deny(); Game.toast('All three slots are full', 'Take a relic off first.', 2.2); return; } save.slots[free] = relicSel; Sfx.equip(); }
        Game.persist(); render('relics');
      });
      body.appendChild(relicDetail(D.byId[relicSel], save.relics[relicSel], bt));
    }
    body.appendChild(el('p', 'note', owned.length ? 'Carry up to three. Two from one family wake its first bonus; three wake the second.' : 'Relics fall from the sky with the climbers. Carry up to three; each bends the rules a little, and a few teach a whole new move.'));
    D.SETS.forEach(function (s) {
      var mine = D.RELICS.filter(function (r) { return r.set === s.id; }).sort(function (a, b) { var oa = save.relics[a.id] ? 1 : 0, ob = save.relics[b.id] ? 1 : 0; return ob - oa || b.rarity - a.rarity; }), grid = el('div', 'grid');
      body.appendChild(el('div', 'sec', ic('set-' + s.id) + s.name + ' <small>' + mine.filter(function (r) { return save.relics[r.id]; }).length + ' / ' + mine.length + '</small>'));
      body.appendChild(el('p', 'famline', esc(s.line) + ' Two: ' + esc(fxLine(s.two)) + '. Three: ' + esc(fxLine(s.three)) + '.'));
      mine.forEach(function (r) {
        var own = save.relics[r.id], on = save.slots.indexOf(r.id) >= 0, b = card(r, { locked: !own, sel: relicSel === r.id, tag: on ? 'On' : own ? 'Lv ' + own.lv : '', tagCls: on ? '' : 'lv' });
        if (own) tap(b, function () { Sfx.ui(); relicSel = r.id; render('relics'); body.scrollTop = 0; });
        grid.appendChild(b);
      });
      body.appendChild(grid);
    });
  }

  /* starfall and reliquary: the same sky twice, each with its own count */
  function summonView() {
    var id = sub.summon, rel = id === 'reliquary', f = D.featured(null, id), left = D.HARD_PITY - save.pity[id].pity5;
    body.appendChild(el('div', 'banner' + (rel ? ' relic' : ''), '<img alt="" src="' + (G.thumbs[f.id] || '') + '"><small>' + (rel ? 'Tonight’s relic' : 'Tonight’s bright star') + '</small><h3>' + esc(f.name) + '</h3><p>' + (rel ? esc(D.fxText(f.fx[0])) + '. Five-stars here are all relics, and half are this one tonight.' : esc(f.title) + '. Five-stars here are all climbers, and half are ' + esc(f.name) + ' tonight.') + '</p>'));
    body.appendChild(el('div', 'pity', '<span>A five-star within <b>' + left + '</b> call' + (left === 1 ? '' : 's') + '. A four-star or better in every ten.</span><u><i style="width:' + Math.round(save.pity[id].pity5 / D.HARD_PITY * 100) + '%"></i></u>'));
    var can10 = save.dust >= D.costOf(10), row = el('div', 'row'), one = btn(can10 ? 'btn ghost' : 'btn', 'Call one <small>' + ic('dust', can10 ? 'dust' : '') + D.COST + '</small>'), ten = btn(can10 ? 'btn' : 'btn ghost', 'Call ten <small>' + ic('dust', can10 ? '' : 'dust') + D.costOf(10) + '</small>'); if (!can10) ten.style.opacity = 0.6;   // the gold button is the one you can afford
    tap(one, function () { call(1); }); tap(ten, function () { call(10); }); row.appendChild(one); row.appendChild(ten); body.appendChild(row);
    body.appendChild(el('p', 'rates', 'Five-star 2.5%, rising from call 36 and certain by 50: about 4% of calls all told. Four-star 13%, and one in every ten at least: about 16% all told. Of the four-stars, ' + (rel ? 'three in four are relics' : 'six in ten are climbers') + '. Three-star falls are relics, and never one you have finished while another is not. Ten at once costs a tenth less.<br>Each sky keeps its own count, and every call leaves a starmote for the Exchange.<br>Stardust comes only from playing: expeditions, deeds, the Path.'));
  }
  function call(n) {
    if (queue) return;                                          // one reveal at a time
    if (save.dust < D.costOf(n)) { Sfx.deny(); Game.toast('Not enough stardust', n > 1 && save.dust >= D.COST ? 'Enough for single calls, though.' : 'Bring some home from an expedition.', 2.4); return; }
    var out = D.pull(save, n, null, null, sub.summon); if (!out) return;
    // put new things to use without a trip through the menus: the first climber you call leads, and a new relic fills an empty slot
    var note = null;
    out.forEach(function (o) {
      if (!o.isNew) return;
      if (o.type === 'climber' && save.active === 'pip' && Object.keys(save.climbers).length === 2) { D.setLead(save, o.id); note = [D.byId[o.id].name + ' leads now', 'Pip steps back. Change who leads under Climbers.']; }
      else if (o.type === 'relic') { var free = save.slots.indexOf(null); if (free >= 0) { save.slots[free] = o.id; if (!note) note = [D.byId[o.id].name + ' is carried', 'New relics fill an empty slot. Swap them under Relics.']; } }
    });
    Game.persist();
    reveal(out, function () { openSheet('summon'); if (note) Game.toast(note[0], note[1], 4); }, n);
  }

  /* the exchange */
  var exSel = null;
  function exchangeView() {
    body.appendChild(el('p', 'note left', 'Every call leaves one starmote behind. Spend them here on exactly the star you want.'));
    if (exSel) {
      var it = D.byId[exSel], own = ownOf(it), cost = D.moteCost(it.id), full = D.maxed(save, it.id), d, bt = btn('btn', full ? 'Complete' : 'Trade <small>' + ic('mote') + cost + '</small>'); bt.disabled = full;
      tap(bt, function () {
        if (save.motes < cost) { Sfx.deny(); Game.toast('Not enough starmotes', 'You need ' + (cost - save.motes) + ' more. Every call leaves one.', 2.6); return; }
        if (queue) return; var res = D.exchange(save, it.id); if (!res) return; Game.persist(); reveal([res], function () { openSheet('summon', null, 'exchange'); });
      });
      if (it.type === 'relic') d = relicDetail(it, null, null);
      else { d = el('div', 'detail box'); d.appendChild(el('div', 'd-top', '<div><h3>' + esc(it.name) + '</h3><p>' + esc(it.title) + '</p></div>' + stars(it.rarity, it.rarity, 'r' + it.rarity))); d.appendChild(el('p', 'quote', esc(it.line))); d.appendChild(fxList(it.kit)); }
      if (own && !full) { d.removeChild(d.lastChild); d.appendChild(fxList([it.type === 'climber' ? it.stars[own.stars] : it.per], null, it.type === 'climber' ? 'Star ' + (own.stars + 1) + ' of ' + D.MAX_STARS + '. You have ' + it.name + ' already.' : 'Level ' + (own.lv + 1) + ' of ' + D.MAX_RELIC + '. You carry one already.')); }
      d.appendChild(bt); body.appendChild(d);
    }
    [[5, 'Five-star'], [4, 'Four-star'], [3, 'Three-star']].forEach(function (q) {
      var grid = el('div', 'grid');
      body.appendChild(el('div', 'sec', q[1] + ' <small>' + ic('mote') + D.MOTE_COST[q[0]] + ' each</small>'));
      D.CLIMBERS.concat(D.RELICS).filter(function (x) { return x.rarity === q[0]; }).forEach(function (x) {
        var own = ownOf(x), full = D.maxed(save, x.id), b = card(x, { sel: exSel === x.id, dim: full, tag: full ? 'Max' : !own ? 'New' : x.type === 'climber' ? own.stars + '/' + D.MAX_STARS : 'Lv ' + own.lv, tagCls: own ? 'lv' : '' });
        tap(b, function () { Sfx.ui(); exSel = x.id; render('summon'); body.scrollTop = 0; }); grid.appendChild(b);
      });
      body.appendChild(grid);
    });
  }

  /* the reveal: a list of results falls one star at a time, then hands back to whoever asked */
  var queue = null, qi = 0, plateOn = false, after = null, skipped = false;
  function reveal(out, back, calls) {
    skipped = false;
    queue = out; qi = 0; plateOn = false; after = back;
    closeSheet(true); $('#rv-sum').classList.remove('on'); $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden'; $('#rv-skip').style.display = out.length > 1 ? '' : 'none';
    $('#rv-motes').innerHTML = calls ? ic('mote', 'mote') + '+' + calls + ' starmotes' : '';
    Game.cineStart(); setTimeout(nextStar, 500);
  }
  function nextStar() {
    if (!queue) return; var res = queue[qi]; $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden';
    Game.cineStar(res.rarity, qi > 0, function () { if (!queue || skipped) return; Game.cineShow(res); setTimeout(function () { if (queue && queue[qi] === res && !skipped) showPlate(res); }, res.rarity === 5 ? 650 : 320); });
  }
  function showPlate(res) {
    var it = D.byId[res.id], rf = res.refund; $('#rv-stars').className = 'stars r' + res.rarity; $('#rv-stars').innerHTML = stars(res.rarity).replace(/^<span[^>]*>|<\/span>$/g, '');
    $('#rv-name').textContent = it.name; $('#rv-title').textContent = it.type === 'climber' ? it.title : D.setById[it.set].name + ' relic';
    var tag = $('#rv-tag'); tag.className = res.isNew ? '' : rf ? 're' : 'up';
    tag.textContent = res.isNew ? 'New' : rf ? 'Complete · +' + (rf.dust ? rf.dust + ' stardust' : rf.glass + ' star-glass') + ' · +' + rf.motes + ' motes' : it.type === 'climber' ? 'Star ' + res.up + ' of ' + D.MAX_STARS + ' · ' + D.fxText(it.stars[res.up - 1]) : 'Level ' + res.up + ' of ' + D.MAX_RELIC;
    $('#rv-line').textContent = res.isNew ? it.line : ''; $('#rv-plate').classList.add('on'); $('#rv-tap').style.visibility = ''; plateOn = true;
  }
  function summary() {
    skipped = true; if (Game.cineSkip) Game.cineSkip();        // whatever was still falling stops: no flash or fanfare over the summary
    var grid = $('#rv-grid'); grid.innerHTML = ''; grid.style.gridTemplateColumns = 'repeat(' + (queue.length > 4 ? 4 : Math.max(3, queue.length)) + ',1fr)';
    queue.forEach(function (res) { grid.appendChild(card(D.byId[res.id], { tag: res.isNew ? 'New' : res.refund ? 'Spare' : '+1', tagCls: res.isNew ? '' : 'lv' })); });
    $('#rv-plate').classList.remove('on'); $('#rv-tap').style.visibility = 'hidden'; $('#rv-skip').style.display = 'none'; $('#rv-sum').classList.add('on'); plateOn = false;
  }
  function finish() { var back = after; queue = null; after = null; $('#rv-sum').classList.remove('on'); Game.cineEnd(); if (back) back(); }
  tap($('#reveal'), function (e) {
    if (!queue || e.target.closest('#rv-sum') || e.target.id === 'rv-skip' || !plateOn) return;
    Sfx.ui(); plateOn = false; qi++;
    if (qi < queue.length) nextStar(); else if (queue.length > 1) summary(); else finish();
  });
  tap($('#rv-skip'), function () { if (queue) { Sfx.uiBack(); summary(); } });
  tap($('#rv-done'), function () { Sfx.ui(); finish(); });

  /* deeds: what is ready first, then today's three, then each heading */
  function missionRow(m) {
    var d = el('div', 'mis' + (m.claimed ? ' claimed' : m.done ? ' done' : ''));
    d.innerHTML = '<div><b>' + esc(m.name) + '</b><p>' + esc(m.daily ? 'Today’s deed' : m.text.replace(/\.$/, '')) + ' · ' + fmt(m.have) + ' / ' + fmt(m.n) + '</p></div><u><i style="width:' + Math.round(m.have / m.n * 100) + '%"></i></u>';
    var b = btn('btn' + (m.done && !m.claimed ? '' : ' ghost'), m.claimed ? 'Claimed' : pay(m, m.done)); b.disabled = !m.done || m.claimed;
    tap(b, function () { if (D.claim(save, m.id)) { Sfx.claim(); Game.persist(); render('missions'); } });
    d.appendChild(b); return d;
  }
  function missionView() {
    var list = D.missionList(save), ready = list.filter(function (m) { return m.done && !m.claimed; });
    function group(title, items, count) { if (!items.length) return; body.appendChild(el('div', 'sec', title + (count ? ' <small>' + count + '</small>' : ''))); items.forEach(function (m) { body.appendChild(missionRow(m)); }); }
    if (ready.length > 1) {
      var all = btn('btn wide', 'Claim all ' + ready.length + ' <small>' + pay({ dust: ready.reduce(function (a, m) { return a + m.dust; }, 0), motes: ready.reduce(function (a, m) { return a + m.motes; }, 0) }, true) + '</small>'); all.style.marginBottom = '4px';
      tap(all, function () { ready.forEach(function (m) { D.claim(save, m.id); }); Sfx.claim(); Game.persist(); render('missions'); body.scrollTop = 0; }); body.appendChild(all);
    }
    group('Ready', ready);
    group('Today', list.filter(function (m) { return m.daily && !(m.done && !m.claimed); }));
    D.GROUPS.forEach(function (g) {
      var mine = list.filter(function (m) { return m.g === g[0]; }), rest = mine.filter(function (m) { return !(m.done && !m.claimed); }).sort(function (a, b) { return (a.claimed ? 1 : 0) - (b.claimed ? 1 : 0); });
      group(g[1], rest, mine.filter(function (m) { return m.done; }).length + ' / ' + mine.length);
    });
  }

  /* the Path */
  var REWARD_IC = { dust: 'dust', glass: 'glass', motes: 'mote', pick: 'star' };
  function hex(n) { return '#' + ('00000' + n.toString(16)).slice(-6); }
  function rewardIc(p) { if (p.trail) return '<svg class="ic" style="color:' + hex(D.TRAILS.filter(function (t) { return t.id === p.trail; })[0].color) + '"><use href="#i-trail"/></svg>'; for (var k in REWARD_IC) if (p[k]) return ic(REWARD_IC[k], k === 'dust' ? 'dust' : k === 'glass' ? 'glass' : k === 'motes' ? 'mote' : ''); return ''; }
  function pathView() {
    var r = D.rankOf(save.xp), top = r.rank >= D.MAX_RANK, last = Math.min(D.MAX_RANK, Math.max(20, r.rank + 1));
    body.appendChild(el('div', 'prog', '<span>' + (top ? 'Rank <b>' + r.rank + '</b>. The top of the Path.' : 'Rank <b>' + r.rank + '</b> · ' + fmt(r.need - r.into) + ' more stardust from expeditions to rank ' + (r.rank + 1) + '.') + '</span><u><i style="width:' + Math.round(r.into / r.need * 100) + '%"></i></u>'));
    save.picks.forEach(function (pk) {
      var row = el('div', 'step got next', '<b>' + pk.rank + '</b><div>' + esc(D.pathAt(pk.rank).label) + '<span>Waiting for you</span></div>'), go = btn('btn', 'Choose');
      tap(go, function () { Sfx.ui(); pickSel = null; render('missions', pk.rank); body.scrollTop = 0; }); row.appendChild(go); body.appendChild(row);
    });
    body.appendChild(el('div', 'sec', 'Trails'));
    var tr = el('div', 'trails'), none = btn('trail' + (!D.trailColor(save) ? ' on' : ''), '<i style="color:rgba(248,240,220,.25);box-shadow:none"></i><span>No trail</span>');
    tap(none, function () { D.setTrail(save, null); Sfx.uiBack(); Game.persist(); render('missions'); }); tr.appendChild(none);
    D.TRAILS.forEach(function (t) {
      var have = !!save.trails[t.id], b = btn('trail' + (have && save.trail === t.id ? ' on' : ''), '<i style="color:' + hex(t.color) + '"></i><span>' + esc(t.name) + (have ? '' : '<small>Rank ' + t.rank + '</small>') + '</span>'); b.disabled = !have;
      tap(b, function () { if (D.setTrail(save, t.id)) { Sfx.equip(); Game.persist(); render('missions'); } }); tr.appendChild(b);
    });
    body.appendChild(tr);
    body.appendChild(el('div', 'sec', 'Rank by rank'));
    for (var k = 2; k <= last; k++) {
      var p = D.pathAt(k), got = k <= save.path;
      body.appendChild(el('div', 'step' + (got ? ' got' : k === r.rank + 1 ? ' next' : ' ahead'), '<b>' + k + '</b><div>' + esc(p.label) + (p.realm ? '<span>' + esc(p.realm.name) + ' opens</span>' : '') + '</div>' + (got ? ic('check') : rewardIc(p))));
    }
    if (last < D.MAX_RANK) body.appendChild(el('p', 'note', 'Past rank 20, every rank up to ' + D.MAX_RANK + ' gives ' + esc(D.pathAt(21).label) + '.'));
  }
  var pickSel = null;
  function pickView(rank) {
    var pk = save.picks.filter(function (q) { return q.rank === rank; })[0]; if (!pk) { pathView(); return; }
    var d = el('div', 'detail'), grid = el('div', 'grid' + (pk.type === 'climber' ? ' three' : ''));
    d.appendChild(backBtn('The Path', function () { render('missions'); }));
    d.appendChild(el('p', 'note left', 'Rank ' + rank + ': ' + esc(D.pathAt(rank).label.replace(/^A/, 'a')) + '. Take your time; it will wait.'));
    if (pickSel) {
      var it = D.byId[pickSel], own = ownOf(it), bx, bt = btn('btn', own ? 'Take another' : 'Take it');
      tap(bt, function () { if (queue) return; var res = D.choose(save, rank, it.id); if (!res) return; pickSel = null; Game.persist(); reveal([res], function () { openSheet('missions', null, 'path'); }); });
      if (it.type === 'relic') bx = relicDetail(it, null, bt);
      else { bx = el('div', 'detail box'); bx.appendChild(el('div', 'd-top', '<div><h3>' + esc(it.name) + '</h3><p>' + esc(it.title) + '</p></div>' + stars(it.rarity, it.rarity, 'r' + it.rarity))); bx.appendChild(el('p', 'quote', esc(it.line))); bx.appendChild(fxList(it.kit)); bx.appendChild(bt); }
      d.appendChild(bx);
    }
    D.choices(save, pk).forEach(function (x) {
      var own = ownOf(x), b = card(x, { sel: pickSel === x.id, tag: !own ? 'New' : x.type === 'climber' ? own.stars + '/' + D.MAX_STARS : 'Lv ' + own.lv, tagCls: own ? 'lv' : '' });
      tap(b, function () { Sfx.ui(); pickSel = x.id; render('missions', rank); body.scrollTop = 0; }); grid.appendChild(b);
    });
    d.appendChild(grid); body.appendChild(d);
  }

  /* the journal */
  function grade(g, cls) { return '<div class="gr ' + (cls || '') + ' ' + (g || 'none') + '">' + (g || '–') + '</div>'; }
  function journalView() {
    var st = save.stats, nc = Object.keys(save.climbers).length, nr = Object.keys(save.relics).length, tc = D.CLIMBERS.length, tr = D.RELICS.length, tl = D.LORE.length, vk = st.vk;
    function bar(name, have, of) { return '<div><b>' + name + '</b><span>' + have + ' / ' + of + '</span><u><i style="width:' + Math.round(have / of * 100) + '%"></i></u></div>'; }
    body.appendChild(el('div', 'sec', 'Collection <small>' + Math.floor((nc + nr + save.lore) / (tc + tr + tl) * 100) + '%</small>'));
    body.appendChild(el('div', 'bars', bar('Climbers', nc, tc) + bar('Relics', nr, tr) + bar('Memories', save.lore, tl)));
    body.appendChild(el('div', 'sec', 'Best marks'));
    body.appendChild(el('div', 'bests', D.REALMS.map(function (q) { return '<div>' + grade(st.bg[q.id], 'sm') + esc(q.name.replace(/^The /, '')) + '</div>'; }).join('')));
    body.appendChild(el('div', 'sec', 'So far'));
    var cells = [[st.runs, 'expeditions'], [st.extracts, 'home before dark'], [st.best, 'best haul'], [st.beacons, 'beacons lit'], [st.vaults, 'vaults opened'], [st.glass, 'star-glass gathered'], [st.wisps, 'wisps popped'], [st.rings, 'rings threaded'], [st.falls, 'falls into the cloud sea'],
      [st.errands, 'errands run'], [st.dailies, 'daily expeditions'], [save.pulls, 'stars called']];
    body.appendChild(el('div', 'stats', cells.map(function (c) { return '<div><b class="num">' + fmt(c[0]) + '</b><span>' + c[1] + '</span></div>'; }).join('')));
    if (st.vaults) body.appendChild(el('p', 'famline', 'Vaults by kind: chimney ' + (vk.chimney || 0) + ', pillar ' + (vk.pillar || 0) + ', islet ' + (vk.islet || 0) + ', cache ' + (vk.cache || 0) + '.')).style.marginTop = '8px';
    body.appendChild(el('div', 'sec', 'Memories <small>' + save.lore + ' / ' + tl + '</small>'));
    body.appendChild(el('p', 'famline', 'Every expedition hides one, somewhere off the way home. Each is a page of this.'));
    for (var i = save.lore - 1; i >= 0; i--) body.appendChild(el('div', 'lore', '<b>' + esc(D.LORE[i].title) + '</b><p>' + esc(D.LORE[i].text) + '</p>'));
    var shut = Math.min(3, tl - save.lore);
    for (i = 0; i < shut; i++) body.appendChild(el('div', 'lore shut', 'A memory still out there'));
    if (tl - save.lore > shut) body.appendChild(el('p', 'note', 'And ' + (tl - save.lore - shut) + ' more beyond those.'));
  }

  /* settings */
  var SENS = [[0.7, 'Slow'], [1, 'Normal'], [1.4, 'Fast']], wipeT = 0;
  function settingsView() {
    function toggle(name, text, on, fn) {
      var row = el('div', 'opt', '<div><b>' + name + '</b><p>' + text + '</p></div>'), sw = btn('sw' + (on ? ' on' : '')); sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', on ? 'true' : 'false'); sw.setAttribute('aria-label', name);
      tap(sw, function () { fn(!on); Game.persist(); render('settings'); }); row.appendChild(sw); body.appendChild(row);
    }
    toggle('Sound', 'Music and effects.', !save.mute, function (v) { save.mute = !v; Sfx.setMuted(save.mute); if (v) Sfx.ui(); });
    toggle('Haptics', 'A small buzz on landings, beacons and falls, where the phone allows it.', save.opt.haptics, function (v) { save.opt.haptics = v; Sfx.ui(); if (v) try { navigator.vibrate && navigator.vibrate(12); } catch (e) { /* unsupported */ } });
    toggle('Invert vertical look', 'Drag down to look up.', save.opt.invertY, function (v) { save.opt.invertY = v; Sfx.ui(); });
    toggle('Left-handed', 'Jump under the left thumb, running under the right.', save.opt.lefty, function (v) { save.opt.lefty = v; Sfx.ui(); });
    var row = el('div', 'opt', '<div><b>Camera</b><p>How far a drag turns it.</p></div>'), sg = el('div', 'seg');
    SENS.forEach(function (q) { var b = btn(Math.abs(save.opt.sens - q[0]) < 0.01 ? 'on' : '', q[1]); tap(b, function () { save.opt.sens = q[0]; Sfx.ui(); Game.persist(); render('settings'); }); sg.appendChild(b); });
    row.appendChild(sg); body.appendChild(row);
    body.appendChild(el('p', 'note', 'Nothing in Shmoove is for sale. Everything is earned by playing, and your save lives on this device.'));
    // the save lives only in this browser: a code to carry it to another phone, or to keep somewhere safe
    var box = el('div', 'opt move', '<div><b>Move this save</b><p>Copy the code to keep it or take it to another device. Paste one here to load it.</p></div>'), ta = document.createElement('textarea'); ta.className = 'code'; ta.rows = 3; ta.setAttribute('aria-label', 'Save code'); ta.spellcheck = false;
    try { ta.value = btoa(unescape(encodeURIComponent(JSON.stringify(save)))); } catch (e) { ta.value = ''; }
    var mine = ta.value, rowM = el('div', 'row'), cp = btn('btn ghost slim', 'Copy code'), ld = btn('btn ghost slim', 'Load pasted code');
    tap(cp, function () { ta.focus(); ta.select(); var done = false; try { done = document.execCommand('copy'); } catch (e) { done = false; } if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).catch(function () { /* the selection is there to copy by hand */ }); Sfx.ui(); Game.toast(done ? 'Copied' : 'Selected', done ? 'Keep it somewhere safe.' : 'Copy it from the box.', 2.4); });
    tap(ld, function () {
      var code = ta.value.replace(/\s+/g, ''); if (!code || code === mine) { Sfx.deny(); Game.toast('Paste a code first', 'The box still holds this device\u2019s own.', 2.6); return; }
      try { var o = JSON.parse(decodeURIComponent(escape(atob(code)))); if (!o || typeof o !== 'object' || !o.climbers || !o.climbers.pip || !o.stats || typeof o.dust !== 'number') throw new Error('not a save'); D.reset(save); for (var k in o) if (o[k] != null) save[k] = o[k]; D.migrate(save); }
      catch (e) { Sfx.deny(); Game.toast('That code does not open', 'Check it was copied whole.', 3); return; }
      Sfx.setMuted(!!save.mute); Game.persist(); closeSheet(true); Game.goHome(); Game.toast('Save loaded', 'Welcome back.', 3);
    });
    box.appendChild(ta); rowM.appendChild(cp); rowM.appendChild(ld); box.appendChild(rowM); body.appendChild(box);
    // Starting over: the confirmation is a different button in a different place, and it does not listen for the first second
    var wipe = btn('btn ghost slim danger wide', 'Start over'), sure = el('div', 'opt move'), really = btn('btn ghost slim danger', 'Erase everything'), keep = btn('btn slim', 'Keep my save'), armedAt = 0;
    sure.style.display = 'none'; sure.innerHTML = '<div><b>Erase this save?</b><p>Every climber, relic, rank and memory goes. There is no undo.</p></div>'; var rw = el('div', 'row'); rw.appendChild(keep); rw.appendChild(really); sure.appendChild(rw);
    tap(wipe, function () { Sfx.deny(); wipe.style.display = 'none'; sure.style.display = ''; armedAt = performance.now() + 1200; really.style.opacity = 0.4; setTimeout(function () { really.style.opacity = ''; }, 1200); body.scrollTop = body.scrollHeight; });
    tap(keep, function () { Sfx.uiBack(); sure.style.display = 'none'; wipe.style.display = ''; });
    tap(really, function () {
      if (performance.now() < armedAt) return;
      D.reset(save); save.tutorial = 1; relicSel = exSel = pickSel = null; sub.summon = 'starfall'; sub.missions = 'deeds'; Sfx.setMuted(false); Game.persist(); closeSheet(true); Game.goHome(); if (!giftOpen) Game.toast('A clean slate', 'Pip is waiting at the gate.', 3);
    });
    body.appendChild(sure);
    body.appendChild(wipe);
  }

  /* ---------------- the daily gift ---------------- */
  var giftOpen = false;
  function giftCheck() {
    var g = D.gift(save); if (!g.ready || Game.mode !== 'home' || queue || save.stats.runs < 1) return giftOpen;   // not before the first expedition: play first, menus after
    $('#gf-day').textContent = 'Day ' + (g.index + 1) + ' of ' + g.list.length;
    $('#gf-grid').innerHTML = g.list.map(function (r, i) { return '<div class="gf' + (i < g.index ? ' got' : i === g.index ? ' now' : '') + '"><small>Day ' + (i + 1) + '</small><span>' + pay(r) + '</span></div>'; }).join('');
    $('#gift').classList.add('on'); $('#gift').setAttribute('aria-hidden', 'false'); giftOpen = true; Game.clearToast(); return true;
  }
  tap($('#gf-claim'), function () {
    var r = D.claimGift(save); $('#gift').classList.remove('on'); $('#gift').setAttribute('aria-hidden', 'true'); giftOpen = false;
    if (r) { Sfx.claim(); Game.persist(); refresh(); if (sheetOpen) render(sheetOpen); if (owedMsg) owedToast(); else if (save.pulls === 0) nudge(); else Game.toast('Yours', payText(r) + '. Come back tomorrow for the next.', 2.8); }
  });

  /* ---------------- the tally after a run ---------------- */
  var lastDaily = false;
  function countUp(e, to, ms) { var t0 = performance.now(); (function step(t) { var k = Math.min(1, (t - t0) / ms), v = Math.round(to * (1 - Math.pow(1 - k, 3))); e.textContent = fmt(v); if (k < 1) requestAnimationFrame(step); })(t0); }
  Game.on.result = function (run, res, T) {
    var nb = T && T.beacons ? T.beacons.length : run.beaconsTotal || 0, nv = T && T.vaults ? T.vaults.length : (run.vaults || []).length, left = run.left != null ? run.left : run.timeLeft || 0, realm = D.REALMS[run.realm] || D.REALMS[0];
    var errands = run.errands || [], each = errands.length && res.errandDust ? Math.round(res.errandDust / errands.filter(function (e) { return e.done; }).length) : 0, mut = run.daily && run.mutator ? run.mutator : null;
    lastDaily = !!run.daily; Game.clearToast();                  // the tally is tall now; a toast left over from the run would sit on top of it
    var g = $('#r-grade'); g.className = 'gr ' + res.grade; g.textContent = res.grade; g.style.animation = 'none'; void g.offsetWidth; g.style.animation = '';
    $('#r-title').textContent = run.extracted ? (res.grade === 'S' ? 'Nothing left behind' : nb && run.beacons >= nb ? 'Every beacon lit' : 'Home before dark') : 'Night fell';
    $('#r-line').textContent = run.extracted ? 'Through the gate with ' + Math.max(0, Math.ceil(left)) + ' s of daylight to spare.' : 'Back by starlight, with half of what you carried.';
    var rows = [['Star-glass', run.shards, ''], ['Beacons lit', run.beacons + ' / ' + nb, run.beacons && nb ? '×' + (1 + 0.45 * Math.min(1, run.beacons / nb)).toFixed(2) : ''], ['Vaults opened', (run.vaults || []).length + ' / ' + nv, '']];
    if (run.wisps || run.rings) rows.push([[run.wisps ? 'Wisps popped' : '', run.rings ? 'Rings threaded' : ''].filter(Boolean).join(' · '), [run.wisps || '', run.rings || ''].filter(Boolean).join(' · '), '']);
    // the multipliers one by one, then the haul they make, so the total can be followed
    var asc = res.ascent ? D.ascentRule(res.ascent).pay : 1, rest = res.mul / (realm.mul * asc);
    if (realm.mul !== 1) rows.push([realm.name, '', '×' + realm.mul.toFixed(2)]);
    if (res.ascent) rows.push(['Ascent ' + res.ascent, '', '×' + asc.toFixed(2)]);
    if (Math.abs(rest - 1) > 0.004) rows.push([mut && mut.pay > 1 && res.dailyFirst ? mut.name + ', kit and boons' : 'Kit and boons', '', '×' + rest.toFixed(2)]);
    if (res.dusk > 0) rows.push(['Daylight brought home', Math.floor(left) + ' s', '+' + Math.round(res.dusk * 100) + '%']);
    if (run.flowShards > 0) rows.push(['Star-glass taken in flow', run.flowShards, 'counts ×1.5']);
    if (!run.extracted) rows.push(['Lost in the dark', '', '×0.50']);
    rows.push(['Haul', '', fmt(res.haul)]);
    if (res.dailyFirst) rows.push(['First daily home today', '', '+' + fmt(res.dailyDust)]);
    $('#r-tally').innerHTML = rows.map(function (r) { return '<div><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b><b class="dust">' + esc(r[2]) + '</b></div>'; }).join('');
    $('#r-errands').innerHTML = errands.map(function (e) { return '<div class="' + (e.done ? 'done' : '') + '"><span>' + esc(e.name) + '</span>' + (e.done && each ? '<b>' + ic('dust', 'dust') + '+' + fmt(each) + '</b>' : '') + '</div>'; }).join('');
    var notes = '';
    if (res.memory) notes += '<div class="r-mem"><small><span>Memory found</span><span>+' + res.memoryDust + '</span></small><b>' + esc(res.memory.title) + '</b><p>' + esc(res.memory.text.match(/^.*?[.!?](\s|$)/)[0]) + '</p></div>';
    else if (res.memoryDust) notes += '<div class="r-boons">An echo of a memory you already hold · <b>+' + res.memoryDust + '</b></div>';
    if (run.boons && run.boons.length) notes += '<div class="r-boons">Boons · <b>' + run.boons.map(esc).join('</b>, <b>') + '</b></div>';
    $('#r-notes').innerHTML = notes;
    countUp($('#r-dust'), res.dust, 900); countUp($('#r-glass'), res.glass, 900);
    var rk = $('#r-rank'), txt = '', got = res.rankRewards || [];
    if (res.rankTo > res.rankFrom || got.length) {
      txt = 'Rank <b>' + res.rankTo + '</b>' + (got.length ? ' · <span>' + got.map(function (p) { return esc(p.label.replace(/^A /, 'a ')); }).join('</span> · <span>') + '</span>' : '');
      res.unlocked.forEach(function (q) { txt += '<br><b>' + esc(q.name) + '</b> is open to you'; });
      if (got.some(function (p) { return p.pick; })) txt += '<br>Make your choice on the Path.';
      setTimeout(function () { Sfx.rankUp(); }, 700);
    } else { var r = D.rankOf(save.xp); txt = r.rank >= D.MAX_RANK ? 'Rank ' + r.rank : 'Rank ' + r.rank + ' · ' + fmt(r.need - r.into) + ' stardust to the next'; }
    if (res.ascentOpened) txt += '<br><b>Ascent ' + res.ascentOpened + '</b> of ' + esc(realm.name) + ' is open: less daylight, more to bring home';
    rk.innerHTML = txt;
  };
  tap($('#b-home'), function () { Sfx.uiBack(); Game.goHome(); });
  tap($('#b-again'), function () { Sfx.ui(); Game.startRun(); });   // a daily is once a day; going again is an ordinary expedition

  /* ---------------- offline ---------------- */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !/[?&]nosw/.test(location.search)) window.addEventListener('load', function () { navigator.serviceWorker.register('offline.js').catch(function () { /* the game still runs online */ }); });
})();
