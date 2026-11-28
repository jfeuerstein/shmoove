/* Shmoove — sound. No audio files: every effect and the music bed is synthesised with Web Audio.

   Graph: voice gain -> fx bus | music bed -> master gain -> compressor -> destination, plus one
   shared convolver reverb (generated impulse response) fed by per-voice sends.
   Effects are built from a few primitives: tone() is one oscillator with a pitch glide, noise() is
   filtered noise, and both share play(), a short attack and an exponential decay to silence followed
   by a scheduled stop, so nothing clicks and nothing leaks. bell() and pluck() stack a sine with
   quickly fading upper partials.
   Music is a generative bed per mode: crossfading detuned pad chords, plucked notes that random-walk
   a scale, and drifting wind. One setInterval looks 0.4 s ahead and schedules on the context clock.
   Without AudioContext, or before unlock(), every call is a no-op. Nothing here throws. */
(function (root) {
  'use strict';

  var AC = root.AudioContext || root.webkitAudioContext;
  var ctx = null, master, fx, mus, verb, noiseBuf;
  var muted = false, hidden = typeof document !== 'undefined' && !!document.hidden;
  var voices = 0, day = 0, want = 'off', bed = null, timer = null, grace = 0;
  var LEVEL = 1, D4 = 293.66, LOOK = 0.4, CAP = 24;
  var Sfx = {};

  /* Scales and chords in semitones above D. Chords are voiced from D3, melodies from D4. */
  var SETS = {
    maj: { sc: [0, 2, 4, 7, 9],  ch: [[0, 7, 16], [5, 9, 16], [-3, 4, 12], [-5, 2, 9]] },
    sus: { sc: [0, 2, 5, 7, 9],  ch: [[0, 7, 14], [5, 12, 14], [-5, 2, 12], [2, 9, 12]] },
    min: { sc: [0, 2, 3, 7, 9],  ch: [[0, 7, 15], [5, 9, 12], [-5, 2, 10], [-2, 5, 14]] },
    drk: { sc: [0, 3, 5, 7, 10], ch: [[0, 7, 15], [-4, 3, 10], [-2, 5, 12], [-7, 0, 10]] },
    lyd: { sc: [0, 4, 6, 7, 11], ch: [[-12, 0, 7, 18], [-12, 2, 9, 18], [-12, 0, 11, 16], [-12, 4, 11, 18]] }
  };
  var PENT = SETS.maj.sc;
  /* lo/hi: melody range in scale steps. g0/g1: gap between plucks. beat: quantised plucks plus a pulse. */
  var MODES = {
    home:   { set: 'maj', lo: 0, hi: 9, g0: 0.6, g1: 2.5, runs: 0.25, pl: 0.05, pad: 0.012, cut: 1400, wind: 0.12, wf: 520, rev: 0.3 },
    run:    { day: 1, lo: 0, hi: 10, beat: 0.6, dens: 0.38, pulse: 0.03, pl: 0.05, pad: 0.011, cut: 1700, wind: 0.14, wf: 600, rev: 0.3 },
    night:  { set: 'drk', lo: -3, hi: 4, g0: 1.5, g1: 3.6, runs: 0.12, pl: 0.045, pad: 0.013, cut: 650, wind: 0.19, wf: 380, rev: 0.7 },
    summon: { set: 'lyd', lo: 5, hi: 13, g0: 0.6, g1: 1.6, runs: 0.4, pl: 0.03, pad: 0.011, cut: 2200, wind: 0.07, wf: 900, rev: 0.6 }
  };

  function nop() {}
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hz(s) { return D4 * Math.pow(2, s / 12); }
  function deg(sc, i) { var n = sc.length, o = Math.floor(i / n); return sc[i - o * n] + 12 * o; }
  function gain(v, dest) { var g = ctx.createGain(); g.gain.value = v; g.connect(dest); return g; }

  /* ---------- graph ---------- */
  function build() {
    var sr = ctx.sampleRate, n = Math.floor(sr * 2.2), ir = ctx.createBuffer(2, n, sr), comp, c, i, d, k, lp;
    for (c = 0; c < 2; c++) {                       // reverb: decaying noise that gets darker along the tail
      d = ir.getChannelData(c); lp = 0;
      for (i = 0; i < n; i++) {
        k = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.4 * k);
        d[i] = i < sr * 0.012 ? 0 : lp * Math.exp(-6.5 * k);
      }
    }
    noiseBuf = ctx.createBuffer(1, Math.floor(sr * 2), sr);
    d = noiseBuf.getChannelData(0);
    for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3;
    comp.attack.value = 0.004; comp.release.value = 0.2;
    comp.connect(ctx.destination);
    master = gain(0, comp);
    fx = gain(1, master);
    mus = gain(0.4, master);                        // the bed sits well under the effects
    verb = ctx.createConvolver(); verb.buffer = ir; verb.connect(gain(0.55, master));
  }

  /* Master follows mute and page visibility. The context is suspended while silent to save battery. */
  function sync() {
    if (!ctx) return;
    var on = !muted && !hidden, p;
    master.gain.setTargetAtTime(on ? LEVEL : 0, ctx.currentTime, 0.025);
    if (on && ctx.state !== 'running') { p = ctx.resume(); grace = Date.now() + 400; }
    if (p && p.catch) p.catch(nop);
    if (!on) setTimeout(function () {
      var q;
      try { if ((muted || hidden) && ctx.state === 'running') q = ctx.suspend(); } catch (e) {}
      if (q && q.catch) q.catch(nop);
    }, 250);
  }

  /* ---------- voices ---------- */
  /* Envelope, routing and cleanup shared by every voice. src gets stopped, node is the end of its chain. */
  function play(src, node, t, v, d, o) {
    var a = o.a || 0.005, end = t + a + d, g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    node.connect(g); g.connect(o.dest || fx);
    if (o.rev) g.connect(gain(o.rev, verb));
    src.stop(end + 0.02);
    voices++;
    src.onended = function () { voices--; g.disconnect(); };
  }
  /* o: type, a (attack), to/tt (glide target and time), vib [rate, depth Hz], lp (cutoff), rev (send), dest */
  function tone(t, f, v, d, o) {
    if (voices > 90) return;
    o = o || {};
    var osc = ctx.createOscillator(), node = osc, lfo, lp;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.tt || d));
    if (o.vib) {
      lfo = ctx.createOscillator(); lfo.frequency.value = o.vib[0];
      lfo.connect(gain(o.vib[1], osc.frequency)); lfo.start(t); lfo.stop(t + (o.a || 0) + d + 0.1);
    }
    if (o.lp) { lp = ctx.createBiquadFilter(); lp.frequency.value = o.lp; osc.connect(lp); node = lp; }
    osc.start(t);
    play(osc, node, t, v, d, o);
  }
  /* o: type (filter), f, to/tt (sweep), q, a, rev */
  function noise(t, v, d, o) {
    if (voices > 90) return;
    o = o || {};
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + (o.tt || (o.a || 0) + d));
    src.connect(f); src.start(t, Math.random() * 1.5);
    play(src, f, t, v, d, o);
  }
  function bell(t, f, v, d, rev) {                  // glass bell: sine, octave, a brief high "ting"
    var o = { a: 0.003, rev: rev };
    tone(t, f, v, d, o);
    tone(t, f * 2.005, v * 0.28, d * 0.5, o);
    if (v > 0.04 && f < 2000) tone(t, f * 4.16, v * 0.09, d * 0.2, o);
  }
  function pluck(t, f, v, d, rev, dest) {           // kalimba / harp
    var o = { a: 0.004, rev: rev, dest: dest };
    tone(t, f, v, d, o);
    tone(t, f * 2, v * 0.35, d * 0.3, o);
    tone(t, f * 3, v * 0.14, d * 0.14, o);
  }
  function arp(t, semis, step, v, d, rev) {
    for (var i = 0; i < semis.length; i++) bell(t + i * step, hz(semis[i]), v, d, rev);
  }
  function swell(t, semis, v, a, d) {               // soft pad chord under a fanfare
    for (var i = 0; i < semis.length; i++) tone(t, hz(semis[i]), v, d, { type: 'triangle', lp: 1300, a: a, rev: 0.35 });
  }

  /* ---------- effects ---------- */
  function def(name, fn) {
    Sfx[name] = function (a) {
      if (!ctx || muted || hidden) return;
      if (ctx.state !== 'running' && Date.now() > grace) return;   // a stalled clock would replay these in one burst
      try { fn(ctx.currentTime + 0.005, a); } catch (e) {}
    };
  }
  function rar(r) { return clamp(Math.round(+r || 3) - 3, 0, 2); }   // rarity 3..5 -> 0..2

  def('jump', function (t) {
    tone(t, 300, 0.13, 0.16, { to: 560, tt: 0.11 });
    noise(t, 0.05, 0.13, { f: 1100, to: 2600, a: 0.02 });
  });
  def('airJump', function (t) {
    bell(t, hz(19), 0.11, 0.25, 0.2); bell(t + 0.055, hz(26), 0.09, 0.3, 0.25);
    noise(t, 0.035, 0.16, { f: 2500, to: 5000, a: 0.02 });
  });
  def('kick', function (t) {
    noise(t, 0.2, 0.05, { f: 850, q: 2, a: 0.002 });
    tone(t, 230, 0.16, 0.07, { to: 120, type: 'triangle' });
    tone(t + 0.03, 520, 0.09, 0.13, { to: 1150, tt: 0.1 });
  });
  def('land', function (t, v) {
    var k = clamp(((+v || 0) - 3) / 20, 0, 1), a = 0.02 + 0.16 * k * k;
    tone(t, 220, a, 0.16, { to: 95 });
    tone(t, 440, a * 0.7, 0.11, { to: 190, type: 'triangle' });
    noise(t, a * 2.5, 0.07 + 0.1 * k, { type: 'lowpass', f: 700 + 900 * k, a: 0.003 });
  });
  def('spring', function (t) {
    tone(t, 210, 0.17, 0.42, { type: 'triangle', to: 760, tt: 0.3, vib: [26, 45], lp: 2400 });
    tone(t, 420, 0.06, 0.3, { to: 1520, tt: 0.3 });
    bell(t + 0.12, hz(24), 0.05, 0.3, 0.3); bell(t + 0.19, hz(31), 0.04, 0.35, 0.3);
  });
  def('dive', function (t) {
    noise(t, 0.17, 0.26, { f: 2600, to: 450, a: 0.03, q: 1.2 });
    tone(t, 760, 0.07, 0.22, { to: 240, a: 0.02 });
  });
  def('stomp', function (t) {
    tone(t, 190, 0.22, 0.32, { to: 55 });
    tone(t, 380, 0.17, 0.22, { to: 120, type: 'triangle' });
    noise(t, 0.38, 0.18, { type: 'lowpass', f: 1500, to: 350, a: 0.003 });
  });
  def('glide', function (t) {
    noise(t, 0.16, 0.4, { f: 600, to: 1300, a: 0.16, q: 0.7 });
    noise(t, 0.05, 0.3, { f: 2800, to: 3600, a: 0.2, q: 0.6 });
  });
  def('mantle', function (t) {
    noise(t, 0.2, 0.07, { f: 1500, to: 900, q: 1.4, a: 0.012 });
    noise(t + 0.06, 0.12, 0.06, { f: 1000, q: 1.4, a: 0.01 });
  });
  def('step', function (t) {
    if (voices > CAP) return;
    var p = rnd(0.85, 1.2);
    noise(t, 0.13, 0.04, { f: 700 * p, q: 1.2, a: 0.003 });
    tone(t, 300 * p, 0.018, 0.045, { to: 170 * p });
  });
  def('glass', function (t, n) {                    // climbs D pentatonic from A4 to F#7
    if (voices > CAP) return;
    var i = clamp(Math.round(+n || 0), 0, 14), f = hz(deg(PENT, i + 3));
    bell(t, f, 0.15 - 0.003 * i, 0.3, 0.18);
    if (i === 14) { bell(t + 0.06, hz(43), 0.035, 0.2, 0.3); bell(t + 0.12, f, 0.03, 0.25, 0.3); }
  });
  def('beacon', function (t) {
    noise(t, 0.16, 0.5, { type: 'lowpass', f: 250, to: 1500, tt: 0.3, a: 0.22 });
    tone(t, 85, 0.25, 0.5, { to: 170, tt: 0.3, a: 0.18 });
    tone(t, 170, 0.1, 0.45, { to: 300, tt: 0.3, a: 0.18, type: 'triangle' });
    arp(t + 0.08, [0, 7, 12, 16], 0.2, 0.13, 1.3, 0.45);
  });
  def('vault', function (t) {
    tone(t, 95, 0.12, 0.2, { type: 'sawtooth', to: 62, vib: [38, 12], lp: 900, a: 0.03 });
    tone(t + 0.12, 160, 0.3, 0.2, { to: 70 });
    noise(t + 0.12, 0.2, 0.1, { type: 'lowpass', f: 700, a: 0.003 });
    for (var i = 0; i < 9; i++) bell(t + 0.28 + i * 0.055, hz(deg(PENT, 5 + i)), 0.07, 0.4, 0.3);
  });
  def('fall', function (t) {
    tone(t, 620, 0.1, 0.75, { to: 130, a: 0.05 });
    noise(t, 0.13, 0.7, { f: 2000, to: 320, a: 0.12 });
    noise(t + 0.7, 0.4, 0.45, { type: 'lowpass', f: 900, to: 250, a: 0.04 });
    tone(t + 0.7, 200, 0.12, 0.3, { to: 90, a: 0.03 });
  });
  def('respawn', function (t) {
    tone(t, 440, 0.06, 0.4, { to: 880, vib: [11, 12], a: 0.05 });
    arp(t + 0.05, [7, 12, 19], 0.07, 0.07, 0.4, 0.35);
  });
  def('tick', function (t) {
    tone(t, 220, 0.15, 0.4, { rev: 0.15 }); tone(t, 440, 0.09, 0.25); tone(t, 607, 0.04, 0.12);
  });
  def('extract', function (t) {
    swell(t, [-12, -5, 0, 4], 0.035, 0.5, 1);
    arp(t, [7, 12, 16, 19], 0.13, 0.12, 0.7, 0.4);
    arp(t + 0.56, [12, 16, 19, 24], 0.015, 0.11, 1, 0.5);
  });
  def('nightfall', function (t) {
    swell(t, [-12, -5, 3], 0.035, 0.4, 1.2);
    arp(t, [7, 3, 2, 0], 0.3, 0.11, 0.8, 0.6);
  });
  def('ui', function (t) { pluck(t, hz(19), 0.08, 0.12); noise(t, 0.025, 0.02, { f: 3000, a: 0.002 }); });
  def('uiBack', function (t) { pluck(t, hz(12), 0.08, 0.14); noise(t, 0.025, 0.02, { f: 2200, a: 0.002 }); });
  def('equip', function (t) {
    noise(t, 0.12, 0.035, { f: 1300, q: 1.5, a: 0.002 });
    tone(t, 240, 0.16, 0.1, { to: 150 });
    bell(t + 0.04, hz(12), 0.1, 0.35, 0.2); bell(t + 0.04, hz(19), 0.07, 0.35, 0.2);
  });
  def('levelUp', function (t) {
    arp(t, [12, 16, 19], 0.09, 0.11, 0.45, 0.35);
    noise(t + 0.18, 0.02, 0.35, { type: 'highpass', f: 6000, a: 0.05 });
  });
  def('claim', function (t) { bell(t, hz(21), 0.11, 0.2, 0.2); bell(t + 0.075, hz(26), 0.12, 0.45, 0.25); });
  def('deny', function (t) {
    for (var i = 0; i < 2; i++) {
      tone(t + i * 0.13, 240, 0.17, 0.1, { to: 160 });
      tone(t + i * 0.13, 480, 0.08, 0.08, { to: 320, type: 'triangle' });
    }
  });
  def('rankUp', function (t) {
    var seq = [[0, 7], [0.15, 12], [0.27, 12], [0.42, 16], [0.42, 19], [0.44, 24]], i, d;
    swell(t, [-12, 0, 7], 0.04, 0.25, 1.1);
    for (i = 0; i < seq.length; i++) {
      d = i < 3 ? 0.3 : 1.1;
      bell(t + seq[i][0], hz(seq[i][1]), 0.1, d, 0.4);
      tone(t + seq[i][0], hz(seq[i][1] - 12), 0.05, d, { type: 'triangle', lp: 1600, a: 0.02 });
    }
  });

  /* summon: the star falls for about 1.3 s, lands, then the card is revealed */
  def('starFall', function (t, r) {
    var k = rar(r);
    tone(t, 2300, 0.05 + 0.01 * k, 0.7, { to: 520, tt: 1.3, a: 0.6, vib: [9 + 2 * k, 30], rev: 0.4 });
    noise(t, 0.06 + 0.02 * k, 0.6, { f: 5200, to: 800, tt: 1.3, a: 0.7, q: 1.2, rev: 0.3 });
    if (k > 0) {
      tone(t, 3450, 0.025, 0.7, { to: 780, tt: 1.3, a: 0.6, vib: [13, 40], rev: 0.4 });
      tone(t, 82, 0.05 * k, 0.3, { to: 123, tt: 1.3, a: 1, type: 'triangle', lp: 600 });
      tone(t, 164, 0.04 * k, 0.3, { to: 246, tt: 1.3, a: 1 });
      tone(t, 328, 0.02 * k, 0.3, { to: 492, tt: 1.3, a: 1 });
    }
    if (k > 1) tone(t, 4600, 0.014, 0.7, { to: 1040, tt: 1.3, a: 0.6, vib: [17, 60], rev: 0.5 });
  });
  def('starLand', function (t, r) {
    var k = rar(r), i;
    noise(t, 0.08 + 0.05 * k, 0.25 + 0.2 * k, { f: 3000, to: 900, a: 0.004, rev: 0.4 });
    if (k === 0) { arp(t, [12, 16, 19, 24], 0.025, 0.09, 0.9, 0.5); return; }
    tone(t, 150, 0.16 * k, 0.45 * k, { to: 50 });
    tone(t, 300, 0.09 * k, 0.3 * k, { to: 100, type: 'triangle' });
    if (k === 1) { arp(t, [0, 7, 12, 16, 18, 23], 0.03, 0.08, 1.5, 0.6); return; }
    noise(t, 0.25, 0.5, { type: 'lowpass', f: 1200, to: 250, a: 0.004 });
    arp(t, [-12, 0, 7, 12, 16, 19, 24, 28, 31, 36], 0.03, 0.075, 2.5, 0.7);
    swell(t, [-12, 0, 7, 16], 0.03, 0.3, 2.2);
    for (i = 0; i < 12; i++) bell(t + rnd(0.3, 2.1), hz(deg(PENT, 10 + (Math.random() * 8 | 0))), 0.03, 0.5, 0.6);
    noise(t, 0.03, 2, { type: 'highpass', f: 5000, a: 0.3, rev: 0.5 });
  });
  def('reveal', function (t, r) {
    var k = rar(r);
    if (k === 0) arp(t, [12, 19], 0.09, 0.1, 0.5, 0.3);
    else if (k === 1) arp(t, [12, 16, 18, 23], 0.08, 0.09, 0.7, 0.45);
    else {
      swell(t, [-12, 0, 7], 0.03, 0.3, 1.2);
      arp(t, [0, 7, 12, 16, 19, 24], 0.07, 0.1, 1, 0.5);
      arp(t + 0.5, [31, 36], 0.08, 0.05, 0.6, 0.6);
    }
  });

  /* ---------- music ---------- */
  function padChord(b, notes, t, len, dk, att) {
    var m = b.m, cut = m.cut * (1 - 0.55 * dk), end = t + len + 5;
    var lp = ctx.createBiquadFilter(), g = ctx.createGain(), i, j, o;
    lp.Q.value = 0.4;
    lp.frequency.setValueAtTime(cut * 0.55, t);
    lp.frequency.linearRampToValueAtTime(cut, t + len * 0.6);
    lp.frequency.linearRampToValueAtTime(cut * 0.6, end);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(m.pad, t + att);
    g.gain.setValueAtTime(m.pad, t + len);
    g.gain.linearRampToValueAtTime(0.0001, end);  // the next chord fades in underneath
    lp.connect(g); g.connect(b.out);
    for (i = 0; i < notes.length; i++) for (j = 0; j < 2; j++) {
      o = ctx.createOscillator(); o.type = j ? 'sine' : 'triangle';
      o.frequency.value = hz(notes[i] - 12); o.detune.value = (j ? 1 : -1) * rnd(3, 8);
      o.connect(lp); o.start(t); o.stop(end + 0.05); b.oscs.push(o);
    }
    o.onended = function () { g.disconnect(); };
    b.oscs = b.oscs.slice(-24);
  }
  function melody(b, t, dk) {
    var m = b.m, lo = m.lo - Math.round(2 * dk), hi = m.hi - Math.round(4 * dk), r = Math.random(), s;
    s = [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0];                 // mostly stepwise,
    if (r < 0.3) s = b.idx > (lo + hi) / 2 ? -1 : 1;                  // drifting back to mid range,
    b.idx = clamp(r > 0.87 ? Math.round(rnd(lo, hi)) : b.idx + s, lo, hi);   // with the odd leap
    pluck(t, hz(deg(b.set.sc, b.idx)), m.pl * rnd(0.55, 1), 1.4, 0, b.out);
  }
  function tick() {
    var b = bed, m, now, hor, dk, set, n, i, t, len;
    if (!ctx || !b || muted || hidden) return;
    try {
      m = b.m; now = ctx.currentTime; hor = now + LOOK; dk = m.day ? day : 0;
      if (b.tPad < now) b.tPad = now + 0.05;        // timers stalled: carry on from here, no catch-up burst
      if (b.tNote < now) b.tNote = now + 0.05;
      if (m.day && Math.abs(dk - b.dk) > 0.01) { b.dk = dk; b.lp.frequency.setTargetAtTime(7000 - 5400 * dk, now, 0.8); }
      if (now >= b.tWind) {
        b.wf.frequency.setTargetAtTime(m.wf * rnd(0.6, 1.7), now, 2.5);
        b.wg.gain.setTargetAtTime(m.wind * rnd(0.35, 1) * (1 + 0.6 * dk), now, 2);
        b.tWind = now + rnd(2, 5);
      }
      while (b.tPad < hor) {                        // chords: day slides run from major through suspended to dorian
        set = SETS[m.set || (dk < 0.35 ? 'maj' : dk < 0.7 ? 'sus' : 'min')];
        n = set.ch.length;
        b.ci = b.set !== set ? 0 : (b.ci + 1 + (Math.random() * (n - 1) | 0)) % n;
        len = rnd(8, 12);
        padChord(b, set.ch[b.ci], b.tPad, len, dk, b.set ? 3.5 : 1.5);
        b.set = set; b.tPad += len;
      }
      while (b.tNote < hor) {
        t = b.tNote;
        if (m.beat) {                               // run: eighth-note grid with a soft pulse on the beat
          if (b.k % 2 === 0) pluck(t, hz(b.set.ch[b.ci][(b.k >> 1) % 4 === 3 ? 1 : 0]), m.pulse * (1 - 0.5 * dk), 0.5, 0, b.out);
          if (Math.random() < m.dens * (1 - 0.55 * dk) * (b.k % 2 ? 0.7 : 1.2)) melody(b, t, dk);
          b.tNote += m.beat / 2;
        } else {                                    // free time, with the odd little run of notes
          n = Math.random() < m.runs ? 2 + (Math.random() * 2 | 0) : 1;
          for (i = 0; i < n; i++) melody(b, t + i * 0.16, dk);
          b.tNote += rnd(m.g0, m.g1);
        }
        b.k++;
      }
    } catch (e) {}
  }
  function setBed() {
    var old = bed, m = MODES[want], t, b, w, i;
    if (!ctx || (old ? old.name : 'off') === want) return;
    t = ctx.currentTime;
    if (old) {                                      // fade the old bed and cut its sources short
      old.out.gain.setTargetAtTime(0, t, 0.7);
      old.oscs.push(old.wind);
      for (i = 0; i < old.oscs.length; i++) try { old.oscs[i].stop(t + 4); } catch (e) {}
    }
    bed = null;
    if (!m) { clearInterval(timer); timer = null; return; }
    b = bed = { name: want, m: m, oscs: [], set: null, ci: 0, k: 0, dk: -1,
                idx: (m.lo + m.hi) >> 1, tPad: t + 0.05, tNote: t + 1.5, tWind: 0 };
    b.lp = ctx.createBiquadFilter(); b.lp.frequency.value = 7000; b.lp.Q.value = 0.3; b.lp.connect(mus);
    b.out = gain(0, b.lp); b.out.gain.setTargetAtTime(1, t, 0.6);
    b.out.connect(gain(m.rev, verb));
    w = b.wind = ctx.createBufferSource(); w.buffer = noiseBuf; w.loop = true;
    b.wf = ctx.createBiquadFilter(); b.wf.type = 'bandpass'; b.wf.frequency.value = m.wf; b.wf.Q.value = 0.7;
    b.wg = gain(0, b.out); w.connect(b.wf); b.wf.connect(b.wg); w.start(t);
    if (!timer) timer = setInterval(tick, 130);
    tick();
  }

  /* ---------- api ---------- */
  Sfx.unlock = function () {
    if (!AC) return;
    try {
      if (!ctx) { ctx = new AC(); build(); }
      sync(); setBed();
    } catch (e) { if (!verb) { ctx = null; AC = null; } }      // could not build the graph: stay silent
  };
  Sfx.setMuted = function (b) { muted = !!b; try { sync(); } catch (e) {} };
  Object.defineProperty(Sfx, 'muted', { enumerable: true, get: function () { return muted; }, set: Sfx.setMuted });
  Sfx.music = function (mode) {
    if (mode !== 'off' && !MODES.hasOwnProperty(mode)) return;
    want = mode;
    try { setBed(); } catch (e) {}
  };
  Sfx.setDay = function (f) { day = clamp(+f || 0, 0, 1); };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      hidden = !!document.hidden;
      try { sync(); } catch (e) {}
    });
  }

  root.Sfx = Sfx;
})(typeof window !== 'undefined' ? window : this);
