/* The field puzzle, for the Sow power. The rules live in plot.js, and the fields themselves are built in world.js.
   This file runs one visit to a field: it takes the number tiles the child chooses for each side, draws the outline
   they add up to, has the hatchling sow it or says why it will not do, writes the numbers that belong on the field,
   and gives the hatchling's hints.

   How a field is shown. All of it, from the seaward side and from well above, so that beds can be counted and no
   side hides another. The field's wall is always the same length, so the beds are broad where there are 6 of them
   across and narrow where there are 12. The post stands at the near left corner of whatever is to be sown, and the
   outline grows from it to the right (across) and away from the child (up).
   Numbers are written as tags over the picture:
     on a marked plot   the length of each side that carries one, just inside that side
     on a pond          its two lengths, just inside it
     on the outline     how far across and how far up it has been set, just outside its near and left sides
     on a rope          the length of a side that is laid out, in place of the outline's own number for that side
     on the board       what the problem asks for: so many beds, so long a fence
   Dragon sight adds the bed lines and small numbers that count the beds: along the sides of a marked plot, just
   inside it, and along the two sides of the outline that meet at the post, just outside it, so that where the two
   lie along one line their numbers face each other across it. The lengths move a little further from their sides
   to make room.

   A place in the field is [x, y]: beds across and beds up from the field's near left corner. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp, ease = H.ease;
  var B = H.sow = { active: false };
  var S = null;                            // the visit in progress
  var tmpA = new THREE.Vector3();
  var GOLD = 0xffd24a, MISS = 0xff6a5a, SMALL = 1.5;      // SMALL: the biggest a dragon is drawn while it sits on a field's corner stone
  var ROW = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'];             // the keys that add a number to the side going up
  var $ = function (id) { return document.getElementById(id); };

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A field's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the field. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  function empty(g) {
    while (g.children.length) {
      var c = g.children[0];
      g.remove(c);
      if (c.geometry && c.geometry !== H.BOX) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
  }
  function narrow() { return (root.innerWidth || 800) < 700; }

  /* ---------- starting and leaving ---------- */
  B.start = function (den) {
    if (B.active || H.mode !== 'play') return false;
    var st = H.state, ds = H.replay.record(den), site = den.field, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this field's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== site.level) H.fx.shake(0.25, 0.5);
    }
    site.level = ds.level;
    S = { den: den, ds: ds, site: site, level: ds.level, busy: true, hint: 0, tags: [], last: 'w', lines: new THREE.Group() };
    site.group.add(S.lines);
    /* A full-grown dragon on the corner stone would lean over the far beds, so here it draws itself in. */
    S.size = Math.min(H.dragon.size, SMALL);
    H.dragon.group.scale.setScalar(S.size);
    den.stones.forEach(function (s) { s.beam.visible = false; });       // the den stone's tall light would cross the view
    B.active = true;
    H.setMode('puzzle');
    var stand = site.at(0.95, -9.05);
    H.placePlayer(stand.x, stand.z, Math.atan2(site.x - stand.x, site.z - stand.z));
    p.frozen = true;
    H.ui.showBench(true);
    loadBeat(ds.beatsDone);
    return true;
  };

  B.leave = function (done) {
    if (!S) return;
    var s = S;
    if (!done) {
      s.ds.mistakes += s.model.mistakes;
      s.ds.maxHint = Math.max(s.ds.maxHint, s.hint);
    }
    clearTags();
    empty(s.lines);
    s.site.group.remove(s.lines);
    s.site.setDone(s.ds.beatsDone);          // an unfinished problem starts again next time, with nothing sown
    H.dragon.group.scale.setScalar(H.dragon.size);
    S = null; B.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a field that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  /* ---------- one problem: a field, a post, and a plot to set out and sow ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], site = S.site, n = S.den.beats.length, F = H.FIELD;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.busy = true; S.flash = false; S.last = 'w';
    S.model = new H.PlotModel(v);
    site.bloom(false);
    site.set(v);
    clearTags();
    H.workLight = site.at(0, F.NEAR + F.SIDE / 2, 5);
    H.ui.benchSetup({
      sow: true, title: S.den.name, step: 'Plot ' + (i + 1) + ' of ' + n, name: name(),
      tiles: v.tiles.map(function (t) { return { n: t, label: H.plotNum(t), say: H.plotBeds(t) }; })
    });
    refreshUI();
    aimCamera(1.1);                              // once the tools are laid out, so that the field can be framed clear of them
    writeGiven();
    drawOutline();
    perch();
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    var ask = words('ask');
    later(0.9, function () { say(ask, clamp(ask.length / 12, 9, 18)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Seat the hatchling on the tall stone at the far left corner of the wall, looking out over the field. */
  function perch() {
    var d = H.dragon, F = H.FIELD, at = S.site.perch(0.34 * S.size + 0.03);
    d.script(at, S.site.at(2, F.NEAR + F.SIDE / 2, at.y - S.site.y));
    d.resting = true;
  }

  /* ---------- the numbers on the field ---------- */
  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function dropTags(kind) {
    S.tags = S.tags.filter(function (t) { if (t.kind !== kind) return true; H.ui.removeTag(t.el); return false; });
  }
  /* at: the place in the field the tag belongs to, and how high above the earth. dx, dy: which way on the screen it
     stands off from that place (-1, 0 or 1). far: how far, for a tag that gives way when dragon sight is on: then it
     stands off further, so that the small numbers can go between it and its side. */
  function tag(cls, text, at, kind, dx, dy, far) {
    var el = H.ui.makeTag(cls);
    el.textContent = text;
    S.tags.push({ el: el, at: at, kind: kind, dx: dx || 0, dy: dy || 0, far: !!far });
    return el;
  }
  /* Which way on the screen lies outside a side, for someone walking round a plot with the plot on their left. */
  var OUT = { right: [0, 1], up: [1, 0], left: [0, -1], down: [-1, 0] };
  function mid(a, b) { return S.site.on((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.14); }
  /* What does not change while a problem is worked on: the numbers on a marked plot and on a pond, and the board. */
  function writeGiven() {
    var v = S.v, r = v.take, sign = H.plotSign(v);
    ['side', 'pond', 'sign'].forEach(dropTags);
    if (v.plot && !v.hide) H.plotSides(v).forEach(function (s) {
      if (s.text) tag('fside', s.text, mid(s.a, s.b), 'side', -OUT[s.way][0], -OUT[s.way][1], true);
    });
    if (r) {
      tag('fpond', H.plotNum(r[2]), mid([r[0], r[1]], [r[0] + r[2], r[1]]), 'pond', 0, -1, true);
      tag('fpond', H.plotNum(r[3]), mid([r[0], r[1]], [r[0], r[1] + r[3]]), 'pond', 1, 0, true);
    }
    if (sign) tag('fsign', sign, S.site.sign(), 'sign', 0, 0);
  }

  /* How much of the outline is drawn: all of it, or as far as a bed past the wall (a little less where beds are broad). */
  function reach() {
    var v = S.v, m = S.model, bed = S.site.bed, over = Math.min(1, 1.1 / bed), maxX = v.field[0] + over, maxY = v.field[0] + over;
    return { w: Math.max(0, Math.min(m.w, maxX - m.at[0])), h: Math.max(0, Math.min(m.h, maxY - m.at[1])), cutW: m.at[0] + m.w > maxX + 1e-9, cutH: m.at[1] + m.h > maxY + 1e-9 };
  }
  /* Draw the outline as it stands: from the post, so far across and so far up. While one side is not set the other is
     a line. It is never coloured by whether it is right: only a miss turns it red, for a moment. */
  function drawOutline() {
    var m = S.model, v = S.v, site = S.site, x = m.at[0], y = m.at[1], R = reach(), w = R.w, h = R.h, hex = S.flash ? MISS : GOLD, T = 0.1, UP = 0.135;
    function mat(o) { return new THREE.MeshBasicMaterial({ color: hex, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, side: THREE.DoubleSide }); }
    function bar(a, b, thin) { site.bar(S.lines, a, b, thin ? 0.05 : T, UP, mat(thin ? 0.55 : null)); }
    empty(S.lines);
    ['out', 'rope'].forEach(dropTags);
    if (!m.done) {
      if (w > 0 && h > 0) {
        var area = v.tri ? site.wedge(S.lines, x, y, w, h, 0.125, mat(0.2)) : site.slab(S.lines, x, y, w, h, 0.118, mat(0.2));
        area.renderOrder = 1;
        bar([x, y], [x + w, y]); bar([x, y], [x, y + h]);
        if (v.tri) {
          bar([x + w, y], [x, y + h]);
          if (S.sight && !R.cutW && !R.cutH) { bar([x + w, y], [x + w, y + h], true); bar([x, y + h], [x + w, y + h], true); }      // the whole rectangle the half belongs to
        } else {
          if (!R.cutW) bar([x + w, y], [x + w, y + h]);
          if (!R.cutH) bar([x, y + h], [x + w, y + h]);
        }
      } else if (w > 0) bar([x, y], [x + w, y]);
      else if (h > 0) bar([x, y], [x, y + h]);
      /* How far across, under the near side. How far up, beside the left side. A side that is laid out says so on its rope. */
      if (m.w > 0) tag(m.fixed === 'w' ? 'frope' : 'fout', H.plotNum(m.w), mid([x, y], [x + Math.max(w, 0.01), y]), m.fixed === 'w' ? 'rope' : 'out', 0, 1, true);
      if (m.h > 0) tag(m.fixed === 'h' ? 'frope' : 'fout', H.plotNum(m.h), mid([x, y], [x, y + Math.max(h, 0.01)]), m.fixed === 'h' ? 'rope' : 'out', -1, 0, true);
    }
    if (S.sight) showSight();
  }

  /* Frame the whole field from the seaward side, however wide or tall the screen is. The field is put in the gap
     between the words at the top of the screen and the tools at its foot, wherever that gap happens to be. */
  function margin() { return H.camera.aspect < 1 ? 1.25 : 1.9; }
  function aimCamera(dur) {
    var cam = H.camera, F = H.FIELD, tall = cam.aspect < 1, el = (tall ? 66 : 58) * Math.PI / 180;
    var vHalf = cam.fov * Math.PI / 360, hHalf = Math.atan(Math.tan(vHalf) * cam.aspect);
    var vh = root.innerHeight || 1, bench = $('bench').getBoundingClientRect(), hud = $('hud').getBoundingClientRect();
    /* Room is left under the near wall for the number that says how far across the outline goes, and over the far wall for the board. */
    var top = hud.bottom + (tall ? 64 : 80), foot = bench.top > top + 160 ? bench.top - 52 : vh * 0.62, gap = clamp((foot - top) / vh, 0.2, 0.9);
    /* Far enough back for the near wall, which looks the longest, to be in the picture from end to end: and for the
       field to fit between the words and the tools from its near wall to its far one. */
    var Dw = (F.SIDE / 2 + margin()) / Math.tan(hHalf) + F.SIDE / 2 * Math.cos(el);
    var Dh = (F.SIDE + 1.1) * Math.sin(el) / (2 * Math.tan(vHalf) * gap);
    var D = Math.max(Dw, Dh);
    /* How far up the screen from its middle the field should sit, and so how far this side of it the camera must look. */
    var t = clamp((vh / 2 - (top + (foot - top) * 0.5)) / (vh / 2), -0.6, 0.85) * Math.tan(vHalf);
    var look = F.NEAR + F.SIDE / 2 - t * D / Math.max(0.2, Math.sin(el) - t * Math.cos(el));
    H.cam.setOverride(S.site.at(0, look - Math.cos(el) * D, 0.3 + Math.sin(el) * D), S.site.at(0, look, 0.3), dur);
  }
  B.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- setting out and sowing ---------- */
  function doTile(side, t) {
    if (!S || S.busy || S.v.tiles.indexOf(t) < 0) return;
    var res = S.model.add(side, t);
    if (!res.ok) {                             // refused: nothing changes, and it is not a miss
      H.sfx.play('no');
      say(H.plotRefused(res), 6);
      return;
    }
    S.last = side;
    H.sfx.play('pick');
    drawOutline(); refreshUI();
  }
  function doUndo(side) {
    if (!S || S.busy || !S.model.undo(side)) return;
    H.sfx.play('pick');
    drawOutline(); refreshUI();
  }
  function doReset() {
    if (!S || S.busy || S.model.done) return;
    S.model.reset();                           // everything sown in this problem is taken back. The misses so far are kept
    S.site.set(S.v);
    if (S.sight) S.site.lines(true, S.v.tiles.indexOf(0.5) >= 0);
    writeGiven();
    drawOutline();
    H.sfx.play('whoosh');
    refreshUI();
  }
  /* The hatchling breathes on the plot from its corner stone: a stream of sparks, and green where they fall. */
  function breath(rect) {
    var d = H.dragon.pos, site = S.site, c = site.on(rect.x + rect.w / 2, rect.y + rect.h / 2, 0.3), hex = rect.take ? 0x9fe6ff : 0x9ff08a, n, u, q;
    for (n = 0; n < 30; n++) {
      u = Math.random();
      H.fx.emit(H.lerp(d.x, c.x, u), H.lerp(d.y, c.y, u), H.lerp(d.z, c.z, u), (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6, n % 2 ? hex : 0xfff3d6, 0.5 + Math.random() * 0.4, -0.3);
    }
    for (n = 0; n < 24; n++) {
      q = site.on(rect.x + Math.random() * rect.w, rect.y + Math.random() * rect.h, 0.2);
      H.fx.emit(q.x, q.y, q.z, 0, 0.8 + Math.random() * 1.4, 0, hex, 0.6 + Math.random() * 0.5, -0.2);
    }
  }
  function doSow() {
    if (!S || S.busy) return;
    var m = S.model, site = S.site, res = m.sow();
    if (!res.ok && !res.miss) {                // refused: nothing changes, and it is not a miss
      H.sfx.play('no'); H.fx.shake(0.07, 0.25);
      say(H.plotRefused(res), 7);
      return;
    }
    S.busy = true; refreshUI();
    if (res.miss) {                            // a miss: the outline stays exactly as it was set, so that it can be mended a number at a time
      H.sfx.play('no'); H.fx.shake(0.12, 0.35);
      S.flash = true; drawOutline();
      say(H.plotMiss(res), 10);
      later(1.3, function () { S.flash = false; drawOutline(); S.busy = false; refreshUI(); });
      return;
    }
    empty(S.lines); ['out', 'rope', 'num'].forEach(dropTags);
    H.dragon.resting = false;
    breath(res.rect);
    H.sfx.play('whoosh');
    if (m.done && S.beatIndex === S.den.beats.length - 1) site.bloom(true);       // the last plot of a field comes up in flower
    anim(0.8, function (k) { site.sow(m.sown, k); }, function () {
      var c = site.on(res.rect.x + res.rect.w / 2, res.rect.y + res.rect.h / 2, 0.6);
      site.sow(m.sown);
      H.fx.burst(c.x, c.y, c.z, res.rect.take ? 0x9fe6ff : 0xc8f08a, 26, 2.6, 0.8, 1);
      H.sfx.play('good');
      H.dragon.resting = true;
      if (m.done) {
        var after = H.plotAfter(m);
        site.post(null);
        later(0.5, function () { say(after, 10); });
        later(0.6, beatComplete);
        return;
      }
      site.post(m.at[0], m.at[1]);             // more to come: the next piece of a plot with a bend, or the pond
      say(H.plotPiece(res), 8);
      drawOutline();
      later(0.5, function () { S.busy = false; refreshUI(); });
    }, ease.out);
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  /* Small numbers that count the beds along a side, one to each bed and a half sign on half a bed that is left over.
     They begin at the end nearer the post. mine: the side is the outline's, and its numbers go outside it, in gold.
     The numbers of a marked plot, or of a pond, go inside it. */
  function numbers(a, b, way, mine) {
    var len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), from = way === 'right' || way === 'up' ? a : b, sx = way === 'right' || way === 'left' ? 1 : 0, sy = 1 - sx;
    var n = Math.floor(len + 1e-9), out = OUT[way], k = mine ? 1 : -1, i, c;
    for (i = 0; i < n; i++) {
      c = S.site.on(from[0] + sx * (i + 0.5), from[1] + sy * (i + 0.5), 0.14);
      tag(mine ? 'fnum mine' : 'fnum', String(i + 1), c, 'num', out[0] * k, out[1] * k);
    }
    if (len - n > 0.25) tag(mine ? 'fnum mine' : 'fnum', '½', S.site.on(from[0] + sx * (n + 0.25), from[1] + sy * (n + 0.25), 0.14), 'num', out[0] * k, out[1] * k);
  }
  /* Dragon sight: the bed lines over the whole field, and the beds numbered along the sides of the marked plot and of
     the outline as it stands. It never says how many beds the outline holds, or how long its fence is. */
  function showSight() {
    var v = S.v, m = S.model, r = v.take, R = reach(), x = m.at[0], y = m.at[1];
    dropTags('num');
    S.site.lines(true, v.tiles.indexOf(0.5) >= 0);
    if (v.plot && !v.hide) H.plotSides(v).forEach(function (s) { if (s.way !== 'slant') numbers(s.a, s.b, s.way, false); });
    if (r) { numbers([r[0], r[1]], [r[0] + r[2], r[1]], 'right', false); numbers([r[0], r[1] + r[3]], [r[0], r[1]], 'down', false); }
    if (m.done) return;
    if (R.w > 0) numbers([x, y], [x + R.w, y], 'right', true);
    if (R.h > 0) numbers([x, y + R.h], [x, y], 'down', true);
  }
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      /* Dragon sight draws the lines and numbers the beds. Counting them, and working out the sides, are still the child's to do. */
      S.sight = true;
      H.sfx.play('sight');
      drawOutline();
      say(H.plotSight(S.model), 12);
    } else {
      var dreams = S.den.dreams;
      H.ui.openDream(S.v.dream || dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'field');
    }
    refreshUI();
  }

  /* ---------- finishing ---------- */
  function beatComplete() {
    var ds = S.ds;
    ds.mistakes += S.model.mistakes;
    ds.maxHint = Math.max(ds.maxHint, S.hint);
    ds.beatsDone = S.beatIndex + 1;
    ds.fills = [];
    S.model.mistakes = 0;
    H.save();
    if (ds.beatsDone < S.den.beats.length) {
      later(5.6, function () { loadBeat(ds.beatsDone); });        // time to read what the plot came to
    } else {
      var den = S.den;
      S.finishing = true;
      later(4.8, function () { B.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  function refreshUI() {
    if (!S) return;
    var m = S.model, v = S.v, open = !S.busy && !m.done;
    H.ui.benchRefresh({
      sow: true, rune: H.escapeHTML(S.beat.rune(v)), tip: H.plotTip(m), hint: S.hint, idle: open,
      tiles: v.tiles.map(function () { return open; }), fixed: m.fixed, take: m.taking,
      unacross: open && m.sum.w.length > 0, unup: open && m.sum.h.length > 0, go: open && m.ready(),
      across: m.w > 0 ? H.plotNum(m.w) : '?', up: m.h > 0 ? H.plotNum(m.h) : '?',
      acrossHow: m.sum.w.length > 1 ? m.sum.w.map(H.plotNum).join(' + ') : '', upHow: m.sum.h.length > 1 ? m.sum.h.map(H.plotNum).join(' + ') : ''
    });
  }

  B.act = function (what, arg) {
    if (!S) return;
    if (what === 'across') doTile('w', arg);
    else if (what === 'up') doTile('h', arg);
    else if (what === 'unacross') doUndo('w');
    else if (what === 'unup') doUndo('h');
    else if (what === 'sow') doSow();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) B.leave(false); }
  };

  B.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code), up = ROW.indexOf(code);
    if (m && +m[1] >= 1 && +m[1] <= S.v.tiles.length) doTile('w', S.v.tiles[+m[1] - 1]);      // the number keys add across, and the row of letters under them adds up
    else if (up >= 0 && up < S.v.tiles.length) doTile('h', S.v.tiles[up]);
    else if (code === 'Backspace' || code === 'KeyB') doUndo(S.last);
    else if (code === 'KeyH') doHint();         // sowing has no key: a stray press would cost a miss
    else if (code === 'Escape') B.act('leave');
  };
  B.tap = function () {};

  B.session = function () { return S; };      // for tests

  /* Per frame: keep every number by its place. A tag stands off from its place by so many pixels, whatever the size
     of the screen, so that it never covers the side it measures. */
  B.update = function () {
    if (!S) return;
    var list = S.tags, small = narrow(), near = small ? 12 : 15, far = S.sight ? (small ? 27 : 33) : (small ? 14 : 18), i, T, p, off;
    for (i = 0; i < list.length; i++) {
      T = list[i]; p = H.ui.project(tmpA.copy(T.at));
      if (!p.ok) { T.el.style.display = 'none'; continue; }
      T.el.style.display = 'flex';
      off = T.far ? far : near;
      T.el.style.transform = 'translate(' + (p.x + T.dx * off).toFixed(1) + 'px,' + (p.y + T.dy * off).toFixed(1) + 'px) translate(-50%,-50%)';
    }
  };
})(window);
