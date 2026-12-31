/* The balance puzzle, for the Balance power. The rules live in balance.js, and the balances themselves are built in world.js.
   This file runs one visit to a balance: it shows what lies on the two pans, lifts or shares when the hatchling
   breathes on them, takes the weight the child names for one pod, weighs it, and gives the hatchling's hints.

   A place on the floor is (u, v): u metres to the right and v metres towards the middle of the isle. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, ease = H.ease;
  var B = H.weigh = { active: false };
  var S = null;                            // the visit in progress
  var tmpA = new THREE.Vector3();
  var GOLD = 0xffd24a, HEAPS = [0xdfe3ea, 0x6fb0ea];
  var POD_PIC = '<i class="ic pod"></i>';

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A balance's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the balance. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  function total() { return S.sum.reduce(function (s, n) { return s + n; }, 0); }
  function snap(m) { return { L: m.L.slice(), R: m.R.slice(), bags: m.bags }; }
  function golds(n) { var a = [], i; for (i = 0; i < n; i++) a.push(GOLD); return a; }

  /* ---------- starting and leaving ---------- */
  B.start = function (den) {
    if (B.active || H.puzzle.active || H.beam.active || H.court.active) return false;
    var st = H.state, ds = H.replay.record(den), site = den.balance, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this balance's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== site.level) H.fx.shake(0.25, 0.5);
    }
    site.level = ds.level;
    S = { den: den, ds: ds, site: site, level: ds.level, busy: true, hint: 0, tags: [], sum: [] };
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
    s.site.setDone(s.ds.beatsDone);          // an unfinished weighing starts again next time, with its pans as they were
    S = null; B.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a balance that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function tag(cls, u, v, up) {
    var el = H.ui.makeTag(cls);
    S.tags.push({ el: el, at: S.site.at(u, v, up) });
    return el;
  }

  /* ---------- one weighing: pods and stones on two pans ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], site = S.site, A = H.SEESAW, near = A.MID - H.PAN.D / 2 - 0.5;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.gold = null; S.busy = true; S.sum = [];
    S.model = new H.BalanceModel(v);
    clearTags();
    site.tip(0);
    anim(0.6, function (k) { site.draw(v.L, v.R, v.bags || 0, null, { L: { k: k, pods: 0, stones: 0, all: true }, R: { k: k, pods: 0, stones: 0 } }); },
      function () { draw(); }, ease.back);
    /* What lies on each pan is written in front of it, and a sign between them says whether they balance.
       The three read across as one line: this, equals, that. */
    S.tL = tag('pan', -A.ARM, near, 0.5);
    S.tR = tag('pan', A.ARM, near, 0.5);
    S.tEq = tag('pan eq', 0, near, 0.5);
    showCounts();
    H.workLight = site.at(0, A.MID, 4.5);
    H.ui.benchSetup({
      weigh: true, title: S.den.name, step: 'Weighing ' + (i + 1) + ' of ' + S.den.beats.length, name: name(), tiles: v.tiles,
      ops: v.ops.map(function (op) { return { op: op, kind: H.balOp(op).kind, label: H.balOpText(op), say: H.balOpWords(op) }; })
    });
    perch();
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    refreshUI();
    aimCamera(1.1);                              // once the tools are laid out, so that the pans can be framed clear of them
    var ask = words('ask');
    later(0.9, function () { say(ask, H.clamp(ask.length / 12, 9, 18)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Seat the hatchling on its perch beyond the bough, looking back over the pans at the child. */
  function perch() {
    var d = H.dragon, up = 0.62 + 0.42 * d.size;
    d.script(S.site.at(0, 4.9, up), S.site.at(0, -3, up));
  }
  /* Write on the tags what lies on each pan. */
  function showCounts() {
    var m = S.model;
    S.tL.textContent = H.balTag(m.L[0], m.L[1], m.bags);
    S.tR.textContent = H.balTag(m.R[0], m.R[1], 0);
    S.tEq.textContent = '=';
    S.tEq.classList.remove('off');
  }

  /* With dragon sight, some things glow: whatever lies on both pans and could be lifted from both, or the stones
     in as many equal heaps as there are pods, or baskets, to share them between. Returns the colours, and what to say of them. */
  function sight() {
    var m = S.model, L = m.L, R = m.R, cp = Math.min(L[0], R[0]), cs = Math.min(L[1], R[1]), out = { tint: null, text: '' }, heaps, onRight;
    function last(n, count, plain) { var a = [], i; for (i = 0; i < n; i++) a.push(i >= n - count ? GOLD : plain); return a; }
    function heaped(n, k) { var a = [], i; for (i = 0; i < n; i++) a.push(HEAPS[Math.floor(i / (n / k)) % 2]); return a; }
    if (m.alone() != null) { out.text = 'A pod is alone on its pan. Count the stones that balance it.'; return out; }
    if (m.bags > 1) {
      if (R[0] % m.bags === 0 && R[1] % m.bags === 0 && R[0] === 0) {
        out.tint = { R: { stones: heaped(R[1], m.bags) } };
        out.text = 'The stones on the right show as ' + m.bags + ' equal heaps, one for each basket. Share both pans, and one basket balances one heap.';
      } else out.text = 'The right pan will not share out between ' + m.bags + ' baskets. Untie them, and see what lies loose on both pans.';
      return out;
    }
    if (cp || cs) {
      out.tint = { L: { pods: last(L[0], cp, H.POD_HEX), stones: last(L[1], cs, null) }, R: { pods: last(R[0], cp, H.POD_HEX), stones: last(R[1], cs, null) } };
      out.text = 'What lies on both pans glows gold: ' + (cp ? (cp === 1 ? 'a pod' : cp + ' pods') : '') + (cp && cs ? ' and ' : '') + (cs ? (cs === 1 ? '1 stone' : cs + ' stones') : '') +
        ' on each. Lift the same from both, and the balance stays level.';
      return out;
    }
    onRight = L[0] > 0; heaps = onRight ? L[0] : R[0];
    out.tint = onRight ? { R: { stones: heaped(R[1], heaps) } } : { L: { stones: heaped(L[1], heaps) } };
    out.text = 'The stones show as ' + heaps + ' equal heaps, one for each pod. Share both pans until one pod stands alone.';
    return out;
  }
  /* Draw the pans as they stand. */
  function draw() {
    var m = S.model;
    S.site.draw(m.L, m.R, m.bags, S.gold ? S.gold : (S.sight ? sight().tint : null));
  }

  /* Frame the bough and both pans from the seaward side, however wide or tall the screen is. The pans are put in the
     gap between the words at the top of the screen and the tools at its foot, wherever that gap happens to be. */
  function aimCamera(dur) {
    var cam = H.camera, R = 4.9, tall = cam.aspect < 1, el = (tall ? 62 : 48) * Math.PI / 180, A = H.SEESAW;
    var vHalf = cam.fov * Math.PI / 360, hHalf = Math.atan(Math.tan(vHalf) * cam.aspect);
    var D = Math.max((R + 0.6) / Math.tan(hHalf), tall ? 9 : 6.5);      // near enough for both pans to fill the width of the screen
    var vh = root.innerHeight || 1, bench = document.getElementById('bench').getBoundingClientRect(), hud = document.getElementById('hud').getBoundingClientRect();
    var top = hud.bottom + (tall ? 70 : 96), foot = bench.top > top + 120 ? bench.top : vh * 0.62;
    /* How far up the screen from its middle the pans should sit, and so how far this side of them the camera must look. */
    var t = H.clamp((vh / 2 - (top + (foot - top) * 0.42)) / (vh / 2), -0.6, 0.85) * Math.tan(vHalf);
    var look = A.MID - t * D / Math.max(0.2, Math.sin(el) - t * Math.cos(el));
    H.cam.setOverride(S.site.at(0, look - Math.cos(el) * D, 0.8 + Math.sin(el) * D), S.site.at(0, look, 0.8), dur);
  }
  B.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- lifting, sharing and weighing ---------- */
  /* The hatchling breathes on both pans at once. */
  function breath() {
    var d = H.dragon.pos, hex = H.dragon.fire.trail, A = H.SEESAW;
    [-A.ARM, A.ARM].forEach(function (u) {
      var c = S.site.at(u, A.MID, 1.1), n, k;
      for (n = 0; n < 16; n++) {
        k = Math.random();
        H.fx.emit(H.lerp(d.x, c.x, k), H.lerp(d.y, c.y, k), H.lerp(d.z, c.z, k), (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.2, (Math.random() - 0.5) * 1.6, n % 2 ? hex : 0xfff3d6, 0.5 + Math.random() * 0.4, -0.3);
      }
    });
  }
  /* Redraw the pans from how they were to how they are: what goes shrinks away, and what comes grows in. */
  function morph(a, done) {
    var m = S.model, site = S.site, same = a.bags === m.bags;
    var keep = {
      L: { pods: same ? Math.min(a.L[0], m.L[0]) : 0, stones: same ? Math.min(a.L[1], m.L[1]) : 0, all: !same },
      R: { pods: Math.min(a.R[0], m.R[0]), stones: Math.min(a.R[1], m.R[1]) }
    };
    function grow(k) { return { L: { k: k, pods: keep.L.pods, stones: keep.L.stones, all: keep.L.all }, R: { k: k, pods: keep.R.pods, stones: keep.R.stones } }; }
    anim(0.24, function (k) { site.draw(a.L, a.R, a.bags, null, grow(1 - k)); }, function () {
      anim(0.26, function (k) { site.draw(m.L, m.R, m.bags, null, grow(k)); }, function () { draw(); done(); }, ease.out);
    }, ease.inOut);
  }
  function settle() { showCounts(); S.busy = false; refreshUI(); }

  function doOp(op) {
    if (!S || S.busy || S.v.ops.indexOf(op) < 0) return;
    var m = S.model, was = snap(m), res = m.apply(op), kind = H.balOp(op).kind;
    if (!res.ok) {                             // refused: nothing changes, and it is not a miss
      H.sfx.play('no'); H.fx.shake(0.07, 0.25);
      say(H.balRefused(res), 7);
      return;
    }
    S.busy = true; refreshUI();
    breath();
    H.sfx.play(kind === 'd' ? 'cut' : (kind === 'u' ? 'pick' : 'whoosh'));
    morph(was, settle);
  }
  function doUndo() {
    if (!S || S.busy) return;
    var m = S.model, was = snap(m);
    if (!m.undo()) return;
    S.busy = true; refreshUI();
    H.sfx.play('pick');
    morph(was, settle);
  }
  function doReset() {
    if (!S || S.busy) return;
    var m = S.model, was = snap(m);
    if (m.solved) return;
    m.reset(); S.sum = [];
    S.busy = true; refreshUI();
    H.sfx.play('whoosh');
    morph(was, settle);
  }
  /* The child adds up what one pod weighs. */
  function doTile(n) {
    if (!S || S.busy || S.v.tiles.indexOf(n) < 0) return;
    if (total() + n > H.BAL.MAX) { say('No pod here is as heavy as that. Take a number back first.', 4); return; }
    S.sum.push(n);
    H.sfx.play('pick');
    refreshUI();
  }
  function doUntile() {
    if (!S || S.busy || !S.sum.length) return;
    S.sum.pop();
    H.sfx.play('pick');
    refreshUI();
  }
  function doWeigh() {
    if (!S || S.busy) return;
    var m = S.model, site = S.site, g = total(), res, way, A = H.SEESAW;
    if (!g) { say('Add up what one pod weighs first.', 4); return; }
    res = m.weigh(g);
    S.busy = true; refreshUI();
    S.tL.textContent = 'weighs ' + res.left; S.tR.textContent = 'weighs ' + res.right;
    H.sfx.play('whoosh');
    if (!res.ok) {
      /* The pans are weighed with pods of the weight that was named: the heavier one sinks. */
      way = res.left > res.right ? 1 : -1;
      S.tEq.textContent = '≠'; S.tEq.classList.add('off');
      anim(0.45, function (k) { site.tip(way * k); }, function () {
        H.sfx.play('no'); H.fx.shake(0.12, 0.35);
        say(H.balMiss(res), 9);
        later(2.6, function () {
          anim(0.5, function (k) { site.tip(way * (1 - k)); }, function () { site.tip(0); settle(); }, ease.inOut);
        });
      }, ease.out);
      return;
    }
    /* The right weight: the bough does not stir, and every pod opens. */
    S.gold = { L: m.L[0] ? { pods: golds(m.L[0]) } : null, R: m.R[0] ? { pods: golds(m.R[0]) } : null };
    anim(0.5, function (k) { site.tip(Math.sin(k * Math.PI * 3) * 0.12 * (1 - k)); }, function () {
      var after = H.balAfter(S.v);
      site.tip(0);
      draw();
      [-A.ARM, A.ARM].forEach(function (u) { var w = site.at(u, A.MID, 1.3); H.fx.burst(w.x, w.y, w.z, 0xffe9a8, 22, 2.6, 0.9, 1); });
      H.sfx.play('good');
      later(0.5, function () { say(after, 9); });
      later(0.6, beatComplete);
    }, ease.out);
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      /* Dragon sight shows what can be done next. Doing it, and naming the weight, are still the child's to do. */
      S.sight = true;
      draw();
      H.sfx.play('sight');
      say('Dragon sight! ' + sight().text, 12);
    } else {
      var dreams = S.den.dreams;
      H.ui.openDream(dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'weigh');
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
      later(5.4, function () { loadBeat(ds.beatsDone); });        // time to read the check
    } else {
      var den = S.den;
      S.finishing = true;
      later(4.6, function () { B.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  /* The balance in writing: with the letter x where the level uses it, and with a picture of a pod where it does not. */
  function runeHTML() {
    var m = S.model;
    return S.v.sym ? H.escapeHTML(H.balEq(m.L, m.R, m.bags)) : H.balEq(m.L, m.R, m.bags, POD_PIC, ' ');
  }
  function refreshUI() {
    if (!S) return;
    var m = S.model, busy = S.busy, sum = total(), open = !busy && !m.solved, tip;
    if (m.solved) tip = 'The pods are open.';
    else if (m.alone() != null) tip = 'A pod is alone on its pan. Add up what one pod weighs, then weigh it.';
    else if (!m.trail.length) tip = 'The breath does the same to both pans, so the balance stays level.';
    else tip = H.balDone(m.trail[m.trail.length - 1]) + ' The balance is still level.';
    H.ui.benchRefresh({
      weigh: true, rune: runeHTML(), tip: tip, hint: S.hint, idle: open, sum: sum,
      ops: S.v.ops.map(function () { return open; }), undo: open && m.trail.length > 0,
      tiles: S.v.tiles.map(function (t) { return open && sum + t <= H.BAL.MAX; }), untile: open && S.sum.length > 0, go: open && sum > 0
    });
  }

  B.act = function (what, arg) {
    if (!S) return;
    if (what === 'panop') doOp(arg);
    else if (what === 'undo') doUndo();
    else if (what === 'tile') doTile(arg);
    else if (what === 'untile') doUntile();
    else if (what === 'weigh') doWeigh();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) B.leave(false); }
  };

  B.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m && +m[1] >= 1 && +m[1] <= S.v.ops.length) doOp(S.v.ops[+m[1] - 1]);
    else if (code === 'Backspace' || code === 'KeyB') doUndo();
    else if (code === 'KeyH') doHint();         // weighing has no key: a stray press would cost a miss
    else if (code === 'Escape') B.act('leave');
  };
  B.tap = function () {};

  B.session = function () { return S; };      // for tests

  /* Per frame: keep the words over their pans. */
  B.update = function () {
    if (!S) return;
    for (var i = 0; i < S.tags.length; i++) H.ui.placeTag(S.tags[i].el, tmpA.copy(S.tags[i].at), true);
  };
})(window);
