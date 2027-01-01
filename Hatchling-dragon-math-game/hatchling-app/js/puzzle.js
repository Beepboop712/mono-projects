/* The den puzzle, for three powers: Split and Fuse (logs and planks), Forge (crystal rows and chains) and Frost
   (floes of ice, whose lengths are written as decimals). The rules live in frac.js. This file draws them in the world and runs the hatchling's hints.

   Everything is laid out in the den's own frame: u runs along the bridge from the side
   the child started on, v runs across it towards the camera, y is height above the deck. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp, lerp = H.lerp, ease = H.ease;

  var PIECE_W = 0.72, PIECE_H = 0.26;      // a plank on the work stone
  var PIER_W = 9, PIER_TOP = -0.3;         // the work stone that rises beside the hole
  var ROW_V0 = 2.0, ROW_PITCH = 0.92;

  var P = H.puzzle = { active: false };
  var S = null;                            // the den session in progress
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  var hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  var PICKED = new THREE.Color(0x40300f);     // the glow of a piece that has been picked up

  /* What the hatchling says, in the words of each power. */
  var TEXT = {
    fuse: {
      joined: 'This plank is not as long as one single part. Break it apart before you split it.', cut: 'The cutting stone cannot make that cut.',
      unlike: 'They will not stick yet. Cut them so that the pieces are the same size.', few: 'Pick two or more pieces to fuse.',
      one: 'Pick one piece to place.', first: 'Pick one piece first, then tap the hole.',
      tipNone: 'Tap a piece to pick it up.', tipOne: 'Split it into equal parts, or place it in the hole.', tipOneNoCut: 'Place it in the hole, or pick more pieces to fuse.',
      tipJoined: 'Place it in the hole, or break it apart again.', tipMany: 'Fuse joins pieces that are the same size.'
    },
    forge: {
      joined: 'Break a chain apart before you crack it.', cut: 'The cracking stone cannot make that crack.',
      unlike: 'They will not melt together. Rows only forge when they are the same length.', few: 'Pick two or more rows to forge.',
      one: 'Pick one row or one chain to place.', first: 'Pick one row or chain first, then tap the hole.',
      tipNone: 'Tap a crystal row to pick it up.', tipOne: 'Crack it into equal rows, or place it in the hole.', tipOneNoCut: 'Place it in the hole, or pick more rows to forge.',
      tipJoined: 'Place it in the hole, or break it apart again.', tipMany: 'Forge joins rows that are the same length.'
    },
    frost: {
      joined: 'This piece was frozen together. Break it apart before you cut it.', cut: 'The cutting stone cannot make that cut.',
      unlike: 'They will not freeze together.', few: 'Pick two or more pieces to freeze together.',
      one: 'Pick one piece to place.', first: 'Pick one piece first, then tap the hole.',
      tipNone: 'Tap a piece of ice to pick it up.', tipOne: 'Cut it into equal parts, or place it in the hole.', tipOneNoCut: 'Place it in the hole, or pick more pieces to freeze together.',
      tipJoined: 'Place it in the hole, or break it apart again.', tipMany: 'Freeze joins pieces end to end, whatever their sizes. Their lengths add up.'
    }
  };

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A den's words may depend on the numbers in play. */
  function words(t) { return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Lengths in metres. A plank's part is 1/d of a log; a crystal row is d gems. */
  function partLen(p) { return S.forge ? p.d * S.U : S.U / p.d; }
  function pieceLen(p) { return p.n * partLen(p); }
  function pieceTag(p) { return S.forge ? (p.n === 1 ? String(p.d) : p.n + '\u00d7' + p.d) : (S.frost ? dec(p.n, p.d) : H.fracHTML(p.n, p.d)); }
  /* A length of ice as a decimal: 3 parts of 1/10 is 0.3. */
  function dec(n, d) { return H.decText(n, d) || H.fracText(n, d); }
  function glow(v, on) {
    v.mats.forEach(function (m, i) { m.emissive.copy(v.rest[i]); if (on) m.emissive.add(PICKED); });
  }

  /* Frame coordinates to world coordinates. */
  function f2w(u, y, v, out) {
    return (out || new THREE.Vector3()).set(S.O.x + S.ux * u + S.vx * v, S.deckY + y, S.O.z + S.uz * u + S.vz * v);
  }
  /* Timers and tweens that quietly stop if the child leaves the den. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }

  function selIds() { return S.model.pieces.filter(function (p) { return S.sel[p.id]; }).map(function (p) { return p.id; }); }
  function clearSel() {
    Object.keys(S.sel).forEach(function (id) { if (S.vis[id]) glow(S.vis[id], false); });
    S.sel = {};
  }
  function toggle(id) {
    var v = S.vis[id];
    if (!v) return;
    if (S.sel[id]) { delete S.sel[id]; glow(v, false); }
    else { S.sel[id] = true; glow(v, true); }
    H.sfx.play('pick');
    refreshUI();
  }
  function openCount() {
    var n = S.gaps.filter(function (g) { return !g.filled; }).length;
    return n === 1 ? 'One hole' : n + ' holes';
  }
  function home() { H.dragon.script(f2w(S.pierU - 3.4, 2.4, 3.3), f2w((S.gapLo + S.gapHi) / 2, 0, 0)); }

  /* ---------- starting and leaving ---------- */
  P.start = function (den, side) {
    if (P.active) return false;
    var st = H.state, ds = H.replay.record(den), b = den.bridge, sgn = side === 0 ? 1 : -1, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this den's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== b.level) { b.setLevel(ds.level); H.fx.shake(0.25, 0.5); }
    }
    S = {
      den: den, ds: ds, bridge: b, side: side, level: ds.level, U: den.unit, deckY: b.deckY,
      forge: den.power === 'forge', frost: den.power === 'frost', T: TEXT[den.power === 'forge' ? 'forge' : (den.power === 'frost' ? 'frost' : 'fuse')],
      O: side === 0 ? b.A : b.B, ux: b.dir.x * sgn, uz: b.dir.z * sgn,
      vis: {}, sel: {}, busy: true, hint: 0, ghost: [], pier: null, group: new THREE.Group()
    };
    S.vx = -S.uz; S.vz = S.ux;
    S.group.position.set(S.O.x, S.deckY, S.O.z);
    S.group.rotation.y = Math.atan2(-S.uz, S.ux);
    H.scene.add(S.group);
    P.active = true;
    H.setMode('puzzle');
    var stand = f2w(-1.9, 0, -1.6);
    H.placePlayer(stand.x, stand.z, Math.atan2(S.ux, S.uz));
    p.frozen = true;
    H.ui.showBench(true);
    loadBeat(ds.beatsDone);
    return true;
  };

  P.leave = function (done) {
    if (!S) return;
    var s = S, depth = s.deckY + 4, grp = s.group;
    var kept = s.ds.beatsDone > s.beatIndex;      // this part is already in the record: its planks stay, and its misses are counted
    if (!done && !kept) {
      s.ds.mistakes += s.model.mistakes;
      s.ds.maxHint = Math.max(s.ds.maxHint, s.hint);
      s.gaps.forEach(function (g) { if (g.filled) s.bridge.unfill(g); });     // an unfinished beat starts again next time
    }
    Object.keys(s.vis).forEach(function (id) { H.ui.removeTag(s.vis[id].tag); });
    s.ghost.forEach(function (it) { H.ui.removeTag(it.tag); });
    S = null; P.active = false; H.workLight = null;
    H.tween(0.7, function (k) { grp.position.y = lerp(s.deckY, s.deckY - depth, k); }, function () { H.scene.remove(grp); }, ease.into);
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a den that was being played again goes back to how it was
    H.save();
  };

  /* ---------- one beat: a hole (or a set of holes) and the wood to fill it ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], L = S.bridge.L, half = PIER_W / 2;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sel = {}; S.busy = true;
    S.ticksOn = !!beat.ticks; S.labelsOn = beat.labels !== false; S.sight = false; S.tried = {};
    S.gaps = S.bridge.gaps.filter(function (g) { return g.beat === i; });
    S.gapF = S.gaps.map(function (g) { return S.side === 0 ? { u0: g.u0, u1: g.u1 } : { u0: L - g.u1, u1: L - g.u0 }; });
    S.gapLo = Math.min.apply(null, S.gapF.map(function (g) { return g.u0; }));
    S.gapHi = Math.max.apply(null, S.gapF.map(function (g) { return g.u1; }));
    S.pierU = clamp((S.gapLo + S.gapHi) / 2, 2.6 + half, L - 2.6 - half);
    S.U = v.unit || S.den.unit;                  // a level with bigger numbers may use smaller logs or gems
    S.model = new H.PuzzleModel(v.pieces, v.gaps, v.cuts, S.forge ? 'whole' : (S.frost ? 'dec' : 'frac'));
    H.workLight = f2w(S.pierU, 3.6, 2.4);
    buildPier(); buildGhosts(); aimCamera(1.1);
    var step, rune = '', ask = words(beat.ask);
    if (S.den.beats.length > 1) step = (S.gaps.length > 1 ? 'Part ' : 'Hole ') + (i + 1) + ' of ' + S.den.beats.length;
    else step = S.gaps.length + (S.forge ? (v.pieces.length > 1 ? ' holes, ' + v.pieces.length + ' rows' : ' holes, one row') : (S.frost ? ' holes' : ' holes, one log'));
    if (typeof beat.rune === 'function') rune = '<span>' + H.escapeHTML(beat.rune(v)) + '</span>';
    else if (beat.rune) rune = v.pieces.map(function (p) { return S.frost ? '<span>' + dec(p[0], p[1]) + '</span>' : H.fracHTML(p[0], p[1]); }).join('<span>+</span>') + '<span>= ?</span>';
    H.ui.benchSetup({ title: S.den.name, step: step, rune: rune, cuts: v.cuts, name: name(), forge: S.forge, frost: S.frost });
    home();
    refreshUI();
    later(0.95, function () { spawnPieces(); say(ask, clamp(ask.length / 13, 9, 14)); });
    later(1.7, function () { S.busy = false; refreshUI(); });
  }

  function buildPier() {
    var old = S.pier, depth = S.deckY + 4, grp = S.group, g = new THREE.Group();
    if (old) anim(0.6, function (k) { old.position.y = lerp(0, -depth, k); }, function () { grp.remove(old); }, ease.into);
    var top = H.stoneTex.clone(); top.needsUpdate = true; top.repeat.set(6, 3);
    var dark = S.den.isle === 1, pale = S.frost;      // Cinder Isle's work stone is basalt, Frostfell's a pale grey stone
    var rock = new THREE.Mesh(H.BOX, H.flatMat(dark ? 0x5a545e : (pale ? 0x8896a6 : 0x7f787c))), slab = new THREE.Mesh(H.BOX, H.flatMat(dark ? 0x8f8890 : (pale ? 0xb4c2ce : 0xa59d98), { map: top }));
    rock.scale.set(PIER_W, depth, 3.9); rock.position.y = PIER_TOP - 0.18 - depth / 2; rock.castShadow = true;
    slab.scale.set(PIER_W + 0.3, 0.18, 4.15); slab.position.y = PIER_TOP - 0.09; slab.receiveShadow = true;
    g.add(rock); g.add(slab);
    g.position.set(S.pierU, -depth, 3.35);
    grp.add(g); S.pier = g;
    anim(0.9, function (k) { g.position.y = lerp(-depth, 0, k); }, null, ease.out);
    H.sfx.play('rumble'); H.fx.shake(0.12, 0.8);
  }

  /* What a hole's tag says. A crystal hole may keep its number hidden until dragon sight,
     and may ask for a kind of filling: rows of one size, or a chain of equal rows. */
  function labelGap(it) {
    var gap = it.gap, o = gap.opt || {};
    if (!S.forge) { it.tag.innerHTML = S.frost && !o.frac ? dec(gap.a, gap.b) : H.mixedHTML(gap.a, gap.b); it.tag.setAttribute('data-note', 'hole'); return; }      // an ice hole is named as a decimal, unless the den is about a fraction and a decimal being one length
    it.tag.textContent = o.hide && !S.sight ? '?' : String(gap.a);
    it.tag.setAttribute('data-note', o.seg ? 'in ' + o.seg + 's' : (o.many ? 'in equal rows' : (S.gaps.length > 1 ? '' : 'hole')));
  }

  /* The hole markers: a glowing outline of each hole, and (with dragon sight) a ghost log cut into equal parts,
     or a ghost row marked off in gems. */
  function buildGhosts() {
    S.ghost.forEach(function (it) { S.group.remove(it.g); H.ui.removeTag(it.tag); });
    S.ghost = S.gaps.map(function (gap, i) {
      var f = S.gapF[i], len = f.u1 - f.u0, mid = (f.u0 + f.u1) / 2, g = new THREE.Group();
      var glow = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: 0x72f0e0, transparent: true, opacity: 0.3, depthWrite: false }));
      glow.scale.set(len, 0.06, 1.34); glow.position.set(mid, -0.04, 0); g.add(glow);
      var hit = new THREE.Mesh(H.BOX, hitMat);                       // lets the hole itself be tapped
      hit.scale.set(len, 0.7, 1.7); hit.position.set(mid, 0, 0); hit.userData.gap = i; g.add(hit);
      var pts = [], y = 0.07, hw = PIECE_W / 2 + 0.08, k, j, x0, x;
      var box = function (a, b) { pts.push(a, y, -hw, b, y, -hw, b, y, -hw, b, y, hw, b, y, hw, a, y, hw, a, y, hw, a, y, -hw); };
      if (S.forge) {
        box(f.u0, f.u1);
        for (j = 1; j < gap.a; j++) { x = f.u0 + j * S.U; pts.push(x, y, -hw, x, y, hw); }
      } else if (S.frost) {
        /* Ice: the hole itself is marked off in the parts it is counted in, and no further. A whole floe may be 12 m
           long, far longer than its hole and longer than the work stone. */
        var fparts = S.v.tick || gap.b, fn = Math.round(gap.a * fparts / gap.b);
        box(f.u0, f.u1);
        for (j = 1; j < fn; j++) { x = f.u0 + j * S.U / fparts; pts.push(x, y, -hw, x, y, hw); }
      } else {
        var parts = S.v.tick || gap.b, logs = Math.ceil(gap.a / gap.b - 1e-9);
        for (k = 0; k < logs; k++) {
          x0 = f.u0 + k * S.U;
          box(x0, x0 + S.U);
          for (j = 1; j < parts; j++) { x = x0 + j * S.U / parts; pts.push(x, y, -hw, x, y, hw); }
        }
      }
      var lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
      var lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x9ffff2, transparent: true, opacity: 0.95, depthTest: false }));
      lines.raycast = function () {}; lines.renderOrder = 4; g.add(lines);
      S.group.add(g);
      var it = { g: g, glow: glow, lines: lines, tag: H.ui.makeTag('gap'), mid: mid, gap: gap };
      labelGap(it);
      return it;
    });
    showGhosts();
  }
  function showGhosts() {
    S.ghost.forEach(function (it, i) {
      var open = !S.gaps[i].filled;
      it.g.visible = open; it.lines.visible = open && S.ticksOn; it.open = open;
    });
  }

  /* Frame the work stone and the holes, however wide or tall the screen is. */
  function aimCamera(dur) {
    var cam = H.camera, lo = Math.min(S.pierU - PIER_W / 2, S.gapLo) - 0.9, hi = Math.max(S.pierU + PIER_W / 2, S.gapHi) + 0.9;
    var cx = (lo + hi) / 2, halfW = (hi - lo) / 2, tall = cam.aspect < 1;
    var hHalf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    var D = Math.max(12.5, halfW / Math.tan(hHalf) * 1.08), el = 40 * Math.PI / 180, lv = tall ? 3.4 : 2.4;
    H.cam.setOverride(f2w(cx, 0.2 + Math.sin(el) * D, lv + Math.cos(el) * D), f2w(cx, 0.2, lv), dur);
  }
  P.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- pieces ---------- */
  function makeVis(p) {
    var seg = partLen(p), g = new THREE.Group(), body = new THREE.Group(), j, m, mat, mats;
    if (S.forge) { mat = H.gemMats(p.d, true); mats = [mat[0], mat[2]]; }            // plain ends, cut gems on top and sides
    else if (S.frost) { mats = []; }
    else { mat = new THREE.MeshLambertMaterial({ color: H.sizeColor(p.d), map: H.woodTex, emissive: 0x000000 }); mats = [mat]; }
    if (S.frost) {
      /* Ice that was frozen together shows the pieces it was made from, each in the tint of its own size, so the joins can be
         seen. A piece that was never joined is its equal parts, as a plank is. */
      var made = S.model.segs(p), total = p.n * seg, x = -total / 2;      // the runs of equal parts it is made of, from one end to the other
      made.forEach(function (q) {
        var part = S.U / q[1], im = new THREE.MeshLambertMaterial({ color: H.iceColor(q[1]), map: H.iceTex, emissive: 0x000000 }), k;
        mats.push(im);
        for (k = 0; k < q[0]; k++) {
          m = new THREE.Mesh(H.BOX, im);
          m.scale.set(Math.max(0.03, part - Math.min(0.04, part * 0.3)), PIECE_H, PIECE_W);
          m.position.x = x + part / 2; x += part;
          m.userData.pid = p.id;
          body.add(m);
        }
      });
    } else for (j = 0; j < p.n; j++) {
      m = new THREE.Mesh(H.BOX, mat);
      m.scale.set(Math.max(0.05, seg - 0.04), PIECE_H, PIECE_W);
      m.position.x = (j - (p.n - 1) / 2) * seg;
      m.userData.pid = p.id;
      body.add(m);
    }
    var grab = new THREE.Mesh(H.BOX, hitMat);               // an unseen, slightly generous handle for taps
    grab.scale.set(p.n * seg + 0.1, PIECE_H + 0.3, PIECE_W + 0.16); grab.userData.pid = p.id;
    body.add(grab);
    g.add(body); S.group.add(g);
    var tag = H.ui.makeTag('piece');
    tag.innerHTML = pieceTag(p);
    var v = { id: p.id, n: p.n, d: p.d, len: p.n * seg, group: g, body: body, mats: mats, rest: mats.map(function (x) { return x.emissive.clone(); }), tag: tag, wob: 0 };
    S.vis[p.id] = v;
    return v;
  }
  function removeVis(v) {
    S.group.remove(v.group); H.ui.removeTag(v.tag);
    delete S.vis[v.id]; delete S.sel[v.id];
  }

  /* Where every piece rests on the work stone: rows, left to right, in the order of the model. */
  function layoutTargets() {
    var left = S.pierU - PIER_W / 2 + 0.45, maxRow = PIER_W - 0.9, x = 0, row = 0, out = {};
    S.model.pieces.forEach(function (p) {
      var len = pieceLen(p);
      if (x > 0 && x + len > maxRow + 1e-6) { row++; x = 0; }
      out[p.id] = { u: left + x + len / 2, y: PIER_TOP + PIECE_H / 2, v: ROW_V0 + row * ROW_PITCH };
      x += len + 0.2;
    });
    return out;
  }
  function relayout(dur) {
    var tg = layoutTargets();
    Object.keys(S.vis).forEach(function (id) {
      var v = S.vis[id], t = tg[id];
      if (!t) return;
      var fx = v.group.position.x, fy = v.group.position.y, fz = v.group.position.z;
      anim(dur, function (k) { v.group.position.set(lerp(fx, t.u, k), lerp(fy, t.y, k), lerp(fz, t.v, k)); });
    });
  }
  function spawnPieces() {
    var tg = layoutTargets(), n = 0;
    S.model.pieces.forEach(function (p) {
      var v = makeVis(p), t = tg[p.id];
      v.group.position.set(t.u, t.y + 6, t.v);
      later(0.001 + n * 0.12, function () {
        anim(0.4, function (k) { v.group.position.y = lerp(t.y + 6, t.y, k); }, function () { H.sfx.play('thunk'); }, ease.into);
      });
      n++;
    });
  }

  /* ---------- the four verbs: split, fuse, break apart, place ---------- */
  function doSplit(k) {
    var ids = S && !S.busy ? selIds() : [];
    if (ids.length !== 1) return;
    var why = S.model.splitWhy(ids[0], k);
    /* Ice can be cut finer than a hand can pick up. That cut is refused, and it is not a miss: every den can be solved without it. */
    if (S.frost && !why && S.vis[ids[0]].len / k < 0.1) { say('Those slivers would be too thin to pick up. Try another way.', 5); return; }
    if (why === 'uneven') { showUneven(S.vis[ids[0]], k); return; }
    if (why) { say(why === 'joined' ? S.T.joined : S.T.cut, 4); return; }
    var v = S.vis[ids[0]], cx = v.group.position.x, cy = v.group.position.y, cz = v.group.position.z, len = v.len;
    /* A plank or a chain that was put back together is cut as the one piece it is as long as. Say which. */
    if (v.n > 1 && S.forge) say(v.n + '\u00d7' + v.d + ' is ' + (v.n * v.d) + ' gems. That makes ' + k + ' rows of ' + (v.n * v.d / k) + '.', 6);
    else if (v.n > 1 && !S.frost) say(H.fracText(v.n, v.d) + (v.n === v.d ? ' is one whole log again.' : ' is the same length as 1/' + (v.d / v.n) + '.'), 6);
    S.busy = true; clearSel(); refreshUI();
    H.dragon.script(f2w(cx, 1.5, cz + 0.9), f2w(cx, 0, cz));
    later(0.4, function () {
      for (var j = 1; j < k; j++) {
        var w = f2w(cx - len / 2 + j * len / k, PIER_TOP + PIECE_H + 0.1, cz);
        H.fx.burst(w.x, w.y, w.z, H.dragon.fire.trail, 10, 1.6, 0.45, 1);        // the cut is made with the hatchling's fire, whatever its colour
      }
      H.sfx.play('cut');
      var parts = S.model.split(v.id, k);
      removeVis(v);
      parts.forEach(function (p, j) { makeVis(p).group.position.set(cx - len / 2 + (j + 0.5) * len / k, cy, cz); });
      relayout(0.5);
      later(0.55, function () { S.busy = false; home(); refreshUI(); });
    });
  }

  /* A crack that would not come out even. Show the equal rows it would make and the gems left over.
     Nothing is lost and it is not counted as a miss: trying is how a prime is found. */
  function showUneven(v, k) {
    var d = v.n * v.d, q = Math.floor(d / k), r = d - q * k, pos = v.group.position, x0 = pos.x - v.len / 2, marks = [], j, m;
    S.busy = true; refreshUI();
    H.dragon.script(f2w(pos.x, 1.5, pos.z + 0.9), f2w(pos.x, 0, pos.z));
    for (j = 1; q > 0 && j <= k; j++) {
      m = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      m.scale.set(0.05, PIECE_H + 0.5, PIECE_W + 0.14); m.position.set(x0 + j * q * S.U, pos.y + 0.12, pos.z);
      S.group.add(m); marks.push(m);
    }
    var over = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.6, depthWrite: false }));
    over.scale.set(r * S.U, PIECE_H + 0.5, PIECE_W + 0.12); over.position.set(x0 + (q * k + r / 2) * S.U, pos.y + 0.12, pos.z);
    S.group.add(over); marks.push(over);
    v.wob = 0.45;
    H.sfx.play('no');
    say(q > 0 ? d + ' will not crack into ' + k + ' equal rows: ' + r + (r === 1 ? ' gem is' : ' gems are') + ' left over.' : 'A row of ' + d + ' has too few gems to crack into ' + k + '.', 6);
    var tried = S.tried[v.id] = S.tried[v.id] || {};
    tried[k] = true;
    var prime = v.n === 1 && H.F.isPrime(d) && !tried.told && S.v.cuts.every(function (c) { return c >= d || tried[c]; });
    anim(1.6, function (e) { over.material.opacity = 0.3 + 0.35 * Math.abs(Math.sin(e * Math.PI * 3)); }, function () {
      marks.forEach(function (x) { S.group.remove(x); });
      S.busy = false; home(); refreshUI();
      if (prime) {
        tried.told = true;
        H.sfx.play('chirp');
        say(name() + ' has tried every crack. ' + d + ' cannot be cracked into smaller equal rows' + (S.v.cuts.indexOf(d) >= 0 ? ', only into single gems' : '') + '. It is a prime number.', 9);
      }
    }, ease.linear);
  }

  function doFuse() {
    if (!S || S.busy) return;
    var ids = selIds(), chk = S.model.canFuse(ids);
    if (!chk.ok) {
      if (chk.why === 'size') {
        ids.forEach(function (id) { S.vis[id].wob = 0.45; });
        H.sfx.play('no');
        say(S.T.unlike, 6);
      } else say(S.T.few, 3);
      return;
    }
    var olds = ids.map(function (id) { return S.vis[id]; }), note = '';
    if (chk.mixed) {
      /* Cut differently, yet they join: say why. The finer pieces come to whole parts of the bigger size. */
      var fine = olds.filter(function (v) { return v.d !== chk.d; }), fd = fine[0].d, fn = 0;
      fine.forEach(function (v) { if (v.d === fd) fn += v.n; });
      note = chk.n === chk.d ? 'Every piece is back together: ' + H.fracText(chk.n, chk.d) + ' is one whole log again.'
        : H.fracText(fn, fd) + ' is the same length as ' + H.fracText(fn * chk.d / fd, chk.d) + ', so they join.';
    }
    S.busy = true;
    var np = S.model.fuse(ids), tg = layoutTargets()[np.id], total = pieceLen(np), x = tg.u - total / 2;
    if (S.frost) note = (olds.length <= 3 ? olds.map(function (v) { return dec(v.n, v.d); }).join(' and ') : olds.length + ' pieces') + ' make ' + dec(np.n, np.d) + '.';
    clearSel(); refreshUI();
    olds.forEach(function (v) {
      var fx = v.group.position.x, fy = v.group.position.y, fz = v.group.position.z, tx = x + v.len / 2;
      x += v.len;
      anim(0.45, function (k) { v.group.position.set(lerp(fx, tx, k), lerp(fy, tg.y, k) + Math.sin(k * Math.PI) * 0.5, lerp(fz, tg.v, k)); });
    });
    H.dragon.script(f2w(tg.u, 1.5, tg.v + 0.9), f2w(tg.u, 0, tg.v));
    later(0.5, function () {
      olds.forEach(removeVis);
      makeVis(np).group.position.set(tg.u, tg.y, tg.v);
      var w = f2w(tg.u, PIER_TOP + 0.4, tg.v);
      H.fx.burst(w.x, w.y, w.z, 0x72f0e0, 16, 1.5, 0.5, 0);
      H.sfx.play('fuse');
      if (note) say(note, 7);
      relayout(0.4);
      later(0.45, function () { S.busy = false; home(); refreshUI(); });
    });
  }

  function doBreak() {
    var ids = S && !S.busy ? selIds() : [];
    if (ids.length !== 1 || !S.model.canBreak(ids[0])) return;
    var v = S.vis[ids[0]], cx = v.group.position.x, cy = v.group.position.y, cz = v.group.position.z, len = v.len, n = v.n;
    S.busy = true; clearSel();
    var parts = S.model.breakApart(v.id);
    removeVis(v);
    var bx = cx - len / 2;
    parts.forEach(function (p) { var pl = pieceLen(p); makeVis(p).group.position.set(bx + pl / 2, cy, cz); bx += pl; });
    H.sfx.play('cut');
    relayout(0.4);
    later(0.45, function () { S.busy = false; refreshUI(); });
    refreshUI();
  }

  function doPlace(gapIndex) {
    if (!S || S.busy) return;
    var ids = selIds();
    if (ids.length !== 1) { say(S.T.one, 3); return; }
    var v = S.vis[ids[0]], res = S.model.place(v.id, gapIndex);
    if (!res) return;
    var f = S.gapF[res.gap], fx = v.group.position.x, fy = v.group.position.y, fz = v.group.position.z, tu = f.u0 + v.len / 2;
    S.busy = true; clearSel(); refreshUI();
    H.dragon.script(f2w(tu, 2.5, 0.9), f2w(tu, 0, 0));
    H.sfx.play('whoosh');
    anim(0.85, function (k) {
      v.group.position.set(lerp(fx, tu, k), lerp(fy, 1.3, k) + Math.sin(k * Math.PI) * 1.2, lerp(fz, 0, k));
    }, function () {
      if (res.ok) settle(v, res, f); else reject(v, res, f, { x: fx, y: fy, z: fz });
    });
  }

  function settle(v, res, f) {
    anim(0.3, function (k) { v.group.position.y = lerp(1.3, -PIECE_H / 2, k); }, function () {
      S.bridge.fill(S.gaps[res.gap], res.n, res.d, res.segs);       // ice is seated as it was joined
      removeVis(v);
      var w = f2w((f.u0 + f.u1) / 2, 0.2, 0);
      H.fx.burst(w.x, w.y, w.z, 0xffe08a, 24, 2.6, 0.7, 3);
      H.sfx.play('thunk'); H.sfx.play('good');
      showGhosts();
      if (res.done) beatComplete();
      else {
        say('A perfect fit. ' + openCount() + ' to go.', 4);
        home(); relayout(0.4);
        later(0.45, function () { S.busy = false; refreshUI(); });
      }
    }, ease.into);
  }

  /* A piece that does not fit shows by how much (or that it is made of the wrong rows), then comes back. Nothing is lost. */
  function reject(v, res, f, from) {
    var short = res.kind === 'short', form = res.kind === 'form', len = v.len, gapLen = f.u1 - f.u0, o = S.gaps[res.gap].opt || {};
    var mark = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: 0xff5a4d, transparent: true, opacity: 0.6, depthWrite: false }));
    var restY = short ? -PIECE_H / 2 : PIECE_H / 2 + 0.03;
    if (short) { mark.scale.set(gapLen - len, 0.3, 1.5); mark.position.set(f.u0 + len + (gapLen - len) / 2, -0.12, 0); }
    else if (form) { mark.scale.set(gapLen + 0.1, PIECE_H + 0.1, PIECE_W + 0.1); mark.position.set(f.u0 + gapLen / 2, restY, 0); }
    else { mark.scale.set(len - gapLen, PIECE_H + 0.1, PIECE_W + 0.1); mark.position.set(f.u1 + (len - gapLen) / 2, restY, 0); }
    function back() {
      S.group.remove(mark);
      var px = v.group.position.x, py = v.group.position.y, pz = v.group.position.z;
      v.group.visible = true; v.group.rotation.z = 0;
      anim(0.7, function (k) {
        v.group.position.set(lerp(px, from.x, k), lerp(py, from.y, k) + Math.sin(k * Math.PI) * 1.5, lerp(pz, from.z, k));
      }, function () {
        S.busy = false; home(); refreshUI();
        if (S.model.mistakes === 2 && S.hint === 0) say(name() + ' looks like it has an idea. Tap Ask ' + name() + '.', 6);
      });
    }
    anim(0.3, function (k) { v.group.position.y = lerp(1.3, restY, k); }, function () {
      S.group.add(mark);
      H.sfx.play('no');
      if (form) say('The right length, but this hole only takes ' + (o.seg ? 'rows of ' + o.seg : 'a chain of equal rows') + '.', 6);
      else say(short ? 'Too short. It will not reach the far side.' : 'Too long. It will not sit in the hole.', 5);
      anim(0.9, function (k) { mark.material.opacity = 0.3 + 0.35 * Math.abs(Math.sin(k * Math.PI * 3)); }, function () {
        if (!short) { back(); return; }
        anim(0.55, function (k) {
          v.group.position.y = lerp(restY, -(S.deckY + 0.6), k); v.group.rotation.z = -k * 0.9;
        }, function () {
          var w = f2w(v.group.position.x, 0, 0);
          H.fx.splash(w.x, w.z); H.sfx.play(H.W.lavaAt(w.x, w.z) ? 'sizzle' : 'splash');
          v.group.visible = false;
          later(0.5, back);                                    // the hatchling fishes it out
        }, ease.into);
      }, ease.linear);
    }, ease.into);
  }

  function doAll() {
    if (!S || S.busy) return;
    var all = S.model.pieces.every(function (p) { return S.sel[p.id]; });
    clearSel();
    if (!all) S.model.pieces.forEach(function (p) { S.sel[p.id] = true; glow(S.vis[p.id], true); });
    H.sfx.play('pick');
    refreshUI();
  }

  function doReset() {
    if (!S || S.busy) return;
    S.busy = true;
    Object.keys(S.vis).forEach(function (id) { removeVis(S.vis[id]); });
    S.gaps.forEach(function (g) { if (g.filled) S.bridge.unfill(g); });
    S.model.reset(); S.sel = {}; S.tried = {};
    showGhosts(); spawnPieces(); refreshUI();
    later(0.8, function () { S.busy = false; refreshUI(); });
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  function sightText() {
    if (S.forge) {
      if (S.gaps.length > 1) return 'Dragon sight! Every hole now shows how many gems long it is.';
      return 'Dragon sight! The hole is ' + S.gaps[0].a + ' gems long. Count the gems in one row, then count in jumps of that size.';
    }
    if (S.frost) {
      if (S.gaps.length > 1) return 'Dragon sight! Every hole now shows its length, marked off in equal parts of a floe.';
      var fg = S.gaps[0], fparts = S.v.tick || fg.b;
      return 'Dragon sight! The hole is marked off in equal parts, each ' + dec(1, fparts) + ' of a floe. It is ' + Math.round(fg.a * fparts / fg.b) + ' of them long.';
    }
    if (S.gaps.length > 1) return 'Dragon sight! Every hole now shows its size, cut into equal parts of the log.';
    var g = S.gaps[0], parts = S.v.tick || g.b, count = g.a * parts / g.b;
    if (g.a <= g.b) return 'Dragon sight! The hole is ' + count + ' of ' + parts + ' equal parts of one log.';
    return 'Dragon sight! Cut each log into ' + parts + '. The hole is ' + count + ' of those parts long.';
  }
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.dragon.script(f2w((S.gapLo + S.gapHi) / 2, 1.5, 0.9), f2w(S.pierU, 0, 3));
      H.sfx.play('chirp');
      say(words(S.beat.hint1), 10);
      later(2.5, home);
    } else if (S.hint === 2) {
      S.ticksOn = true; S.labelsOn = true; S.sight = true;
      S.ghost.forEach(labelGap);
      showGhosts();
      H.sfx.play('sight');
      say(sightText(), 10);
    } else {
      var dreams = S.den.dreams;
      H.ui.openDream(S.v.dream || dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), S.frost ? 'frost' : S.forge);      // a variant may bring a worked example of its own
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
    S.bridge.gaps.forEach(function (g, i) { if (g.filled) ds.fills.push(g.fill[2] ? [i, g.fill[0], g.fill[1], g.fill[2]] : [i, g.fill[0], g.fill[1]]); });      // ice keeps the runs it was joined from
    H.save();
    if (ds.beatsDone < S.den.beats.length) {
      say(S.den.beats[ds.beatsDone].variants[S.level].gaps.length > 1 ? 'A perfect fit. On to the next holes.' : 'A perfect fit. One more hole to go.', 4);
      Object.keys(S.vis).forEach(function (id) { removeVis(S.vis[id]); });
      later(1.3, function () { loadBeat(ds.beatsDone); });
    } else {
      var den = S.den;
      S.finishing = true;
      later(0.9, function () { P.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons, the keyboard and taps ---------- */
  function refreshUI() {
    if (!S) return;
    var ids = selIds(), one = ids.length === 1 ? S.model.get(ids[0]) : null, busy = S.busy, T = S.T, tip;
    var unit = one ? S.model.unitOf(one) : 0, cuts = S.v.cuts.length > 0;      // unit: the one part this piece can be cut as
    if (!ids.length) tip = T.tipNone;
    else if (one && one.n === 1) tip = cuts ? T.tipOne : T.tipOneNoCut;
    else if (one && unit && cuts && S.forge) tip = 'Place it, break it apart, or crack all ' + unit + ' gems into new rows.';
    else if (one && unit && cuts && S.frost) tip = 'Cut it, place it, or break it apart.';
    else if (one && unit && cuts) tip = 'It is as long as ' + (unit === 1 ? 'a whole log' : '1/' + unit) + ': split it, place it, or break it apart.';
    else if (one) tip = T.tipJoined;
    else {
      var chk = S.model.canFuse(ids);
      if (S.frost) tip = T.tipMany;
      else if (chk.ok && chk.mixed) tip = 'Cut differently, but together they make whole parts of one size: they will fuse.';
      else if (!chk.ok && chk.why === 'size') tip = S.forge ? 'These rows are different lengths, so they will not forge.' : 'These are different sizes. One needs a cut before they will fuse.';
      else tip = T.tipMany;
    }
    H.ui.benchRefresh({
      split: !busy && !!one && unit > 0, fuse: !busy && ids.length >= 2, brk: !busy && !!one && one.n > 1,
      place: !busy && !!one, idle: !busy, tip: tip, hint: S.hint
    });
  }

  P.act = function (what, arg) {
    if (!S) return;
    if (what === 'split') doSplit(arg);
    else if (what === 'fuse') doFuse();
    else if (what === 'break') doBreak();
    else if (what === 'place') doPlace();
    else if (what === 'all') doAll();
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) P.leave(false); }
  };

  P.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m && S.v.cuts.indexOf(+m[1] || 10) >= 0) doSplit(+m[1] || 10);       // the 0 key stands for ten
    else if (code === 'KeyF') doFuse();
    else if (code === 'KeyB') doBreak();
    else if (code === 'Enter' || code === 'KeyP') doPlace();
    else if (code === 'KeyH') doHint();
    else if (code === 'Escape') P.act('leave');
  };

  P.tap = function (clientX, clientY) {
    if (!S || S.busy) return;
    var r = H.renderer.domElement.getBoundingClientRect(), i, o;
    ndc.set((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, H.camera);
    var hits = ray.intersectObjects(S.group.children, true);
    for (i = 0; i < hits.length; i++) {
      o = hits[i].object;
      if (o.userData.pid != null && S.vis[o.userData.pid]) { toggle(o.userData.pid); return; }
      if (o.userData.gap != null) {
        if (selIds().length === 1) doPlace(o.userData.gap); else say(S.T.first, 4);
        return;
      }
    }
  };

  P.session = function () { return S; };      // for tests

  /* Per frame: lift picked pieces, wobble refused ones, and keep the number tags over their planks. */
  P.update = function (dt, t) {
    if (!S) return;
    var a = H.ui.project(f2w(S.pierU, PIER_TOP, 3, tmpA)), ax = a.x, ay = a.y;
    var b = H.ui.project(f2w(S.pierU + 1, PIER_TOP, 3, tmpB));
    var ppm = Math.hypot(ax - b.x, ay - b.y);                  // pixels per metre at the work stone
    Object.keys(S.vis).forEach(function (id) {
      var v = S.vis[id], lift = S.sel[id] ? 0.22 : 0;
      v.body.position.y += (lift - v.body.position.y) * Math.min(1, dt * 14);
      if (v.wob > 0) { v.wob -= dt; v.body.rotation.z = Math.sin(v.wob * 42) * 0.09 * Math.max(0, v.wob / 0.45); } else v.body.rotation.z = 0;
      v.group.getWorldPosition(tmpA);
      tmpA.y += 0.5 + v.body.position.y;
      v.tag.style.fontSize = Math.round(21 * clamp((v.len * ppm + 4) / 52, 0.62, 1)) + 'px';
      v.tag.classList.toggle('tiny', v.len * ppm < 30);
      H.ui.placeTag(v.tag, tmpA, S.labelsOn && v.group.visible);
    });
    var stagger = S.forge && S.ghost.length > 1 ? 0.66 : 0;      // close-set crystal holes carry their tags at two heights
    S.ghost.forEach(function (it, i) {
      it.glow.material.opacity = 0.24 + Math.sin(t * 3) * 0.1;
      H.ui.placeTag(it.tag, f2w(it.mid, 1.25 + (i % 2) * stagger, -0.5, tmpA), S.labelsOn && it.open);
    });
  };
})(window);
