/* The tile court puzzle, for the Scale power. The rules live in ratio.js, and the courts themselves are built in world.js.
   This file runs one visit to a court: it shows the pattern on the slab and what the court has room for, grows or
   shrinks the pattern when the hatchling breathes on it, lays the tiles, and gives the hatchling's hints.

   A place on the floor is (u, v): u metres to the right and v metres towards the middle of the isle. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, ease = H.ease;
  var C = H.court = { active: false };
  var S = null;                            // the visit in progress
  var tmpA = new THREE.Vector3();

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A court's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the court. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  function hexes(a, b) { return H.tileHexes(H.ratioCells(a, b, !!S.v.sort)); }

  /* ---------- starting and leaving ---------- */
  C.start = function (den) {
    if (C.active || H.puzzle.active || H.beam.active || (H.weigh && H.weigh.active)) return false;
    var st = H.state, ds = H.replay.record(den), court = den.court, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this court's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== court.level) H.fx.shake(0.25, 0.5);
    }
    court.level = ds.level;
    S = { den: den, ds: ds, court: court, level: ds.level, busy: true, hint: 0, tags: [] };
    den.stones.forEach(function (s) { s.beam.visible = false; });       // the den stone's tall light would cross the view
    C.active = true;
    H.setMode('puzzle');
    var stand = court.at(0.95, -9.05);
    H.placePlayer(stand.x, stand.z, Math.atan2(court.x - stand.x, court.z - stand.z));
    p.frozen = true;
    H.ui.showBench(true);
    loadBeat(ds.beatsDone);
    return true;
  };

  C.leave = function (done) {
    if (!S) return;
    var s = S;
    if (!done) {
      s.ds.mistakes += s.model.mistakes;
      s.ds.maxHint = Math.max(s.ds.maxHint, s.hint);
    }
    clearTags();
    s.court.setDone(s.ds.beatsDone);          // an unfinished floor starts again next time, with its pattern as it was
    S = null; C.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a court that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function tag(cls, u, v) {
    var el = H.ui.makeTag(cls);
    S.tags.push({ el: el, at: S.court.at(u, v, 0.45) });
    return el;
  }

  /* ---------- one floor: a pattern on the slab, and a court to lay it in ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], court = S.court, T = H.TILE, far = T.MID + 5 * T.PITCH + 0.75;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.busy = true;
    S.model = new H.RatioModel(v);
    S.goal = H.ratioGoal(v.goal);
    clearTags();
    court.ghost.draw([]); court.bed.draw([]);
    court.showGoal(v.goal);
    anim(0.6, function (k) { court.slab.draw(hexes(v.pat[0], v.pat[1]), 0, k); }, null, ease.back);
    /* Numbers over the slab: how many of each colour, and how many in all. One over the court: what it has room for. */
    S.tSky = tag('tile sky', T.SLAB - 1.05, far);
    S.tSun = tag('tile sun', T.SLAB + 1.05, far);
    S.tAll = tag('tile all', T.SLAB, T.MID - 5 * T.PITCH - 0.5);       // the total goes on the near side, under the slab
    S.tGoal = tag('ask room', T.BED, far);
    showCounts();
    H.workLight = court.at(0, T.MID, 4.5);
    aimCamera(1.1);
    H.ui.benchSetup({
      court: true, title: S.den.name, step: 'Floor ' + (i + 1) + ' of ' + S.den.beats.length, name: name(),
      ops: v.ops.map(function (op) { return { op: op, label: H.opText(op), say: H.opWords(op) }; })
    });
    perch();
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    refreshUI();
    var ask = words('ask');
    later(0.9, function () { say(ask, H.clamp(ask.length / 13, 9, 15)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Seat the hatchling on the dry fountain at the far side, looking back over the two beds at the child.
     From there even a full-grown dragon hides none of the tiles. */
  function perch() {
    var d = H.dragon, up = Math.max(1.75, 0.95 + 0.42 * d.size);
    d.script(S.court.at(0, 5.6, up), S.court.at(0, -3, up));
  }
  /* Write the numbers on the tags. */
  function showCounts() {
    var m = S.model, g = S.goal;
    S.tSky.textContent = m.a + ' sky';
    S.tSun.textContent = m.b + ' sun';
    S.tAll.textContent = (m.a + m.b) + ' in all';
    S.tSky.style.visibility = S.tSun.style.visibility = S.tAll.style.visibility = m.laid ? 'hidden' : 'visible';       // the slab is empty once its tiles are laid
    if (m.laid) S.tGoal.textContent = m.a + ' sky, ' + m.b + ' sun';
    else if (S.sight) S.tGoal.textContent = S.want[0] + ' sky, ' + S.want[1] + ' sun';
    else S.tGoal.textContent = 'room for ' + g.need + (g.what === 'all' ? ' in all' : ' ' + g.what);
  }

  /* Frame the two beds from the seaward side, however wide or tall the screen is. */
  function aimCamera(dur) {
    var cam = H.camera, R = 5.6, tall = cam.aspect < 1, el = (tall ? 66 : 54) * Math.PI / 180;
    var hHalf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), vHalf = cam.fov * Math.PI / 360;
    var D = Math.max((R + 0.6) / Math.tan(hHalf), (R + 1) * Math.sin(el) / Math.tan(vHalf) * (tall ? 1.25 : 1.5));
    var look = tall ? -1.7 : -1.3;              // look a little this side of the beds: the tools cover the foot of the screen
    H.cam.setOverride(S.court.at(0, look - Math.cos(el) * D, 0.3 + Math.sin(el) * D), S.court.at(0, look, 0.3), dur);
  }
  C.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- growing, shrinking and laying ---------- */
  /* The hatchling breathes on the slab. */
  function breath() {
    var d = H.dragon.pos, c = S.court.at(H.TILE.SLAB, H.TILE.MID, 0.4), hex = H.dragon.fire.trail, n, u;
    for (n = 0; n < 26; n++) {
      u = Math.random();
      H.fx.emit(H.lerp(d.x, c.x, u), H.lerp(d.y, c.y, u), H.lerp(d.z, c.z, u), (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6, n % 2 ? hex : 0xfff3d6, 0.5 + Math.random() * 0.4, -0.3);
    }
  }
  /* Redraw the slab from one pattern to another: tiles that go shrink away, and tiles that come grow in. */
  function morph(a0, b0, done) {
    var m = S.model, court = S.court, old = hexes(a0, b0), now = hexes(m.a, m.b), n0 = a0 + b0, n1 = m.a + m.b, keep;
    /* Laid copy by copy, a pattern keeps its first tiles when it changes size. Sorted, only its first sky tiles stay put. */
    keep = S.v.sort ? Math.min(a0, m.a) : Math.min(n0, n1);
    if (n1 < n0 || S.v.sort) {
      anim(0.24, function (k) { court.slab.draw(old, keep, 1 - k); }, function () {
        anim(0.26, function (k) { court.slab.draw(now, keep, k); }, function () { court.slab.draw(now); done(); }, ease.out);
      }, ease.inOut);
    } else anim(0.45, function (k) { court.slab.draw(now, keep, k); }, function () { court.slab.draw(now); done(); }, ease.back);
  }
  function settle() { showCounts(); S.busy = false; refreshUI(); }

  function doOp(op) {
    if (!S || S.busy || S.v.ops.indexOf(op) < 0) return;
    var m = S.model, a0 = m.a, b0 = m.b, res = m.apply(op);
    if (!res.ok) {                             // refused: nothing changes, and it is not a miss
      H.sfx.play('no'); H.fx.shake(0.07, 0.25);
      say(H.ratioRefused(res, a0, b0), 6);
      return;
    }
    S.busy = true; refreshUI();
    breath();
    H.sfx.play(op > 0 ? 'whoosh' : 'cut');
    morph(a0, b0, settle);
  }
  function doUndo() {
    if (!S || S.busy) return;
    var m = S.model, a0 = m.a, b0 = m.b;
    if (!m.undo()) return;
    S.busy = true; refreshUI();
    H.sfx.play('pick');
    morph(a0, b0, settle);
  }
  function doReset() {
    if (!S || S.busy) return;
    var m = S.model, a0 = m.a, b0 = m.b;
    if (m.laid) return;
    m.reset();
    S.busy = true; refreshUI();
    H.sfx.play('whoosh');
    morph(a0, b0, settle);
  }
  function doLay() {
    if (!S || S.busy) return;
    var m = S.model, court = S.court, v = S.v, res = m.lay(), list;
    if (!res.ok) {
      H.sfx.play('no'); H.fx.shake(0.12, 0.35);
      say(H.ratioMiss(res), 7);
      refreshUI();
      return;
    }
    S.busy = true; refreshUI();
    list = hexes(m.a, m.b);
    court.ghost.draw([]); court.sockets.draw([]);
    H.sfx.play('whoosh');
    /* The tiles leave the slab and settle in the court. */
    anim(0.75, function (k) { court.slab.draw(list, 0, 1 - k); court.bed.draw(list, 0, k); }, function () {
      var w = court.at(H.TILE.BED, H.TILE.MID, 0.6), after = H.ratioAfter(v, m.a, m.b);
      court.slab.draw([]); court.bed.draw(list);
      H.fx.burst(w.x, w.y, w.z, 0xffe9a8, 30, 3, 0.9, 1);
      H.sfx.play('good');
      showCounts();
      later(0.5, function () { say(after, 8); });
      later(0.6, beatComplete);
    }, ease.out);
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  function doHint() {
    if (!S || S.busy) return;
    var v = S.v, a = v.pat[0], b = v.pat[1];
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      /* Dragon sight shows the court as it will be when it is whole. Making the pattern match is still the child's to do. */
      (H.ratioSolve(v) || []).forEach(function (op) { var k = Math.abs(op); if (op > 0) { a *= k; b *= k; } else { a /= k; b /= k; } });
      S.sight = true; S.want = [a, b];
      S.court.ghost.draw(hexes(a, b));
      showCounts();
      H.sfx.play('sight');
      say('Dragon sight! The court shows how it will look when it is whole: ' + H.tilesText(a, 'sky') + ' and ' + H.tilesText(b, 'sun') + '. Make the pattern on the slab match.', 11);
    } else {
      var dreams = (v.words && S.den.dreamsWords) || S.den.dreams;
      H.ui.openDream(dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'court');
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
      later(5.2, function () { loadBeat(ds.beatsDone); });        // time to read what the tiles have shown
    } else {
      var den = S.den;
      S.finishing = true;
      later(4.4, function () { C.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  function trailHTML() {
    var t = S.model.trail, f = S.model.factor();
    if (!t.length) return '';
    return H.escapeHTML(t.map(H.opText).join('  ') + (t.length > 1 ? '  =  ' + (f[1] === 1 ? '×' + f[0] : (f[0] === 1 ? '÷' + f[1] : '×' + f[0] + ' ÷' + f[1])) : ''));
  }
  function refreshUI() {
    if (!S) return;
    var m = S.model, busy = S.busy, f = m.factor(), tip;
    if (m.laid) tip = 'The tiles are laid.';
    else if (!m.trail.length) tip = 'Grow the pattern or shrink it. Both colours always change together.';
    else if (f[0] === 1 && f[1] === 1) tip = 'The pattern is the size it began.';
    else if (f[1] === 1) tip = 'The pattern is ' + f[0] + ' times as big as it began. Lay it when it fits.';
    else if (f[0] === 1) tip = 'The pattern has been shared by ' + f[1] + '. Lay it when it fits.';
    else tip = 'The pattern is ' + f[0] + ' times as big, shared by ' + f[1] + '. Lay it when it fits.';
    H.ui.benchRefresh({
      court: true, rune: trailHTML(), tip: tip, hint: S.hint, idle: !busy && !m.laid,
      ops: S.v.ops.map(function () { return !busy && !m.laid; }), undo: !busy && !m.laid && m.trail.length > 0, go: !busy && !m.laid
    });
  }

  C.act = function (what, arg) {
    if (!S) return;
    if (what === 'op') doOp(arg);
    else if (what === 'undo') doUndo();
    else if (what === 'lay') doLay();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) C.leave(false); }
  };

  C.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m && +m[1] >= 1 && +m[1] <= S.v.ops.length) doOp(S.v.ops[+m[1] - 1]);
    else if (code === 'Backspace' || code === 'KeyB') doUndo();
    else if (code === 'KeyH') doHint();         // laying the tiles has no key: a stray press would cost a miss
    else if (code === 'Escape') C.act('leave');
  };
  C.tap = function () {};

  C.session = function () { return S; };      // for tests

  /* Per frame: keep the numbers over their beds. */
  C.update = function () {
    if (!S) return;
    for (var i = 0; i < S.tags.length; i++) H.ui.placeTag(S.tags[i].el, tmpA.copy(S.tags[i].at), true);
  };
})(window);
