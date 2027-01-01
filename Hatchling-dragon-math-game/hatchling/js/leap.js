/* The pier puzzle, for the Leap power. The rules live in line.js, and the piers themselves are built in world.js.
   This file runs one visit to a pier: it writes the numbers along it, takes the jump tiles the child chooses, sends
   the hatchling along the pier by their sum, lights the lantern it lands under or brings it back, and gives the
   hatchling's hints.

   How a pier is shown. All of it, always: a number line is only a number line if both its ends can be seen. A pier has
   between 11 marks and 121 and is always the same length, so its planks are broad where the marks are few and narrow
   where they are many, and every fifth and tenth plank is longer, as on a ruler (world.js). The camera stands back
   until both ends are in the picture, however narrow the screen. Numbers are written as tags over the picture: on the
   far side, the boards of the posts and the lanterns; on the near side, hanging below the planks, the mark the
   hatchling stands on, the mark it began on, a mark it has just landed on by mistake, and the golden stones of dragon
   sight. Where the posts stand too close on the screen for every board to be read, every second, fifth or tenth one
   is written. Near-side numbers that would lie on top of each other are set out in rows.

   A place beside the pier is (u, v): u metres to the right and v metres towards the middle of the isle. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp, ease = H.ease;
  var B = H.leap = { active: false };
  var S = null;                            // the visit in progress
  var tmpA = new THREE.Vector3();
  var GOLD = 0xffd98a, SMALL = 1.25;       // SMALL: the biggest a dragon is drawn while it stands on a pier
  var $ = function (id) { return document.getElementById(id); };

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A pier's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the pier. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  /* A place beside the pier, in the pier's own frame: what is drawn for this visit hangs from the pier itself. */
  function loc(u, v, up) { return new THREE.Vector3(-u, up || 0, v); }
  function empty(g) {
    while (g.children.length) {
      var c = g.children[0];
      g.remove(c);
      if (c.geometry && c.geometry !== H.BOX) c.geometry.dispose();
      if (c.material) c.material.dispose();
    }
  }

  /* ---------- starting and leaving ---------- */
  B.start = function (den) {
    if (B.active || H.mode !== 'play') return false;
    var st = H.state, ds = H.replay.record(den), site = den.pier, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this pier's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== site.level) H.fx.shake(0.25, 0.5);
    }
    site.level = ds.level;
    S = { den: den, ds: ds, site: site, level: ds.level, busy: true, hint: 0, tags: [], way: 1, group: new THREE.Group(), lights: new THREE.Group(), trail: new THREE.Group(), stones: new THREE.Group() };
    S.group.add(S.lights); S.group.add(S.trail); S.group.add(S.stones);
    site.group.add(S.group);
    /* On a pier the hatchling stands among the numbers. A full-grown dragon would hide them, so here it draws itself in. */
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
    empty(s.lights); empty(s.trail); empty(s.stones);
    s.site.group.remove(s.group);
    s.site.setDone(s.ds.beatsDone);          // an unfinished problem starts again next time, with its lanterns dark
    H.dragon.group.scale.setScalar(H.dragon.size);
    S = null; B.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a pier that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  /* ---------- one problem: a stretch of number line, the hatchling on one mark, and dark lanterns at others ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], site = S.site, n = S.den.beats.length;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.busy = true; S.way = 1;
    S.model = new H.LineModel(v);
    site.glow(false);
    site.set(v);
    empty(S.trail); empty(S.stones);
    dropTags('land'); dropTags('stone');
    H.workLight = site.at(0, H.PIER.MID, 5);
    H.ui.benchSetup({
      leap: true, title: S.den.name, step: 'Part ' + (i + 1) + ' of ' + n, name: name(),
      tiles: v.tiles.map(function (t) { return { n: t, label: H.lineJump(t), say: 'Add a jump of ' + H.lineJumpWords(t) }; })
    });
    refreshUI();
    aimCamera(1.1);                              // once the tools are laid out, so that the pier can be framed clear of them
    writeMarks();
    stand(v.at);
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    var ask = words('ask');
    later(0.9, function () { say(ask, clamp(ask.length / 12, 9, 18)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Where the hatchling's middle is when it stands on a mark, and the hatchling set down there with its wings folded.
     It faces along the pier, the way it last leapt. */
  function perch(num, up) { return S.site.on(num, 0.34 * S.size + 0.03 + (up || 0)); }
  function stand(num) {
    var d = H.dragon, at = perch(num);
    d.script(at, S.site.at(S.site.u(num) + S.way * 30, H.PIER.MID, at.y - S.site.y));
    d.resting = true;
  }

  /* ---------- the numbers along the pier ---------- */
  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function dropTags(kind) {
    S.tags = S.tags.filter(function (t) { if (t.kind !== kind) return true; H.ui.removeTag(t.el); return false; });
  }
  /* far: true for a tag that stands over its place on the far side of the pier; false for one that hangs below the
     near edge of the planks. rank: among those that hang, the lower the rank, the nearer the planks it is kept. */
  function tag(cls, text, at, kind, far, rank) {
    var el = H.ui.makeTag(cls);
    el.textContent = text;
    S.tags.push({ el: el, at: at, kind: kind, far: far, rank: rank || 0, w: 0, h: 0 });
    return el;
  }
  function nearEdge(num) { var P = H.PIER; return S.site.at(S.site.u(num), P.MID - P.WIDE / 2 - 0.12, P.DECK - 0.06); }
  /* A plank picked out in light: gold under the hatchling, pale under a dark lantern, warm under one that is lit. */
  function glowPlank(num, hex, opacity) {
    var P = H.PIER, m = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: opacity, depthWrite: false }));
    m.scale.set(Math.max(S.site.wide, 0.16) + 0.04, 0.03, P.WIDE + 0.5);
    m.position.copy(loc(S.site.u(num), P.MID, P.DECK + 0.02));
    m.renderOrder = 2;
    S.lights.add(m);
  }
  /* How wide, on the screen, one metre of the pier is: the camera is set to take in the whole pier and a margin. */
  function pxPerMetre() { return (root.innerWidth || 800) / (2 * (H.PIER.HALF + margin())); }
  function margin() { return H.camera.aspect < 1 ? 0.9 : 1.6; }
  /* Write what the pier says as it stands: the posts' numbers, the lanterns', and the hatchling's own. */
  function writeMarks() {
    var v = S.v, m = S.model, site = S.site, P = H.PIER, marks = H.lineMarks(v, m), FARV = P.MID + P.WIDE / 2 + 0.14;
    var posts = marks.filter(function (mk) { return mk.post && mk.text && mk.lamp < 0; }), widest = 0, every = 1, apart, need;
    ['post', 'lamp', 'here', 'from'].forEach(dropTags);
    empty(S.lights);
    /* The posts' boards: all of them if they can be read side by side, or else every second, fifth or tenth. */
    posts.forEach(function (mk) { widest = Math.max(widest, mk.text.length); });
    apart = pxPerMetre() * 2 * P.HALF * Math.abs(v.post) / Math.abs(v.ends[1] - v.ends[0]);
    need = widest * 8.6 + 12;
    [2, 5, 10].forEach(function (k) { if (apart * every < need) every = k; });
    posts.forEach(function (mk) {
      if (every > 1 && Math.round(mk.n / v.post) % every !== 0) return;
      tag('post', mk.text, site.at(site.u(mk.n), FARV, P.DECK + 0.8), 'post', true);
    });
    marks.forEach(function (mk) {
      var lit = mk.lamp >= 0 && m.lit[mk.lamp];
      if (mk.lamp >= 0) {
        tag(mk.text === '?' ? 'ask' : (lit ? 'lampn lit' : 'lampn'), mk.text, site.on(mk.n, 2.74), 'lamp', true);
        glowPlank(mk.n, lit ? 0xffe9a8 : 0xbfe6ff, lit ? 0.75 : 0.5);
      } else if (mk.here) {
        tag('here', mk.text, nearEdge(mk.n), 'here', false, 0);
        glowPlank(mk.n, 0xffd24a, 0.8);
      } else if (mk.text && !mk.post) tag('from', mk.text, nearEdge(mk.n), 'from', false, 2);      // the mark it began on keeps its number
    });
  }

  /* Frame the whole pier from the seaward side, however wide or tall the screen is. The pier is put in the gap between
     the words at the top of the screen and the tools at its foot, wherever that gap happens to be. */
  function aimCamera(dur) {
    var cam = H.camera, P = H.PIER, tall = cam.aspect < 1, el = (tall ? 58 : 44) * Math.PI / 180;
    var vHalf = cam.fov * Math.PI / 360, hHalf = Math.atan(Math.tan(vHalf) * cam.aspect);
    var D = (P.HALF + margin()) / Math.tan(hHalf);      // far enough back for both ends of the pier to be in the picture
    var vh = root.innerHeight || 1, bench = $('bench').getBoundingClientRect(), hud = $('hud').getBoundingClientRect();
    var top = hud.bottom + (tall ? 70 : 96), foot = bench.top > top + 120 ? bench.top : vh * 0.62;
    /* How far up the screen from its middle the pier should sit, and so how far this side of it the camera must look. */
    var t = clamp((vh / 2 - (top + (foot - top) * 0.5)) / (vh / 2), -0.6, 0.85) * Math.tan(vHalf);
    var look = P.MID - t * D / Math.max(0.2, Math.sin(el) - t * Math.cos(el));
    H.cam.setOverride(S.site.at(0, look - Math.cos(el) * D, 1.1 + Math.sin(el) * D), S.site.at(0, look, 1.1), dur);
  }
  B.onResize = function () { if (S) { aimCamera(0.3); writeMarks(); if (S.sight) showSight(); } };

  /* ---------- leaping ---------- */
  /* A hop drawn over the planks: a thin golden arc from one number to another. */
  function arc(group, from, to, hex, opacity) {
    var P = H.PIER, u0 = S.site.u(from), u1 = S.site.u(to), span = Math.abs(u1 - u0), high = clamp(span * 0.42, 0.28, 2.4), pts = [], n = 14, i, k;
    for (i = 0; i <= n; i++) { k = i / n; pts.push(-(u0 + (u1 - u0) * k), P.DECK + 0.14 + high * 4 * k * (1 - k), P.MID); }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    var l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: opacity == null ? 0.95 : opacity }));
    l.frustumCulled = false; l.renderOrder = 3;
    group.add(l);
    return high;
  }
  /* Carry the hatchling along the pier from one number to the next, and the next: each hop an arc in the air. */
  function hop(from, list, done) {
    var d = H.dragon, site = S.site, durs, total = 0, at = from, i = 0;
    durs = list.map(function (to, k) { var span = Math.abs(site.u(to) - site.u(k ? list[k - 1] : from)), t = clamp(0.2 + span * 0.06, 0.24, 0.7); total += t; return t; });
    if (total > 2.6) durs = durs.map(function (t) { return t * 2.6 / total; });
    d.resting = false;
    (function next() {
      if (i >= list.length) { done(); return; }
      var to = list[i], a = perch(at), b = perch(to), high = arc(S.trail, at, to, 0xfff3d6, 0.9), way = site.u(to) >= site.u(at) ? 1 : -1;
      S.way = way;
      d.look = site.at(site.u(to) + way * 30, H.PIER.MID, a.y - site.y);
      H.sfx.play('jump');
      anim(durs[i], function (k) {
        d.pos.set(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + high * 4 * k * (1 - k), a.z + (b.z - a.z) * k);
        d.target.copy(d.pos);
      }, function () {
        d.pos.copy(b); d.target.copy(b);
        H.sfx.play('land');
        at = to; i++;
        next();
      }, ease.inOut);
    })();
  }

  function doTile(t) {
    if (!S || S.busy || S.v.tiles.indexOf(t) < 0) return;
    var res = S.model.add(t);
    if (!res.ok) {                             // refused: nothing changes, and it is not a miss
      H.sfx.play('no');
      say(H.lineRefused(res), 6);
      return;
    }
    H.sfx.play('pick');
    refreshUI();
  }
  function doUndo() {
    if (!S || S.busy || !S.model.undo()) return;
    H.sfx.play('pick');
    refreshUI();
  }
  function doReset() {
    if (!S || S.busy || S.model.done) return;
    S.model.reset();                           // the misses so far are kept
    S.site.set(S.v);
    empty(S.trail); dropTags('land');
    S.way = 1;
    writeMarks();
    stand(S.v.at);
    if (S.sight) showSight();
    H.sfx.play('whoosh');
    refreshUI();
  }
  function doLeap() {
    if (!S || S.busy) return;
    var m = S.model, v = S.v, site = S.site, from = m.at, tiles = m.plan.slice(), res = m.leap(), stones, list, lo = Math.min(v.ends[0], v.ends[1]), hi = Math.max(v.ends[0], v.ends[1]);
    if (!res.ok && !res.miss) {                // refused: nothing moves, and it is not a miss
      H.sfx.play('no'); H.fx.shake(0.07, 0.25);
      say(H.lineRefused(res), 7);
      return;
    }
    S.busy = true; refreshUI();
    empty(S.trail); dropTags('land');
    dropTags('here');                          // its number goes with it
    /* The leap is made tile by tile, in the order the tiles were chosen, so that each jump can be seen to land.
       If a jump on the way would come down off the pier, the whole leap is made in one. */
    stones = H.lineStones(from, tiles);
    list = tiles.length > 1 && stones.every(function (n) { return n >= lo && n <= hi; }) ? stones : [res.to];
    hop(from, list, function () {
      if (res.ok) {
        var w = site.on(res.to, 1.78);
        site.light(res.i, true);
        H.fx.burst(w.x, w.y, w.z, 0xffe9a8, 26, 2.6, 0.8, 1);
        H.sfx.play('good');
        stand(res.to);
        writeMarks();
        if (S.sight) showSight();
        if (m.done) {
          var after = H.lineAfter(v, m);
          later(0.5, function () { say(after, 9); });
          later(0.6, beatComplete);
        } else {
          say(H.lineLit(res), 6);
          later(0.5, function () { empty(S.trail); S.busy = false; refreshUI(); });
        }
        return;
      }
      /* A miss: the mark it landed on says its number while the words are said, and then the hatchling leaps back. */
      H.sfx.play('no'); H.fx.shake(0.12, 0.35);
      tag('land', H.lineNum(res.to), nearEdge(res.to), 'land', false, 1);
      glowPlank(res.to, 0xff8a7a, 0.7);
      H.dragon.resting = true;
      say(H.lineMiss(res), 9);
      later(2.8, function () {
        empty(S.trail); dropTags('land');
        hop(res.to, [res.from], function () {
          empty(S.trail);
          S.way = 1;
          stand(res.from);
          writeMarks();
          S.busy = false; refreshUI();
        });
      });
    });
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  /* Dragon sight: golden stones on a way to the nearest dark lantern, each with its number, and the hops between
     them. It says which marks, never how far the leap is. Returns what to say of it. */
  function showSight() {
    var s = H.lineSight(S.v, S.model), site = S.site, P = H.PIER, at = S.model.at, lo = Math.min(S.v.ends[0], S.v.ends[1]), hi = Math.max(S.v.ends[0], S.v.ends[1]);
    empty(S.stones); dropTags('stone');
    s.marks.forEach(function (num) {
      var stud = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 8), new THREE.MeshBasicMaterial({ color: GOLD }));
      stud.position.copy(loc(site.u(num), P.MID - P.WIDE / 2 + 0.16, P.DECK + 0.04));
      S.stones.add(stud);
      tag('stone', H.lineNum(num), nearEdge(num), 'stone', false, 3);
    });
    s.hops.forEach(function (h) {
      var to = H.lineAdd(at, h);
      if (at >= lo && at <= hi && to >= lo && to <= hi) arc(S.stones, at, to, GOLD, 0.85);
      at = to;
    });
    return s.text || 'Golden numbers show the marks on a way to the lantern.';
  }
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      /* Dragon sight shows stepping stones. Counting the hops, and making the leap, are still the child's to do. */
      S.sight = true;
      H.sfx.play('sight');
      say('Dragon sight! ' + showSight(), 12);
    } else {
      var dreams = S.den.dreams;
      H.ui.openDream(dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'pier');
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
      later(5.2, function () { loadBeat(ds.beatsDone); });        // time to read what the leaps came to
    } else {
      var den = S.den;
      S.finishing = true;
      S.site.glow(true);
      later(4.6, function () { B.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  function refreshUI() {
    if (!S) return;
    var m = S.model, v = S.v, open = !S.busy && !m.done;
    H.ui.benchRefresh({
      leap: true, rune: H.escapeHTML(S.beat.rune(v, m)), tip: H.lineTip(m), hint: S.hint, idle: open,
      tiles: v.tiles.map(function () { return open; }), undo: open && m.plan.length > 0, go: open && m.plan.length > 0,
      sum: m.plan.length ? H.lineJump(m.total()) : '?', plan: m.plan.map(function (t) { return H.lineJump(t); }).join(' ')
    });
  }

  B.act = function (what, arg) {
    if (!S) return;
    if (what === 'tile') doTile(arg);
    else if (what === 'undo') doUndo();
    else if (what === 'leap') doLeap();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) B.leave(false); }
  };

  B.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m && +m[1] >= 1 && +m[1] <= S.v.tiles.length) doTile(S.v.tiles[+m[1] - 1]);
    else if (code === 'Backspace' || code === 'KeyB') doUndo();
    else if (code === 'KeyH') doHint();         // leaping has no key: a stray press would cost a miss
    else if (code === 'Escape') B.act('leave');
  };
  B.tap = function () {};

  B.session = function () { return S; };      // for tests

  /* Per frame: keep every number by its mark. Those on the far side stand over their places. Those on the near side
     hang below the planks, in as many rows as it takes for no two to lie on top of each other: the hatchling's own
     number first, then a mark it has landed on, the mark it began on, and the stones of dragon sight from left to right. */
  var hang = [], rows = [];
  B.update = function () {
    if (!S) return;
    var list = S.tags, i, j, T, p, r, clear, x0, x1, lineH;
    hang.length = 0;
    for (i = 0; i < list.length; i++) {
      T = list[i]; p = H.ui.project(tmpA.copy(T.at));
      T.ok = p.ok; T.x = p.x; T.y = p.y;
      if (!p.ok) { T.el.style.display = 'none'; continue; }
      T.el.style.display = 'flex';
      if (!T.w) { T.w = T.el.offsetWidth; T.h = T.el.offsetHeight; }
      if (T.far) T.el.style.transform = 'translate(' + T.x.toFixed(1) + 'px,' + T.y.toFixed(1) + 'px) translate(-50%,-100%)';
      else hang.push(T);
    }
    hang.sort(function (a, b) { return a.rank - b.rank || a.x - b.x; });
    rows.length = 0;
    for (i = 0; i < hang.length; i++) {
      T = hang[i]; x0 = T.x - (T.w || 30) / 2 - 3; x1 = T.x + (T.w || 30) / 2 + 3; lineH = (T.h || 22) + 3;
      for (r = 0; r < 6; r++) {
        clear = true;
        if (rows[r]) for (j = 0; j < rows[r].length; j += 2) if (x0 < rows[r][j + 1] && x1 > rows[r][j]) { clear = false; break; }
        if (clear) break;
      }
      (rows[r] = rows[r] || []).push(x0, x1);
      T.el.style.transform = 'translate(' + T.x.toFixed(1) + 'px,' + (T.y + 2 + r * lineH).toFixed(1) + 'px) translate(-50%,0)';
    }
  };
})(window);
