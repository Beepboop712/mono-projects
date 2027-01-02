/* Everything drawn in HTML over the 3D view: vitals, scales, prompts, the tool bench,
   the number tags that float over planks, the journal, the worked examples, and sound effects.
   (The background music has a file of its own, music.js.) */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp;
  var ui = H.ui = {};
  var $ = function (id) { return document.getElementById(id); };
  var vw = 1, vh = 1, sayTimer = 0, promptText = null, dream = null, objective = '', nestHtml = null;

  /* ---------- sound: a tiny synth, no audio files ---------- */
  var sfx = H.sfx = {
    ctx: null, on: true,
    init: function () {
      if (sfx.ctx) { if (sfx.ctx.state === 'suspended') sfx.ctx.resume().catch(function () {}); return; }
      try {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        sfx.ctx = new AC();
        sfx.out = sfx.ctx.createGain(); sfx.out.gain.value = 0.5; sfx.out.connect(sfx.ctx.destination);
        if (H.music) H.music.attach(sfx.ctx);              // the music plays on the same audio context
      } catch (e) { sfx.ctx = null; }
    },
    tone: function (f0, f1, dur, type, vol, delay) {
      var c = sfx.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(sfx.out); o.start(t); o.stop(t + dur + 0.03);
    },
    noise: function (dur, vol, cutoff, delay) {
      var c = sfx.ctx, t = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), i;
      for (i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = buf; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(sfx.out); s.start(t);
    },
    play: function (name) {
      if (!sfx.on || !sfx.ctx || sfx.ctx.state !== 'running') return;
      try {
        var T = sfx.tone, N = sfx.noise;
        if (name === 'pick') T(620, 880, 0.08, 'triangle', 0.18);
        else if (name === 'jump') T(300, 470, 0.12, 'sine', 0.14);
        else if (name === 'land') N(0.1, 0.18, 500);
        else if (name === 'spark') { T(1180, 1580, 0.09, 'sine', 0.16); T(1580, 2100, 0.1, 'sine', 0.12, 0.07); }
        else if (name === 'cut') { N(0.16, 0.3, 3200); T(1400, 500, 0.14, 'sawtooth', 0.08); }
        else if (name === 'fuse') { T(520, 520, 0.1, 'triangle', 0.16); T(780, 780, 0.16, 'triangle', 0.16, 0.09); }
        else if (name === 'thunk') { T(130, 70, 0.16, 'sine', 0.4); N(0.08, 0.2, 700); }
        else if (name === 'good') [523, 659, 784, 1047].forEach(function (f, i) { T(f, f, 0.2, 'triangle', 0.15, 0.1 + i * 0.09); });
        else if (name === 'medal') [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { T(f, f, 0.3, 'triangle', 0.15, i * 0.11); });
        else if (name === 'no') { T(392, 392, 0.09, 'triangle', 0.13); T(311, 311, 0.15, 'triangle', 0.12, 0.1); }      // two soft falling notes for "that does not fit"; the low buzz used before sounded rude to children
        else if (name === 'splash') N(0.45, 0.4, 1500);
        else if (name === 'sizzle') { N(0.55, 0.3, 5200); T(240, 90, 0.4, 'sawtooth', 0.05); }
        else if (name === 'coin') { T(988, 988, 0.08, 'triangle', 0.14); T(1319, 1319, 0.24, 'triangle', 0.14, 0.07); }
        else if (name === 'bell') { T(1568, 1568, 0.35, 'sine', 0.045); T(3136, 3136, 0.18, 'sine', 0.018); }
        else if (name === 'moth') { T(1319, 1568, 0.1, 'sine', 0.09); T(1568, 2093, 0.16, 'sine', 0.09, 0.09); }
        else if (name === 'whoosh') N(0.4, 0.14, 900);
        else if (name === 'rumble') N(0.9, 0.38, 170);
        else if (name === 'crack') { N(0.07, 0.3, 4000); N(0.07, 0.3, 4000, 0.16); }
        else if (name === 'chirp') { T(900, 1500, 0.09, 'square', 0.07); T(1500, 1050, 0.12, 'square', 0.07, 0.1); }
        else if (name === 'sight') { T(880, 880, 0.5, 'sine', 0.1); T(1320, 1320, 0.5, 'sine', 0.08, 0.06); T(1760, 1760, 0.5, 'sine', 0.05, 0.12); }
        else if (name === 'roar') { T(110, 52, 1.7, 'sawtooth', 0.26); N(1.7, 0.42, 380); }
      } catch (e) { /* sound is never worth a crash */ }
    }
  };

  /* ---------- small pieces of HUD ---------- */
  ui.say = function (who, text, secs) {
    $('say-who').textContent = who;
    $('say-text').textContent = text;
    $('say').hidden = false;
    sayTimer = secs || 5;
  };
  ui.hush = function () { $('say').hidden = true; sayTimer = 0; };
  ui.quiet = function () { return sayTimer <= 0; };          // nobody is speaking just now

  ui.prompt = function (label) {
    if (label === promptText) return;
    promptText = label;
    var el = $('prompt');
    if (!label) { el.hidden = true; return; }
    el.innerHTML = (H.touch ? '' : '<kbd>E</kbd>') + H.escapeHTML(label);
    el.hidden = false;
  };

  ui.setObjective = function (text) { objective = text; $('objective').textContent = text; };
  /* Make the speaker and the note show whether sound effects and music are on. */
  ui.syncAudio = function () {
    $('btn-sound').setAttribute('aria-pressed', String(sfx.on));
    $('btn-sound').title = 'Sound effects: ' + (sfx.on ? 'on' : 'off');
    $('btn-music').setAttribute('aria-pressed', String(H.music.on));
    $('btn-music').title = 'Music: ' + (H.music.on ? 'on' : 'off');
  };
  ui.setName = function (name) { $('hud-name').textContent = name; };
  ui.fade = function (on) { $('fade').classList.toggle('on', !!on); };

  ui.renderScales = function () {
    var html = '', isle = H.isleNow || 0;
    H.densOn(isle, 'den').forEach(function (den) {
      var m = H.state.dens[den.id].medal;
      html += '<li class="' + (m || '') + '" title="' + H.escapeHTML(den.skill + (m ? ': ' + m : ': not earned yet')) + '"></li>';
    });
    $('hud-scales').innerHTML = html;
    $('hud-scales').setAttribute('aria-label', 'Scales earned on ' + H.W.ISLES[isle].name);
  };

  ui.modeChanged = function (mode) {
    var play = mode === 'play';
    if (!play) ui.prompt(null);
    $('touch').hidden = !(H.touch && play);
    if (!play) $('guide').hidden = true;
    $('map').hidden = !play;
  };

  /* ---------- the map in the corner ----------
     One long picture of all the isles is painted once. The corner shows a square window of it,
     which slides across a strait as the child walks a black road. */
  var MAP = 72, SPAN = 250, PX = MAP / SPAN, mapW = 0, mapX0 = 0, mapBase = null, mapOff = 0, mapT = 0, mapTop = -1, uiClock = 0;
  var mapL = { x: 0, z: 0 };
  function mapX(x) { return Math.round((x - mapX0) * PX - 0.5) - mapOff; }
  function mapZ(z) { return Math.round((z + SPAN / 2) * PX - 0.5); }
  function buildMap() {
    var W = H.W, xs = W.ISLES.map(function (I) { return I.cx; }), west = Math.min.apply(null, xs), far = Math.max.apply(null, xs);
    mapX0 = west - SPAN / 2;                    // the picture's left edge, in the world
    mapW = Math.ceil((far - west + SPAN) * PX);
    var ctx = $('map').getContext('2d'), img = ctx.createImageData(mapW, MAP), i, j, k = 0, x, z, h, c, P;
    var deep = [21, 58, 94], sea = [47, 143, 208], lava = [255, 128, 44], ice = [190, 222, 238];
    var PAL = [
      { sand: [242, 224, 166], path: [220, 194, 148], rock: [125, 117, 109], ground: [[134, 204, 94], [79, 154, 76], [163, 185, 107], [155, 216, 109], [211, 188, 88]] },
      { sand: [110, 101, 114], path: [196, 186, 184], rock: [66, 58, 70], ground: [[131, 125, 137], [146, 96, 80], [86, 78, 108], [171, 161, 95], [104, 99, 97]] },
      { sand: [203, 191, 150], path: [176, 158, 118], rock: [107, 120, 104], ground: [[98, 156, 86], [52, 114, 74], [46, 98, 80], [68, 122, 101], [82, 135, 68]] },
      { sand: [238, 220, 176], path: [244, 232, 204], rock: [176, 104, 76], ground: [[224, 178, 102], [217, 154, 91], [207, 143, 106], [230, 194, 122], [212, 160, 85]] },
      { sand: [226, 216, 170], path: [196, 164, 118], rock: [102, 117, 106], ground: [[84, 172, 84], [52, 148, 90], [44, 136, 104], [96, 182, 72], [60, 154, 98]] },
      { sand: [233, 240, 243], path: [168, 184, 197], rock: [120, 134, 148], ground: [[241, 245, 247], [224, 235, 243], [212, 226, 219], [229, 227, 242], [242, 238, 224]] },
      { sand: [244, 234, 204], path: [176, 150, 112], rock: [150, 144, 132], ground: [[222, 213, 166], [200, 203, 142], [184, 198, 140], [218, 207, 162], [203, 196, 147]] },
      /* Patchwork Downs is painted field by field, as the ground itself is: a colour for each crop, and one for the margins between. */
      { sand: [240, 234, 212], path: [250, 246, 232], rock: [236, 232, 220], margin: [76, 138, 76], ground: [[140, 200, 100], [232, 208, 110], [178, 152, 222], [222, 140, 156], [100, 180, 104], [136, 180, 232], [190, 150, 108]] },
      /* Cairn Moor is painted in drifts, as the ground itself is: heather, moor grass, bracken, bare peat and moss. */
      { sand: [220, 214, 200], path: [226, 220, 206], rock: [150, 152, 162], ground: [[146, 108, 146], [186, 172, 110], [172, 116, 68], [96, 76, 66], [100, 144, 82]] }
    ];
    for (j = 0; j < MAP; j++) for (i = 0; i < mapW; i++) {
      x = (i + 0.5) / PX + mapX0; z = (j + 0.5) / PX - SPAN / 2; h = W.groundAt(x, z); P = PAL[W.isleOf(x)];
      if (W.lavaAt(x, z) && h < W.LAVA_Y) c = lava;
      else if (h < 0.14 && W.ISLES[W.isleOf(x)].frost && W.isleDist(x, z) < 98) c = ice;      // Frostfell's frozen lagoon and channels
      else if (h < -2) c = deep; else if (h < 0) c = sea;
      else if (h < 1.2 || (W.isleDist(x, z) > 94 && h < 2.9)) c = P.sand;
      else if (W.gradAt(x, z).mag > 1.1) c = P.rock;
      else if (W.onPath(x, z)) c = P.path;
      else if (W.ISLES[W.isleOf(x)].downs) { W.toLocal(W.isleOf(x), x, z, mapL); h = W.patchOf(mapL.x, mapL.z); c = h < 0 ? P.margin : P.ground[h]; }
      else if (W.ISLES[W.isleOf(x)].moor) { W.toLocal(W.isleOf(x), x, z, mapL); c = P.ground[W.heathOf(mapL.x, mapL.z)]; }
      else c = P.ground[W.sectorOf(x, z)];
      img.data[k++] = c[0]; img.data[k++] = c[1]; img.data[k++] = c[2]; img.data[k++] = 255;
    }
    mapBase = img;
  }
  function mapDot(ctx, x, z, colour) {
    var mx = mapX(x), mz = mapZ(z);
    ctx.fillStyle = '#101826'; ctx.fillRect(mx - 2, mz - 2, 5, 5);
    ctx.fillStyle = colour; ctx.fillRect(mx - 1, mz - 1, 3, 3);
  }
  /* A village: a little house with a red roof. */
  function mapHouse(ctx, x, z) {
    var mx = mapX(x), mz = mapZ(z);
    ctx.fillStyle = '#101826'; ctx.fillRect(mx - 3, mz - 3, 7, 6); ctx.fillRect(mx - 1, mz - 4, 3, 1);
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(mx - 2, mz - 1, 5, 3);
    ctx.fillStyle = '#e0563a'; ctx.fillRect(mx - 2, mz - 2, 5, 1); ctx.fillRect(mx - 1, mz - 3, 3, 1);
  }
  function drawMap() {
    var ctx = $('map').getContext('2d'), st = H.state, p = H.player, W = H.W, blink = Math.floor(uiClock * 3) % 2 === 0, u;
    /* The window is centred on the isle the child is on, and slides while a strait is being crossed. */
    var row = W.ROW, mid = row[0].cx, k;
    for (k = 1; k < row.length; k++) mid += clamp((p.x - (row[k - 1].cx + 110)) / 80, 0, 1) * (row[k].cx - row[k - 1].cx);
    mapOff = Math.round((mid - SPAN / 2 - mapX0) * PX);
    ctx.fillStyle = '#153a5e'; ctx.fillRect(0, 0, MAP, MAP);
    ctx.putImageData(mapBase, -mapOff, 0);
    ctx.fillStyle = '#2b2630';
    H.roads.forEach(function (road) {
      if (road.up) for (u = road.A.x; u <= road.B.x; u += 1.5) ctx.fillRect(mapX(u), mapZ(road.A.z), 1, 1);
    });
    ctx.fillStyle = '#d9d0bd';
    H.bridges.forEach(function (b) {
      for (u = 0; u <= b.L; u += 1.5) ctx.fillRect(mapX(b.A.x + b.dir.x * u), mapZ(b.A.z + b.dir.z * u), 1, 1);
    });
    W.GREENS.forEach(function (g) { mapHouse(ctx, g.x, g.z); });
    H.DENS.forEach(function (den) {
      var done = !!st.dens[den.id].medal, elder = den.kind === 'elder';
      if (H.guideTarget && H.guideTarget.den === den && !blink) return;          // the one to head for blinks
      mapDot(ctx, den.at.x, den.at.z, done ? '#ffd24a' : (elder ? '#cf86d8' : '#72f0e0'));
    });
    mapDot(ctx, p.x, p.z, blink ? '#ffffff' : '#ff8a3d');
  }

  /* ---------- number tags that follow things in the 3D view ---------- */
  var pv = new THREE.Vector3(), pOut = { x: 0, y: 0, ok: true };
  ui.project = function (v) {
    pv.copy(v).project(H.camera);
    pOut.ok = pv.z > -1 && pv.z < 1;
    pOut.x = (pv.x * 0.5 + 0.5) * vw; pOut.y = (-pv.y * 0.5 + 0.5) * vh;
    return pOut;
  };
  ui.makeTag = function (cls) {
    var el = document.createElement('div');
    el.className = 'tag ' + cls; el.style.display = 'none';
    $('tags').appendChild(el);
    return el;
  };
  ui.removeTag = function (el) { if (el && el.parentNode) el.parentNode.removeChild(el); };
  ui.placeTag = function (el, v, show) {
    var p = ui.project(v);
    if (!show || !p.ok) { el.style.display = 'none'; return; }
    el.style.display = 'flex';
    el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px) translate(-50%,-100%)';
  };

  /* Place several tags at once, each over its own point in the world, and nudge apart any two that would lie on top
     of each other: on a small screen the numbers carved at two corners of a triangle can land in the same place.
     list: [{ el, at }]. Each tag is moved as little as it takes, up or down before sideways. */
  var spread = [], spreadN = 0;
  ui.placeTags = function (list) {
    var n = list.length, i, j, a, b, p, ox, oy, s, pass, measure = spreadN++ % 20 === 0;
    for (i = 0; i < n; i++) {
      p = ui.project(list[i].at);
      a = spread[i] || (spread[i] = { w: 44, h: 26 });
      if (a.el !== list[i].el || measure) { a.el = list[i].el; a.w = a.el.offsetWidth || a.w; a.h = a.el.offsetHeight || a.h; }
      a.ok = p.ok; a.x = p.x; a.y = p.y - a.h / 2;             // the middle of the tag: it hangs above its point
    }
    for (pass = 0; pass < 4; pass++) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
      a = spread[i]; b = spread[j];
      if (!a.ok || !b.ok) continue;
      ox = (a.w + b.w) / 2 + 4 - Math.abs(b.x - a.x); oy = (a.h + b.h) / 2 + 3 - Math.abs(b.y - a.y);
      if (ox <= 0 || oy <= 0) continue;
      if (oy <= ox) { s = b.y >= a.y ? 1 : -1; a.y -= s * oy / 2; b.y += s * oy / 2; }
      else { s = b.x >= a.x ? 1 : -1; a.x -= s * ox / 2; b.x += s * ox / 2; }
    }
    for (i = 0; i < n; i++) {
      a = spread[i];
      if (!a.ok) { a.el.style.display = 'none'; continue; }
      a.el.style.display = 'flex';
      a.el.style.transform = 'translate(' + a.x.toFixed(1) + 'px,' + (a.y + a.h / 2).toFixed(1) + 'px) translate(-50%,-100%)';
    }
  };

  /* ---------- the math level: five buttons, on the title screen (for a new egg) and in the journal ---------- */
  ui.levelPick = 1;
  function levelButtons(chosen) {
    var html = '', i;
    for (i = 0; i < H.LEVELS; i++) {
      html += '<button class="tool lvl" type="button" role="radio" data-level="' + i + '" aria-checked="' + (i === chosen) + '" aria-label="Level ' + (i + 1) + ', ' + H.LEVEL_AGES[i] + '">' + (i + 1) + '</button>';
    }
    return html;
  }
  ui.renderLevels = function () {
    $('level-pick').innerHTML = levelButtons(ui.levelPick);
    $('level-pick-hint').textContent = 'Level ' + (ui.levelPick + 1) + ' is ' + H.LEVEL_AGES[ui.levelPick] + '. It can be changed later in the journal.';
    if (!H.state) return;
    $('level-set').innerHTML = levelButtons(H.state.math);
    $('level-set-hint').textContent = 'Level ' + (H.state.math + 1) + ' is ' + H.LEVEL_AGES[H.state.math] + '.';
  };

  /* ---------- saving: who is playing, a line on the title screen, and a paragraph for grown-ups ---------- */
  ui.renderSave = function () {
    var w = H.saveWords(), who = H.nestList(), html = '';
    $('save-status').textContent = w.title;
    $('save-note').textContent = w.journal;
    $('btn-start').disabled = H.cloud.waiting();           // a short wait, so that a saved game is not missed
    $('btn-back').hidden = !w.kept;
    $('btn-fresh').hidden = !H.state.started || who.egg;   // with room for another nest, a new egg is a button of its own
    who.list.forEach(function (n) {
      html += '<button class="chip nest" type="button" role="radio" data-nest="' + H.escapeHTML(n.id) + '" aria-checked="' + n.on + '"><b>' +
        H.escapeHTML(n.name) + '</b><small>' + n.scales + (n.scales === 1 ? ' scale' : ' scales') + '</small></button>';
    });
    if (who.egg) html += '<button class="chip nest" type="button" role="radio" data-nest="new" aria-checked="' + who.eggOn + '"><b>New egg</b><small>a new game</small></button>';
    if (html !== nestHtml) { nestHtml = html; $('nest-pick').innerHTML = html; }
    $('title-nests').hidden = !who.list.length;            // a first visit has nobody to choose between
    $('title').classList.toggle('returning', who.list.length > 0);      // and families who have played before need no introduction
  };

  /* ---------- the tool bench shown inside a den ---------- */
  ui.showBench = function (on) { $('bench').hidden = !on; };
  ui.benchSetup = function (o) {
    $('bench-title').textContent = o.title;
    $('bench-step').textContent = o.step + (H.replay.playing() < 0 ? '' : H.replay.note(H.replay.playing()));      // a den being played again says so, and at which level
    $('bridge-tools').hidden = !!(o.ring || o.court || o.weigh || o.leap || o.sow || o.stack); $('ring-tools').hidden = !o.ring; $('court-tools').hidden = !o.court; $('weigh-tools').hidden = !o.weigh; $('leap-tools').hidden = !o.leap; $('sow-tools').hidden = !o.sow; $('stack-tools').hidden = !o.stack;
    $('btn-all').hidden = !!(o.ring || o.court || o.weigh || o.leap || o.sow || o.stack);
    ui.hintName = o.name;
    $('bench-rune').classList.remove('plain');
    if (o.stack) {                               // a row of cairns: a button for the spare pile and one for each cairn, number tiles for an answer, and a way to say the work is done
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Stack tools');
      var places = o.pile ? '<button class="tool cut tile place pile" type="button" data-place="-1" aria-pressed="false">Spare pile <b></b></button>' : '', pi;
      for (pi = 0; pi < o.places; pi++) places += '<button class="tool cut tile place" type="button" data-place="' + pi + '" aria-pressed="false"></button>';
      $('stone-places').innerHTML = places;
      $('stone-label').textContent = o.swap ? 'Swap' : 'Stones';
      $('stone-tap').textContent = o.swap ? 'Tap two cairns' : 'Tap the cairns';
      $('answer-tiles').innerHTML = o.tiles.map(function (t) {
        return '<button class="tool cut tile" type="button" data-n="' + t.n + '" aria-label="Add ' + H.escapeHTML(t.say) + '">' + H.escapeHTML(t.label) + '</button>';
      }).join('');
      $('stoneset').hidden = !o.stones; $('answerset').hidden = !o.tiles.length;
      $('btn-stack').textContent = o.go;
      $('bench-rune').classList.add('plain');
      return;
    }
    if (o.sow) {                                 // a field: number tiles to add up for each side of a plot, and a way to sow it
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Sow tools');
      [['across-tiles', 'across'], ['up-tiles', 'up']].forEach(function (row) {
        $(row[0]).innerHTML = o.tiles.map(function (t) {
          return '<button class="tool cut tile" type="button" data-n="' + t.n + '" aria-label="Add ' + H.escapeHTML(t.say) + ' ' + row[1] + '">' + H.escapeHTML(t.label) + '</button>';
        }).join('');
      });
      $('bench-rune').classList.add('plain');
      return;
    }
    if (o.leap) {                                // a pier: jump tiles to choose, the leap they add up to, and a way to make it
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Leap tools');
      $('jumps').innerHTML = o.tiles.map(function (t) {
        return '<button class="tool cut tile op' + (t.n < 0 ? ' shrink' : '') + '" type="button" data-n="' + t.n + '" aria-label="' + H.escapeHTML(t.say) + '">' + H.escapeHTML(t.label) + '</button>';
      }).join('');
      $('bench-rune').classList.add('plain');
      return;
    }
    if (o.weigh) {                               // a balance: things to do to both pans, numbers to add up for the weight of a pod, and a way to weigh it
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Balance tools');
      $('pan-ops').innerHTML = o.ops.map(function (t) {
        var cls = t.kind === 'd' ? ' shrink' : (t.kind === 'p' ? ' pod' : (t.kind === 'u' ? ' word' : ''));
        return '<button class="tool cut tile op' + cls + '" type="button" data-op="' + t.op + '" aria-label="' + H.escapeHTML(t.say) + '">' + H.escapeHTML(t.label) +
          (t.kind === 's' ? '<i class="ic stone"></i>' : (t.kind === 'p' ? '<i class="ic pod"></i>' : '')) + '</button>';
      }).join('');
      $('pod-tiles').innerHTML = o.tiles.map(function (n) {
        return '<button class="tool cut tile" type="button" data-n="' + n + '" aria-label="Add ' + n + '">' + n + '</button>';
      }).join('');
      $('bench-rune').classList.add('plain');
      return;
    }
    if (o.court) {                               // a tile court: ways to grow the pattern or shrink it, and a way to lay it
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Scale tools');
      $('ops').innerHTML = o.ops.map(function (t) {
        return '<button class="tool cut tile op' + (t.op < 0 ? ' shrink' : '') + '" type="button" data-op="' + t.op + '" aria-label="' + H.escapeHTML(t.say) + '">' + H.escapeHTML(t.label) + '</button>';
      }).join('');
      $('bench-rune').classList.add('plain');
      return;
    }
    if (o.ring) {                                // a lantern ring: turns to add up, and a way to send them
      $('bench-rune').innerHTML = '';
      $('bench').setAttribute('aria-label', 'Beam tools');
      $('turn-label').textContent = 'Turn by';
      $('tiles').innerHTML = o.tiles.map(function (t) {
        return '<button class="tool cut tile' + (/[a-z]/.test(t.label) ? ' wordy' : '') + '" type="button" data-deg="' + t.deg + '" aria-label="Add ' + H.escapeHTML(t.say) + '">' + H.escapeHTML(t.label) + '</button>';
      }).join('');
      $('btn-left').textContent = o.mirror ? '\u2190 Light left' : '\u21ba Turn left';         // a mirror is told where to send the light, not which way to spin
      $('btn-right').textContent = o.mirror ? 'Light right \u2192' : 'Turn right \u21bb';
      return;
    }
    $('bench-rune').innerHTML = o.rune;
    $('bench').setAttribute('aria-label', o.forge ? 'Forge tools' : (o.frost ? 'Frost tools' : 'Split and Fuse tools'));
    $('cut-label').textContent = o.forge ? 'Crack into' : (o.frost ? 'Cut into' : 'Split into');
    $('cutset').hidden = !o.cuts.length;
    $('btn-fuse').textContent = o.forge ? 'Forge' : (o.frost ? 'Freeze' : 'Fuse');
    $('cuts').innerHTML = o.cuts.map(function (n) {
      return '<button class="tool cut" type="button" data-n="' + n + '" aria-label="' + (o.forge ? 'Crack into ' + n + ' equal rows' : (o.frost ? 'Cut into ' : 'Split into ') + n + ' equal parts') + '">' + n + '</button>';
    }).join('');
  };
  ui.benchRefresh = function (o) {
    $('bench-tip').textContent = o.tip;
    $('btn-hint').textContent = ['Ask ' + ui.hintName, 'Ask again', 'Ask once more', 'See the example again'][o.hint];
    if (o.stack) {
      /* Each button carries the name of the cairn that stands in its place now: two cairns that change places take their names with them. */
      Array.prototype.forEach.call($('stone-places').children, function (b) {
        var at = +b.getAttribute('data-place'), q = at < 0 ? o.pile : o.places[at];
        b.disabled = !o.canPick;
        b.setAttribute('aria-pressed', String(!!q.on));
        if (at < 0) b.lastChild.textContent = q.n; else b.textContent = q.label;
      });
      Array.prototype.forEach.call($('answer-tiles').children, function (b, i) { b.disabled = !o.tiles[i]; });
      $('btn-unstone').disabled = !o.undo; $('btn-unanswer').disabled = !o.untile;
      $('answer-sum').textContent = o.sum; $('answer-how').textContent = o.sumHow;      // how the answer was added up, where it took more than one number
      $('btn-stack').disabled = !o.go;
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    if (o.sow) {
      /* A side that is laid out is not the child's to change. Its row is dimmed, but a press on it is still answered, with the reason. */
      Array.prototype.forEach.call($('across-tiles').children, function (b, i) { b.disabled = !o.tiles[i]; });
      Array.prototype.forEach.call($('up-tiles').children, function (b, i) { b.disabled = !o.tiles[i]; });
      $('acrossset').classList.toggle('laid', o.fixed === 'w'); $('upset').classList.toggle('laid', o.fixed === 'h');
      $('across-label').textContent = o.fixed === 'w' ? 'Across, laid out' : 'Across';
      $('up-label').textContent = o.fixed === 'h' ? 'Up, laid out' : 'Up';
      $('btn-unacross').disabled = !o.unacross; $('btn-unup').disabled = !o.unup;
      $('btn-unacross').hidden = o.fixed === 'w'; $('btn-unup').hidden = o.fixed === 'h';
      $('across-sum').textContent = o.across; $('up-sum').textContent = o.up;
      $('across-how').textContent = o.acrossHow; $('up-how').textContent = o.upHow;      // how each side was added up, where it took more than one number
      $('btn-sow').disabled = !o.go;
      $('btn-sow').textContent = o.take ? 'Take away' : 'Sow';
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    if (o.leap) {
      Array.prototype.forEach.call($('jumps').children, function (b, i) { b.disabled = !o.tiles[i]; });
      $('btn-unjump').disabled = !o.undo;
      $('btn-leap').disabled = !o.go;
      $('leap-sum').textContent = o.sum;
      $('leap-plan').textContent = o.plan;
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    if (o.weigh) {
      Array.prototype.forEach.call($('pan-ops').children, function (b, i) { b.disabled = !o.ops[i]; });
      Array.prototype.forEach.call($('pod-tiles').children, function (b, i) { b.disabled = !o.tiles[i]; });
      $('btn-putback').disabled = !o.undo;
      $('btn-untile').disabled = !o.untile;
      $('btn-weigh').disabled = !o.go;
      $('pod-sum').textContent = o.sum ? String(o.sum) : '?';
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    if (o.court) {
      Array.prototype.forEach.call($('ops').children, function (b, i) { b.disabled = !o.ops[i]; });
      $('btn-unscale').disabled = !o.undo;
      $('btn-lay').disabled = !o.go;
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    if (o.ring) {
      Array.prototype.forEach.call($('tiles').children, function (b, i) { b.disabled = !o.tiles[i]; });
      $('btn-undo').disabled = !o.undo;
      $('btn-left').disabled = $('btn-right').disabled = !o.go;
      $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
      $('bench-rune').innerHTML = o.rune;
      return;
    }
    Array.prototype.forEach.call($('cuts').children, function (b) { b.disabled = !o.split; });
    $('btn-fuse').disabled = !o.fuse;
    $('btn-break').disabled = !o.brk;
    $('btn-place').disabled = !o.place;
    $('btn-all').disabled = $('btn-reset').disabled = $('btn-hint').disabled = !o.idle;
  };

  /* ---------- "remembers another bridge": a worked example with different numbers ---------- */
  var ROW_NAMES = { hole: 'Hole', wood: 'Wood', fits: 'Fits', left: 'Left', 'try': 'Try' };
  function hex(n) { return '#' + ('000000' + n.toString(16)).slice(-6); }
  /* A lantern ring seen from above, for a worked example. It is drawn from the same carvings as the ring itself:
     the sun stone is at the top, and bearings run clockwise. */
  function ringSVG(spec) {
    var C = 150, K = 16.6, out = [], DEG = Math.PI / 180, step = H.ringStep, bearing = H.ringBearing, O = [0, 0], t;
    function xy(p) { var a = p[0] * DEG; return [C + Math.sin(a) * p[1] * K, C - Math.cos(a) * p[1] * K]; }
    function pt(p) { var q = xy(p); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }
    function line(a, b, cls) { var p = xy(a), q = xy(b); out.push('<line class="' + cls + '" x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '"/>'); }
    function poly(points, cls) { out.push('<polyline class="' + cls + '" points="' + points.map(pt).join(' ') + '"/>'); }
    function arcPts(at, b0, span, r) { var n = Math.max(2, Math.ceil(Math.abs(span) / 6)), a = [], i; for (i = 0; i <= n; i++) a.push(step(at, b0 + span * i / n, r)); return a; }
    function text(p, s, cls) { var q = xy(p); out.push('<text class="' + cls + '" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '">' + H.escapeHTML(s) + '</text>'); }
    out.push('<circle class="floor" cx="' + C + '" cy="' + C + '" r="' + (8 * K).toFixed(1) + '"/>');
    if (spec.ticks) for (t = 0; t < 360; t += spec.ticks) line([t, spec.ticks >= 45 ? 1.3 : (t % 90 === 0 ? 5.1 : (t % 30 === 0 ? 5.6 : 6.05))], [t, 6.5], 'carved');
    if (spec.sweep) {                             // the turn just made, as a wedge
      var w = arcPts(O, spec.sweep[0], spec.sweep[1] - spec.sweep[0], 3.1);
      out.push('<polygon class="sweep" points="' + pt(O) + ' ' + w.map(pt).join(' ') + '"/>');
      text(step(O, (spec.sweep[0] + spec.sweep[1]) / 2, spec.sweep[2].length > 5 ? 5.2 : 4.1), spec.sweep[2], 'turn');
    }
    (spec.marks || []).forEach(function (m) {
      var b0, span, r, e1, e2, mid;
      if (m.k === 'seg') line(m.a, m.b, m.dash ? 'carved dash' : 'carved');
      else if (m.k === 'ang' || m.k === 'sq') {
        b0 = bearing(m.at, m.a); span = H.turnWrap(bearing(m.at, m.b) - b0);
        if (m.k === 'sq') { e1 = step(m.at, b0, 0.75); e2 = step(m.at, b0 + span, 0.75); poly([e1, step(e1, b0 + span, 0.75), e2], 'carved'); return; }
        r = m.r || H.ringArc(m.at, Math.abs(span));
        poly(arcPts(m.at, b0, span, r), 'carved');
        text(step(m.at, b0 + span / 2, r + (m.label.length > 4 ? 1.5 : 0.85)), m.label, m.label === '?' ? 'ask' : 'label');
      } else if (m.k === 'stone') { e1 = xy(m.at); out.push('<circle class="stone" cx="' + e1[0].toFixed(1) + '" cy="' + e1[1].toFixed(1) + '" r="4"/>'); }
      else if (m.k === 'same') {
        e1 = H.ringXY(m.a); e2 = H.ringXY(m.b); mid = H.ringPolar((e1.f + e2.f) / 2, (e1.r + e2.r) / 2); b0 = bearing(m.a, m.b);
        line(step(mid, b0 + 90, 0.3), step(mid, b0 - 90, 0.3), 'carved');
      } else if (m.k === 'round') { poly(arcPts(O, 8, 344, 1.7), 'carved'); text([180, 2.6], m.label, 'label'); }
    });
    if (spec.mirror != null) {                    // the mirror stone, its face, and (with half) which way it faces
      var M = [0, 4], nb = 180 + spec.mirror;
      line(step(M, nb + 90, 0.8), step(M, nb - 90, 0.8), 'mirror');
      if (spec.half != null) line(M, step(M, 180 + spec.half, 2.6), 'beam dash');
      if (spec.via) { line(O, M, 'beam'); line(M, spec.via, 'beam'); }
    }
    if (spec.beam) line(O, spec.beam, 'beam');
    (spec.lanterns || []).forEach(function (l) { var q = xy(l[0]); out.push('<circle class="' + (l[1] ? 'lamp lit' : 'lamp') + '" cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="6"/>'); });
    t = xy([0, 7.5]); out.push('<rect class="sun" x="' + (t[0] - 6).toFixed(1) + '" y="' + (t[1] - 4).toFixed(1) + '" width="12" height="8" rx="2"/>');
    var h = spec.mirror != null ? 0 : (spec.head || 0);                      // the hatchling: a dart that points where it faces
    out.push('<polygon class="dart" points="' + [step(O, h, 1.05), step(O, h + 140, 0.7), step(O, h - 140, 0.7)].map(pt).join(' ') + '"/>');
    return '<svg class="ring-pic" viewBox="0 0 300 300" role="img" aria-label="A lantern ring seen from above">' + out.join('') + '</svg>';
  }
  /* A tile court for a worked example: the pattern as it stands, and the court beside it, empty or laid. */
  function tilesHTML(t) {
    var cells = H.ratioCells(t.pat[0], t.pat[1], !!t.sort), g = H.ratioGoal(t.goal), i, holes = [];
    var tiles = cells.map(function (c) { return '<i class="' + (c.c ? 'sun' : 'sky') + (c.k % 2 ? ' alt' : '') + '"></i>'; }).join('');
    var count = H.tilesText(t.pat[0], 'sky').replace(' tiles', '').replace(' tile', '') + ', ' + t.pat[1] + ' sun' + (g.what === 'all' ? ': ' + (t.pat[0] + t.pat[1]) + ' in all' : '');
    if (g.what === 'all') for (i = 0; i < g.need; i++) holes.push('<i class="hole"></i>');
    var room = g.what === 'all' ? 'Room for ' + g.need + ' in all' : 'Room for ' + g.need + ' ' + g.what;
    return '<div class="tile-pic" role="img" aria-label="' + H.escapeHTML('A pattern of ' + H.tilesText(t.pat[0], 'sky') + ' and ' + H.tilesText(t.pat[1], 'sun') + '. ' + room + '.') + '">' +
      '<div class="tp"><em>Pattern</em><div class="tgrid">' + (t.laid ? '' : tiles) + '</div><small>' + (t.laid ? 'now in the court' : H.escapeHTML(count)) + '</small></div>' +
      '<div class="tp-op">' + (t.op ? H.escapeHTML(t.op) : '') + '</div>' +
      '<div class="tp"><em>Court</em><div class="tgrid ' + g.what + '">' + (t.laid ? tiles : holes.join('')) + '</div><small>' + H.escapeHTML(t.laid ? count : room) + '</small></div></div>';
  }
  /* A balance for a worked example: what lies on each pan, what was just done to both, and the weight of a pod once it is known. */
  function pansHTML(p) {
    function pan(pods, stones, bags) {
      var groups = bags > 1 ? bags : 1, out = '', k, i;
      for (k = 0; k < groups; k++) {
        out += bags > 1 ? '<span class="bask">' : '';
        for (i = 0; i < pods / groups; i++) out += '<i class="pod' + (p.done ? ' open' : '') + '"></i>';
        for (i = 0; i < stones / groups; i++) out += '<i class="stone"></i>';
        out += bags > 1 ? '</span>' : '';
      }
      return out;
    }
    var left = H.balTag(p.L[0], p.L[1], p.bags), right = H.balTag(p.R[0], p.R[1], 0);
    return '<div class="pan-pic" role="img" aria-label="' + H.escapeHTML('A level balance. On the left pan: ' + H.balPan(p.L[0], p.L[1], p.bags) + '. On the right pan: ' + H.balPan(p.R[0], p.R[1]) + '.') + '">' +
      '<div class="pp"><em>Left pan</em><div class="pgrid">' + pan(p.L[0], p.L[1], p.bags) + '</div><small>' + H.escapeHTML(left) + '</small></div>' +
      '<div class="pp-mid"><b>=</b><span>' + (p.op ? H.escapeHTML(p.op) : '') + '</span></div>' +
      '<div class="pp"><em>Right pan</em><div class="pgrid">' + pan(p.R[0], p.R[1], 0) + '</div><small>' + H.escapeHTML(right) + '</small></div>' +
      (p.done ? '<p class="pp-done">One pod weighs ' + p.done + '</p>' : '') + '</div>';
  }
  /* A pier for a worked example, seen from the side as a number line: a tick at every mark and a post at every round
     number, the hatchling on its mark, the lanterns over theirs, the hops made so far as arcs with a number where each
     one lands, and a mark picked out where the example needs one. It is drawn from the same marks as the pier itself. */
  function pierSVG(p) {
    var X0 = 26, X1 = 394, Y = 96, out = [], marks = H.lineMarks(p, { at: p.at, lit: p.lit }), rows = [], at = p.from, said = {};
    function x(n) { return X0 + (X1 - X0) * H.lineX(p, n); }
    function text(n, y, s, cls) { out.push('<text class="' + cls + '" x="' + x(n).toFixed(1) + '" y="' + y + '">' + H.escapeHTML(s) + '</text>'); }
    /* Numbers under the line go in the first row where they do not touch one that is there already. */
    function under(n, s, cls) {
      var w = s.length * 7 + 6, a = x(n) - w / 2, b = x(n) + w / 2, r, j, free;
      if (said[s]) return;
      said[s] = true;
      for (r = 0; r < 4; r++) {
        free = true;
        if (rows[r]) for (j = 0; j < rows[r].length; j += 2) if (a < rows[r][j + 1] && b > rows[r][j]) { free = false; break; }
        if (free) break;
      }
      (rows[r] = rows[r] || []).push(a, b);
      text(n, Y + 26 + r * 15, s, cls);
    }
    out.push('<line class="deck" x1="' + (X0 - 8) + '" y1="' + Y + '" x2="' + (X1 + 8) + '" y2="' + Y + '"/>');
    marks.forEach(function (mk) {
      var px = x(mk.n).toFixed(1);
      out.push('<line class="' + (mk.post ? 'post' : 'tick') + '" x1="' + px + '" y1="' + (Y - (mk.post ? 9 : 4)) + '" x2="' + px + '" y2="' + (Y + (mk.post ? 9 : 4)) + '"/>');
    });
    (p.hops || []).forEach(function (h) {            // the hops, and where each one lands
      var to = H.lineAdd(at, h), a = x(at), b = x(to), high = Math.min(50, 9 + Math.abs(b - a) * 0.5);
      out.push('<path class="hop" d="M' + a.toFixed(1) + ' ' + (Y - 3) + ' Q' + ((a + b) / 2).toFixed(1) + ' ' + (Y - 3 - high * 2).toFixed(1) + ' ' + b.toFixed(1) + ' ' + (Y - 3) + '"/>');
      out.push('<circle class="stone" cx="' + b.toFixed(1) + '" cy="' + Y + '" r="2.6"/>');
      at = to;
    });
    marks.forEach(function (mk) {                 // what the pier itself says: the hatchling's mark and the lanterns first, then the posts
      if (mk.text && (mk.here || mk.lamp >= 0)) under(mk.n, mk.text, mk.text === '?' ? 'ask' : 'num here');
    });
    if (p.from !== p.at) under(p.from, H.lineNum(p.from), 'num');
    at = p.from;
    (p.hops || []).forEach(function (h) { at = H.lineAdd(at, h); under(at, H.lineNum(at), 'num gold'); });
    if (p.half != null) {
      out.push('<line class="half" x1="' + x(p.half).toFixed(1) + '" y1="' + (Y - 16) + '" x2="' + x(p.half).toFixed(1) + '" y2="' + (Y + 12) + '"/>');
      under(p.half, H.lineNum(p.half), 'num gold');
    }
    marks.forEach(function (mk) { if (mk.text && mk.post && !mk.here && mk.lamp < 0) under(mk.n, mk.text, 'num'); });
    p.lamps.forEach(function (n, i) {
      var lx = x(n).toFixed(1);
      out.push('<line class="crook" x1="' + lx + '" y1="' + (Y - 9) + '" x2="' + lx + '" y2="' + (Y - 58) + '"/>');
      out.push('<circle class="' + (p.lit && p.lit[i] ? 'lamp lit' : 'lamp') + '" cx="' + lx + '" cy="' + (Y - 64) + '" r="7"/>');
    });
    out.push('<polygon class="dart" points="' + [[x(p.at), Y - 15], [x(p.at) - 7, Y - 2], [x(p.at) + 7, Y - 2]].map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ') + '"/>');
    return '<svg class="pier-pic" viewBox="0 0 420 180" role="img" aria-label="A pier seen from the side, as a number line">' + out.join('') + '</svg>';
  }
  /* A field for a worked example, seen from above: its earth and its bed lines, a plot that is marked with the numbers
     on its sides, a pond, a side that is laid out, the outline as it stands with how far across and up it goes, what
     is sown, and a sum written underneath. It is drawn from the same list of sides as the field itself. */
  function fieldSVG(f) {
    var nx = f.size[0], ny = f.size[1], c = Math.min(340 / nx, 190 / ny, 46), X0 = (420 - nx * c) / 2, Y0 = 22 + ny * c, out = [], o = f.out, e = f.edge, i;
    function px(x) { return (X0 + x * c).toFixed(1); }
    function py(y) { return (Y0 - y * c).toFixed(1); }
    function rect(r, cls) { out.push('<rect class="' + cls + '" x="' + px(r[0]) + '" y="' + py(r[1] + r[3]) + '" width="' + (r[2] * c).toFixed(1) + '" height="' + (r[3] * c).toFixed(1) + '"/>'); }
    function half(r, cls) { out.push('<polygon class="' + cls + '" points="' + px(r[0]) + ',' + py(r[1]) + ' ' + px(r[0] + r[2]) + ',' + py(r[1]) + ' ' + px(r[0]) + ',' + py(r[1] + r[3]) + '"/>'); }
    function line(a, b, cls) { out.push('<line class="' + cls + '" x1="' + px(a[0]) + '" y1="' + py(a[1]) + '" x2="' + px(b[0]) + '" y2="' + py(b[1]) + '"/>'); }
    function text(x, y, dx, dy, s, cls) { out.push('<text class="' + cls + '" x="' + (X0 + x * c + dx).toFixed(1) + '" y="' + (Y0 - y * c + dy + 4.5).toFixed(1) + '">' + H.escapeHTML(s) + '</text>'); }
    rect([0, 0, nx, ny], 'soil');
    (f.mark || []).forEach(function (r) { if (f.tri) half(r, 'plot'); else rect(r, 'plot'); });
    (f.sown || []).forEach(function (r) { if (f.tri) half(r, 'sown'); else rect(r, 'sown'); });
    if (f.pond) rect(f.pond, f.sown && !f.dry ? 'pond under' : 'pond');      // a pond that has been sown over shows only its edge, until it is taken away again
    if (f.lines) {
      for (i = 0; i <= nx; i++) line([i, 0], [i, ny], 'bed');
      for (i = 0; i <= ny; i++) line([0, i], [nx, i], 'bed');
    }
    if (f.mark) H.plotSides({ plot: f.mark, show: f.show || [], tri: f.tri }).forEach(function (s) {
      var inward = { right: [0, -10], up: [-10, 0], left: [0, 10], down: [10, 0], slant: [0, 0] }[s.way];
      line(s.a, s.b, 'string');
      if (s.text) text((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2, inward[0], inward[1], s.text, 'num');
    });
    if (f.pond) {
      text(f.pond[0] + f.pond[2] / 2, f.pond[1], 0, -10, H.plotNum(f.pond[2]), 'num');
      text(f.pond[0], f.pond[1] + f.pond[3] / 2, 10, 0, H.plotNum(f.pond[3]), 'num');
    }
    if (e) {
      line([0, 0], e.w != null ? [e.w, 0] : [0, e.h], 'rope');
      if (e.w != null) text(e.w / 2, 0, 0, 13, H.plotNum(e.w), 'num ropen'); else text(0, e.h / 2, -12, 0, H.plotNum(e.h), 'num ropen');
    }
    if (o) {
      if (f.tri) half(o, 'out'); else rect(o, 'out');
      if (!(e && e.w != null)) text(o[0] + o[2] / 2, o[1], 0, 13, H.plotNum(o[2]), 'num outn');
      if (!(e && e.h != null)) text(o[0], o[1] + o[3] / 2, -12, 0, H.plotNum(o[3]), 'num outn');
    }
    out.push('<circle class="stake" cx="' + px(o ? o[0] : 0) + '" cy="' + py(o ? o[1] : 0) + '" r="4.5"/>');
    if (f.note) out.push('<text class="note" x="210" y="' + (Y0 + 40).toFixed(1) + '">' + H.escapeHTML(f.note) + '</text>');
    return '<svg class="field-pic" viewBox="0 0 420 ' + (Y0 + (f.note ? 52 : 26)).toFixed(0) + '" role="img" aria-label="A field seen from above">' + out.join('') + '</svg>';
  }
  /* A row of cairns for a worked example, seen from the front: each cairn as a stack of stones over its name, the tally
     above the row where there is one (a question mark for a line that is worn away), what one stone stands for, stones
     left lying beside the row, what was just done, and the answer once it is known. */
  function cairnsSVG(c) {
    var n = c.names.length, tally = c.tally, top = tally ? 50 : 28, SH = 13, GAPX = Math.min(88, 330 / n), SW = Math.min(52, GAPX - 14), tall = Math.max.apply(null, c.h.concat([4])), Y0 = top + tall * SH + 10;
    var X0 = 210 - (n - 1) / 2 * GAPX - (c.spare ? 26 : 0), out = [], mark = c.mark || [], i, k, x;
    function text(px, py, str, cls) { out.push('<text class="' + cls + '" x="' + px.toFixed(1) + '" y="' + py.toFixed(1) + '">' + H.escapeHTML(String(str)) + '</text>'); }
    out.push('<line class="floor" x1="' + (X0 - GAPX / 2 - 4).toFixed(1) + '" y1="' + (Y0 + 2) + '" x2="' + (X0 + (n - 0.5) * GAPX + (c.spare ? 60 : 4)).toFixed(1) + '" y2="' + (Y0 + 2) + '"/>');
    if (tally) text(X0 - GAPX / 2 - 6, 24, 'Tally', 'side');
    for (i = 0; i < n; i++) {
      x = X0 + i * GAPX;
      if (mark.indexOf(i) >= 0) out.push('<rect class="pick" x="' + (x - SW / 2 - 5).toFixed(1) + '" y="' + (Y0 - Math.max(c.h[i], 1) * SH - 5).toFixed(1) + '" width="' + (SW + 10) + '" height="' + (Math.max(c.h[i], 1) * SH + 10).toFixed(1) + '" rx="7"/>');
      for (k = 0; k < c.h[i]; k++) out.push('<rect class="st' + (k % 2 ? ' alt' : '') + '" x="' + (x - SW / 2 + (k % 2 ? 1.5 : 0)).toFixed(1) + '" y="' + (Y0 - (k + 1) * SH + 1).toFixed(1) + '" width="' + (SW - (k % 2 ? 3 : 0)) + '" height="' + (SH - 2) + '" rx="3.5"/>');
      text(x, Y0 + 19, c.names[i], 'nm');
      if (tally) text(x, 24, tally[i] == null ? '?' : tally[i], tally[i] == null ? 'tl ask' : 'tl');
    }
    if (c.spare) {                                // stones left lying beside the row
      x = X0 + (n - 0.5) * GAPX + 30;
      for (k = 0; k < c.spare; k++) out.push('<rect class="st loose" x="' + (x - 17).toFixed(1) + '" y="' + (Y0 - (k + 1) * SH + 1).toFixed(1) + '" width="34" height="' + (SH - 2) + '" rx="3.5"/>');
      text(x, Y0 + 19, 'over', 'nm');
    }
    if (c.each > 1) text(210, Y0 + 40, '1 stone = ' + c.each, 'key');
    if (c.op) text(c.done != null ? 130 : 210, Y0 + (c.each > 1 ? 62 : 44), c.op, 'note');
    if (c.done != null) text(c.op ? 300 : 210, Y0 + (c.each > 1 ? 62 : 44), c.done === 'the graph' ? 'The graph is built' : '= ' + c.done, 'note ans');
    return '<svg class="cairn-pic" viewBox="0 0 420 ' + (Y0 + (c.each > 1 ? 74 : 56)) + '" role="img" aria-label="A row of cairns seen from the front">' + out.join('') + '</svg>';
  }
  /* A bar is [n, d]: n/d of a log, or n rows of d gems. A third item replaces its label ('over' marks gems left over). */
  function renderDream() {
    var f = dream.frames[dream.i], last = dream.i === dream.frames.length - 1, whole = dream.whole, scale = dream.frames.scale || 12;
    $('dream-text').textContent = f.text;
    $('dream-rows').classList.toggle('whole', whole);
    $('dream-rows').classList.toggle('ring', !!f.ring || !!f.pier || !!f.field || !!f.cairns);
    $('dream-rows').classList.toggle('court', !!f.tiles || !!f.pans);
    $('dream-rows').innerHTML = f.ring ? ringSVG(f.ring) : f.pier ? pierSVG(f.pier) : f.field ? fieldSVG(f.field) : f.cairns ? cairnsSVG(f.cairns) : f.tiles ? tilesHTML(f.tiles) : f.pans ? pansHTML(f.pans) : f.rows.map(function (row) {
      var kind = row[0], bars = row[1];
      return '<div class="drow' + (kind === 'fits' && bars.length > 1 ? ' joined' : '') + '"><em>' + (whole && kind === 'wood' ? 'Rows' : (dream.dec && kind === 'wood' ? 'Ice' : ROW_NAMES[kind])) + '</em>' + bars.map(function (b) {
        var size = (whole ? b[0] * b[1] / scale : b[0] / b[1]) * (dream.frames.zoom || 1), over = b[2] === 'over', label;      // an example about very small parts is drawn bigger than life
        if (over) label = '';
        else if (b[2] != null) label = b[2];
        else if (whole) label = b[0] === 1 ? String(b[1]) : b[0] + '×' + b[1];
        else if (dream.dec) label = size >= 0.07 ? H.decText(b[0], b[1]) : '';
        else label = size >= 0.12 ? H.mixedText(b[0], b[1]) : '';
        return '<span class="bar' + (kind === 'hole' ? ' hole' : '') + (over ? ' over' : '') + '" style="width:calc(var(--u) * ' + size.toFixed(4) + ');' +
          (kind === 'hole' || over ? '' : 'background:' + hex(dream.dec ? H.iceColor(b[1]) : H.sizeColor(b[1])) + (dream.dec ? ';color:#16304a;text-shadow:none' : '')) + '">' + H.escapeHTML(label) + '</span>';
      }).join('') + '</div>';
    }).join('');
    $('dream-step').textContent = (dream.i + 1) + ' of ' + dream.frames.length;
    $('dream-prev').disabled = dream.i === 0;
    $('dream-next').textContent = last ? (dream.ring ? 'Back to the ring' : (dream.court ? 'Back to the court' : (dream.weigh ? 'Back to the balance' : (dream.pier ? 'Back to the pier' : (dream.field ? 'Back to the field' : (dream.cairns ? 'Back to the cairns' : 'Back to the bridge')))))) : 'Next';
  }
  /* kind: true for crystal rows, 'ring' for a lantern ring, 'court' for a tile court, 'weigh' for a balance, 'pier' for a pier, 'field' for a field, 'cairns' for a row of cairns, nothing for logs. */
  ui.openDream = function (frames, name, kind) {
    dream = { frames: frames, i: 0, whole: kind === true, dec: kind === 'frost', ring: kind === 'ring', court: kind === 'court', weigh: kind === 'weigh', pier: kind === 'pier', field: kind === 'field', cairns: kind === 'cairns' };      // dec: lengths are written as decimals, and the pieces are ice
    $('dream-h').textContent = name + (kind === 'ring' ? ' remembers another ring' : (kind === 'court' ? ' remembers another court' : (kind === 'weigh' ? ' remembers another balance' : (kind === 'pier' ? ' remembers another pier' : (kind === 'field' ? ' remembers another field' : (kind === 'cairns' ? ' remembers another row of cairns' : ' remembers another bridge'))))));
    renderDream();
    $('dream').hidden = false;
  };
  ui.closeDream = function () { $('dream').hidden = true; dream = null; };

  /* ---------- journal and finale ---------- */
  var MEDAL_TEXT = { gold: 'Gold: first try, no hints', silver: 'Silver: a slip or a nudge', bronze: 'Bronze: solved with help' };
  /* A finished den's five levels of numbers, each a small coin in the colour of the best result there:
     the scale for the level first played, and a mark for every level it has been played again at. */
  function levelPips(best) {
    return '<span class="pips" role="img" aria-label="' + H.escapeHTML(H.replay.said(best)) + '">' +
      best.map(function (m, i) { return '<i class="scale pip ' + (m || '') + '">' + (i + 1) + '</i>'; }).join('') + '</span>';
  }
  function skillRows(withStats, isle) {
    return H.densOn(isle).map(function (den) {
      var ds = H.state.dens[den.id], stat;
      if (ds.medal) {
        stat = MEDAL_TEXT[ds.medal];
        if (withStats) stat += '<br>' + ds.mistakes + (ds.mistakes === 1 ? ' miss' : ' misses') + ', ' + (ds.maxHint ? 'hint level ' + ds.maxHint : 'no hints') + ', ' + 'level ' + (ds.level + 1) + ' numbers';
        if (withStats && H.replay.can(den, ds)) stat += levelPips(H.replay.best(ds, H.state.marks[den.id]));
      } else stat = ds.beatsDone > 0 ? 'Started' : 'Not found yet';
      return '<li><i class="scale ' + (ds.medal || '') + '"></i><div><b>' + H.escapeHTML(den.skill) + '</b><small>' +
        H.escapeHTML(den.name + '. ' + den.detail + ' ' + den.grade + '.') + '</small></div><div class="stat">' + stat + '</div></li>';
    }).join('');
  }
  ui.openJournal = function () {
    var st = H.state, n = H.scales(), all = H.DENS.filter(function (d) { return d.kind === 'den'; }).length, mins = Math.round(st.time / 60);
    var again = H.replay.sum(st);                                // how far playing dens again has got, once there is something to say
    $('journal-lede').textContent = st.name + ' has ' + n + ' of ' + all + ' scales and ' + H.sparkCount() + ' sparks to spend, after ' + mins + (mins === 1 ? ' minute' : ' minutes') + ' of play.' + (again ? ' ' + again : '');
    $('btn-outfit').hidden = H.mode !== 'play';
    /* The hatchling knows the way back to every isle the child has set foot on, so a long road is only walked once.
       After the Gathering the dragon carries the child to any isle, been to or not. */
    var rides = H.mode === 'play' ? H.ending.rides(st) : [], grown = H.ending.seen(st);
    $('ride-row').hidden = !(grown ? rides.length : rides.length > 1);      // with only Meadow Isle to go to, Fly to the nest says it all
    $('ride-who').textContent = grown ? 'Ride ' + st.name + ' to' : st.name + ' knows the way to';
    $('ride-isles').innerHTML = rides.map(function (i) { return '<button class="chip" type="button" data-isle="' + i + '">' + H.escapeHTML(H.ISLE_TEXT[i].name) + '</button>'; }).join('');
    $('ride-row').querySelector('[data-again]').hidden = !grown;
    var fly = H.mode === 'play' ? H.nest.flyLabel() : '';         // a way home to the nest, or back to where the child flew home from
    $('btn-home').hidden = !fly; $('btn-home').textContent = fly || 'Fly to the nest';
    $('journal-list').innerHTML = H.ISLE_TEXT.map(function (t, i) {
      return '<li class="isle-h"><b>' + H.escapeHTML(t.name) + '</b><small>' + H.escapeHTML(t.line + ', with the ' + t.power + ' power') + '</small></li>' + skillRows(true, i);
    }).join('');
    /* The wonders the villagers have told, village by village. */
    var heard = H.folk.heard(), met = st.folk.met.length;
    $('wonder-lede').textContent = heard.length
      ? heard.length + ' of ' + H.folk.WONDERS + ' wonders heard. ' + met + ' of the ' + H.folk.FOLK.length + ' villagers met. Each new wonder is worth ' + H.shop.EARN.wonder + ' sparks.'
      : 'Talk to the villagers and ask for a wonder. Every one they tell is kept here, and each new one is worth ' + H.shop.EARN.wonder + ' sparks.';
    $('wonder-list').innerHTML = H.folk.VILLAGES.map(function (V) {
      var mine = heard.filter(function (w) { return w.isle === V.isle; });
      return mine.length ? '<li class="isle-h"><b>' + H.escapeHTML(V.name) + '</b></li>' + mine.map(function (w) {
        return '<li><b>' + H.escapeHTML(w.who) + '</b>' + H.escapeHTML(w.text) + '</li>';
      }).join('') : '';
    }).join('');
    $('wipe-confirm').hidden = true; $('btn-wipe').hidden = false;
    $('remove-confirm').hidden = true; $('btn-remove').hidden = false;
    $('remove-name').textContent = st.name;
    ui.renderLevels();
    ui.renderSave();
    $('journal').hidden = false;
  };
  ui.closeJournal = function () { $('journal').hidden = true; };
  /* The card that closes the Gathering: what the child and the dragon did, isle by isle. w: ending.words(game). */
  ui.openEnding = function (w, then) {
    ui.afterFinale = then || null;
    $('finale-h').textContent = w.title;
    $('finale-text').textContent = w.card;
    $('finale-list').innerHTML = w.rows.map(function (r) {
      return '<li><i class="scale ' + (r.awake ? 'gold' : '') + '"></i><div><b>' + H.escapeHTML(r.name) + '</b><small>' + H.escapeHTML(r.line + ', with the ' + r.power + ' power') + '</small></div><div class="stat dots">' +
        r.medals.map(function (m) { return '<i class="scale ' + (m || '') + '"></i>'; }).join('') + '</div></li>';
    }).join('');
    $('finale').hidden = false;
  };
  ui.openFinale = function (isle) {
    var st = H.state, n = st.name, gift = 'The Elder\'s gift: ' + H.shop.EARN.elder + ' sparks. ';
    var T = H.ISLE_TEXT[isle], tried = H.BREATHS.every(function (f) { return st[f]; });
    $('finale-h').textContent = T.awake;
    $('finale-text').textContent = T.finale(n) +
      (isle === 0 && !tried ? 'Black roads have risen, and a new breath is waiting on every isle they reach: Forge on Cinder Isle in the east, Beam in Lantern Wood in the west, and more beyond them both. ' : '') +
      gift + 'Total: ' + H.sparksEarned() + ' sparks.';
    $('finale-list').innerHTML = skillRows(false, isle);
    $('finale').hidden = false;
  };

  /* ---------- per frame ---------- */
  var gv = new THREE.Vector3();
  ui.frame = function (dt) {
    var p = H.player, canvas = H.renderer.domElement;
    vw = canvas.clientWidth || 1; vh = canvas.clientHeight || 1;
    if (sayTimer > 0) { sayTimer -= dt; if (sayTimer <= 0) $('say').hidden = true; }
    if ($('hud').hidden) return;
    var ratio = clamp(p.stamina / p.staminaMax, 0, 1), bar = $('stam');
    $('stam-fill').style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
    bar.style.width = Math.round(clamp(0.4 + 0.6 * (p.staminaMax - 100) / 700, 0.4, 1) * 100) + '%';      // the bar grows with every scale
    bar.classList.toggle('low', ratio < 0.25);
    bar.setAttribute('aria-valuenow', Math.round(ratio * 100));
    $('hud-alt').textContent = Math.max(0, Math.round(p.y));
    $('hud-sparks').textContent = H.sparkCount();
    uiClock += dt; mapT -= dt;
    if (H.mode === 'play' && mapT <= 0) {
      mapT = 0.16;
      var mt = Math.round($('hud').getBoundingClientRect().bottom + 2);
      if (mt !== mapTop) { mapTop = mt; $('map').style.top = mt + 'px'; }
      drawMap();
    }
    /* the diamond that points at the den the hatchling can smell */
    var g = $('guide'), t = H.guideTarget;
    if (!t || H.mode !== 'play') { g.hidden = true; return; }
    var dist = Math.hypot(t.x - p.x, t.z - p.z);
    if (dist < 9) { g.hidden = true; return; }
    gv.set(t.x, t.y + 3.4, t.z).project(H.camera);
    var x = gv.x, y = gv.y;
    if (gv.z > 1) { x = -x; y = -1; }                 // behind the camera: pin it to the bottom edge
    var top = $('hud').getBoundingClientRect().bottom + 26;
    var px = clamp((x * 0.5 + 0.5) * vw, 44, vw - 44), py = clamp((-y * 0.5 + 0.5) * vh, top, vh - 150);
    g.hidden = false;
    g.style.transform = 'translate(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px) translate(-50%,-50%)';
    $('guide-dist').textContent = Math.round(dist) + ' m';
  };

  /* ---------- wiring ---------- */
  ui.init = function () {
    buildMap();
    H.touch = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches) || (navigator.maxTouchPoints || 0) > 0 && root.innerWidth < 900;
    document.body.classList.toggle('touch', H.touch);
    root.addEventListener('touchstart', function () {
      if (H.touch) return;
      H.touch = true; document.body.classList.add('touch');
      ui.modeChanged(H.mode);
    }, { passive: true });

    /* A click with the mouse should not leave a button holding the keyboard: Space is for jumping. */
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (b && e.detail > 0) b.blur();
    });

    $('btn-journal').addEventListener('click', ui.openJournal);
    $('journal-close').addEventListener('click', ui.closeJournal);
    /* For grown-ups: a shortcut to the beach of every isle after the first. */
    $('travel-row').innerHTML = H.ISLE_TEXT.map(function (T, i) { return i ? '<button class="chip" type="button" data-isle="' + i + '">Go to ' + H.escapeHTML(T.name) + '</button>' : ''; }).join(' ');
    $('travel-row').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-isle]') : null;
      if (b) { ui.closeJournal(); H.travelTo(+b.getAttribute('data-isle')); }
    });
    $('btn-outfit').addEventListener('click', function () { ui.closeJournal(); H.shop.openAt(null); });
    $('btn-home').addEventListener('click', function () { sfx.init(); ui.closeJournal(); H.nest.fly(); });
    $('level-pick').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-level]') : null;
      if (b) { ui.levelPick = +b.getAttribute('data-level'); ui.renderLevels(); }
    });
    $('level-set').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-level]') : null;
      if (b) { sfx.init(); sfx.play('pick'); H.setMathLevel(+b.getAttribute('data-level')); }
    });
    $('btn-sound').addEventListener('click', function () {
      sfx.on = !sfx.on; H.state.sound = sfx.on;
      ui.syncAudio();
      sfx.play('pick');
      H.save();
    });
    $('btn-music').addEventListener('click', function () {
      sfx.init();
      H.music.setOn(!H.music.on); H.state.music = H.music.on;
      ui.syncAudio();
      H.save();
    });
    /* A browser lets a page make sound only once someone has clicked or pressed a key.
       Start the audio at the first such moment, so that the title screen has its music too. */
    var wake = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
    function firstTouch() {
      sfx.init();
      if (sfx.ctx && sfx.ctx.state === 'running') wake.forEach(function (n) { document.removeEventListener(n, firstTouch, true); });
    }
    wake.forEach(function (n) { document.addEventListener(n, firstTouch, true); });
    document.addEventListener('visibilitychange', function () { H.music.hush(document.hidden); });
    $('cuts').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) H.denAct('split', +b.getAttribute('data-n'));
    });
    $('tiles').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('tile', +b.getAttribute('data-deg')); }
    });
    $('ops').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('op', +b.getAttribute('data-op')); }
    });
    $('pan-ops').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('panop', b.getAttribute('data-op')); }
    });
    $('jumps').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('tile', +b.getAttribute('data-n')); }
    });
    [['across-tiles', 'across'], ['up-tiles', 'up']].forEach(function (row) {
      $(row[0]).addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (b && !b.disabled) { sfx.init(); H.denAct(row[1], +b.getAttribute('data-n')); }
      });
    });
    $('pod-tiles').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('tile', +b.getAttribute('data-n')); }
    });
    $('stone-places').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('place', +b.getAttribute('data-place')); }
    });
    $('answer-tiles').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b && !b.disabled) { sfx.init(); H.denAct('tile', +b.getAttribute('data-n')); }
    });
    [['btn-fuse', 'fuse'], ['btn-break', 'break'], ['btn-place', 'place'], ['btn-all', 'all'], ['btn-hint', 'hint'], ['btn-reset', 'reset'], ['btn-leave', 'leave'],
      ['btn-undo', 'undo'], ['btn-left', 'left'], ['btn-right', 'right'], ['btn-unscale', 'undo'], ['btn-lay', 'lay'],
      ['btn-putback', 'undo'], ['btn-untile', 'untile'], ['btn-weigh', 'weigh'], ['btn-unjump', 'undo'], ['btn-leap', 'leap'], ['btn-unacross', 'unacross'], ['btn-unup', 'unup'], ['btn-sow', 'sow'], ['btn-unstone', 'unstone'], ['btn-unanswer', 'untile'], ['btn-stack', 'stack']]
      .forEach(function (pair) { $(pair[0]).addEventListener('click', function () { sfx.init(); H.denAct(pair[1]); }); });

    $('dream-close').addEventListener('click', ui.closeDream);
    $('dream-prev').addEventListener('click', function () { if (dream && dream.i > 0) { dream.i--; renderDream(); } });
    $('dream-next').addEventListener('click', function () {
      if (!dream) return;
      if (dream.i < dream.frames.length - 1) { dream.i++; renderDream(); } else ui.closeDream();
    });

    $('btn-wipe').addEventListener('click', function () { this.hidden = true; $('wipe-confirm').hidden = false; });
    $('wipe-no').addEventListener('click', function () { $('wipe-confirm').hidden = true; $('btn-wipe').hidden = false; });
    $('wipe-yes').addEventListener('click', function () { ui.closeJournal(); H.startOver(); });
    $('finale-close').addEventListener('click', function () {
      var then = ui.afterFinale;                                  // the Gathering closes with the same sheet, and its own way back to the game
      ui.afterFinale = null;
      $('finale').hidden = true;
      (then || H.endFinale)();
    });
    $('ride-row').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      sfx.init(); ui.closeJournal();
      if (b.hasAttribute('data-again')) H.ending.start(true); else H.ending.ride(+b.getAttribute('data-isle'));
    });
    $('nest-pick').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-nest]') : null;
      if (b) { sfx.init(); sfx.play('pick'); H.pickNest(b.getAttribute('data-nest')); }
    });
    $('btn-remove').addEventListener('click', function () { this.hidden = true; $('remove-confirm').hidden = false; });
    $('remove-no').addEventListener('click', function () { $('remove-confirm').hidden = true; $('btn-remove').hidden = false; });
    $('remove-yes').addEventListener('click', function () { ui.closeJournal(); H.removeNest(); });
  };
})(window);
