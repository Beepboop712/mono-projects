/* The lantern ring puzzle, for the Beam power. The rules live in ring.js, and the rings themselves are built in world.js.
   This file runs one visit to a ring: it draws what is carved on the floor, takes the turn the child adds up,
   swings the hatchling (or the mirror stone) by it, sends the beam, and gives the hatchling's hints.

   A place in the ring is [bearing, metres from the centre], with bearings counted clockwise from the sun stone. */
(function (root) {
  'use strict';
  var H = root.H, THREE = root.THREE, clamp = H.clamp, lerp = H.lerp, ease = H.ease;
  var B = H.beam = { active: false };
  var S = null;                            // the visit in progress
  var O = [0, 0], tmpA = new THREE.Vector3();
  var CARVED = 0xd9fff4, GOLD = 0xffd98a, SMALL = 1.7;      // SMALL: the biggest a dragon is drawn while it sits in a ring

  function name() { return H.state.name; }
  function fill(text) { return text.replace(/\{name\}/g, name()); }
  function say(text, secs) { H.ui.say(name(), text, secs || 5); }
  /* A ring's words may depend on the numbers in play, and one variant may bring words of its own. */
  function words(key) { var t = S.v[key] || S.beat[key]; return fill(typeof t === 'function' ? t(S.v) : t); }
  /* Timers and tweens that quietly stop if the child leaves the ring. */
  function later(secs, fn) { var me = S; H.wait(secs, function () { if (me && S === me) fn(); }); }
  function anim(dur, upd, done, e) {
    var me = S;
    return H.tween(dur, function (k) { if (S === me) upd(k); }, function () { if (S === me && done) done(); }, e);
  }
  function total() { return S.plan.reduce(function (s, t) { return s + t; }, 0); }
  function turnName(deg) { return H.turnName(deg, !!S.v.words); }

  /* ---------- starting and leaving ---------- */
  B.start = function (den) {
    if (B.active || H.puzzle.active) return false;
    var st = H.state, ds = H.replay.record(den), ring = den.ring, p = H.player;      // the den's own record, or a replay's
    if (ds.beatsDone >= den.beats.length) { H.denComplete(den); return false; }
    if (ds.level == null) {
      /* First visit: fix this ring's numbers from how the last den went. */
      ds.level = st.level;
      if (ds.level !== ring.level) { ring.setLevel(ds.level); ring.setDone(ds.beatsDone); H.fx.shake(0.25, 0.5); }
    }
    S = { den: den, ds: ds, ring: ring, level: ds.level, busy: true, hint: 0, plan: [], head: 0, tags: [], group: new THREE.Group(), sightGroup: null, sweep: null };
    /* In a ring the hatchling sits in the middle of the carvings. A full-grown dragon would hide them, so here it draws itself in. */
    S.size = Math.min(H.dragon.size, SMALL);
    H.dragon.group.scale.setScalar(S.size);
    H.scene.add(S.group);
    den.stones.forEach(function (s) { s.beam.visible = false; });       // the den stone's tall light would cross the view
    B.active = true;
    H.setMode('puzzle');
    var stand = ring.at([174, H.RING.R + 1.1]);
    H.placePlayer(stand.x, stand.z, Math.atan2(ring.x - stand.x, ring.z - stand.z));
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
    s.ring.setDone(s.ds.beatsDone);          // an unfinished beat starts again next time, with its lanterns dark
    if (s.ring.mirror) s.ring.mirror.set(0);
    H.dragon.group.scale.setScalar(H.dragon.size);
    clearTags();
    H.scene.remove(s.group);
    S = null; B.active = false; H.workLight = null;
    H.ui.showBench(false); H.ui.closeDream();
    H.cam.clearOverride(1.0);
    H.dragon.follow();
    H.player.frozen = false;
    H.setMode('play');
    H.replay.end(s.den);                      // a ring that was being played again goes back to how it was
    H.refreshDens();
    H.save();
  };

  function clearTags() { S.tags.forEach(function (t) { H.ui.removeTag(t.el); }); S.tags = []; }
  function tag(cls, text, place, up, kind) {
    var el = H.ui.makeTag(cls);
    el.textContent = text;
    S.tags.push({ el: el, at: S.ring.at(place, up == null ? 0.25 : up), kind: kind || 'mark' });
    return el;
  }
  function dropTags(kind) {
    S.tags = S.tags.filter(function (t) { if (t.kind !== kind) return true; H.ui.removeTag(t.el); return false; });
  }

  /* ---------- one beat: some dark lanterns, and what is carved to help find them ---------- */
  function loadBeat(i) {
    var beat = S.den.beats[i], v = beat.variants[S.level], ring = S.ring;
    S.beatIndex = i; S.beat = beat; S.v = v; S.hint = 0; S.sight = false; S.plan = []; S.head = 0; S.busy = true;
    S.model = new H.RingModel(v);
    S.lamps = ring.of(i);
    ring.lanterns.forEach(function (L) { if (L.on) L.group.visible = L.beat <= i; });
    S.lamps.forEach(function (L) {           // this beat's lanterns rise out of the floor
      ring.light(L, false);
      anim(0.8, function (k) { L.group.position.y = lerp(-1.9, 0, k); }, null, ease.out);
    });
    if (ring.mirror) ring.mirror.set(0);
    H.workLight = ring.at(O, 4.5);
    buildMarks();
    aimCamera(1.1);
    var step = S.den.beats.length > 1 ? 'Part ' + (i + 1) + ' of ' + S.den.beats.length : (S.lamps.length === 1 ? 'One lantern' : S.lamps.length + ' lanterns');
    H.ui.benchSetup({
      ring: true, mirror: !!v.mirror, title: S.den.name, step: step, name: name(),
      tiles: v.tiles.map(function (t) { return { deg: t, label: v.words ? (t === 45 ? 'half a quarter' : H.turnWords(t).replace(/^a /, '')) : t + '°', say: turnName(t) }; })
    });
    perch();
    H.sfx.play('rumble'); H.fx.shake(0.1, 0.6);
    refreshUI();
    var ask = words('ask');
    later(0.9, function () { say(ask, clamp(ask.length / 13, 9, 14)); });
    later(1.5, function () { S.busy = false; refreshUI(); });
  }

  /* Seat the hatchling on the perch. It faces along the beam: where the pointer points, or at the mirror.
     A golden needle on the floor points the same way, so the direction can be read from above. */
  function perch() {
    var d = H.dragon, up = 0.62 + 0.42 * S.size, way = S.v.mirror ? 0 : S.head;
    d.script(S.ring.at(O, up), S.ring.at([way, 6], up));
    if (!S.needle) {
      S.needle = new THREE.Group();
      var shaft = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: GOLD })), tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 4), shaft.material);
      shaft.scale.set(0.09, 0.03, 1.5); shaft.position.z = 1.55;
      tip.rotation.x = Math.PI / 2; tip.position.z = 2.5; tip.scale.y = 1;
      S.needle.add(shaft); S.needle.add(tip);
      S.needle.position.copy(S.ring.at(O, 0.09));
    }
    if (S.needle.parent !== S.group) S.group.add(S.needle);
    S.needle.scale.setScalar(Math.max(1, 0.35 + 0.45 * S.size));        // long enough to show from under a grown dragon
    S.needle.rotation.y = S.ring.yaw(way);
  }

  /* ---------- carvings: lines, angles and their labels, drawn to their true size ---------- */
  function lines(pts, hex, opacity) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    var l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity: opacity == null ? 0.95 : opacity }));
    l.frustumCulled = false; l.renderOrder = 3;
    return l;
  }
  /* A straight stroke between two places, all of it or in dashes. */
  function stroke(pts, a, b, dash, up) {
    var ring = S.ring, p = ring.at(a, up || 0.07), q = ring.at(b, up || 0.07), len = p.distanceTo(q), n, i, u0, u1;
    if (!dash) { pts.push(p.x, p.y, p.z, q.x, q.y, q.z); return; }
    n = Math.max(1, Math.round(len / 0.62));
    for (i = 0; i < n; i++) {
      u0 = i / n; u1 = (i + 0.55) / n;
      pts.push(lerp(p.x, q.x, u0), p.y, lerp(p.z, q.z, u0), lerp(p.x, q.x, u1), p.y, lerp(p.z, q.z, u1));
    }
  }
  var bearing = H.ringBearing, step = H.ringStep;
  /* An arc about a place, from bearing b0 clockwise through `span` degrees (which may be negative). */
  function arc(pts, at, b0, span, r, up) {
    var n = Math.max(2, Math.ceil(Math.abs(span) / 6)), i, p = null, q;
    for (i = 0; i <= n; i++) {
      q = S.ring.at(step(at, b0 + span * i / n, r), up || 0.07);
      if (p) pts.push(p.x, p.y, p.z, q.x, q.y, q.z);
      p = q;
    }
  }
  function buildMarks() {
    var v = S.v, ring = S.ring, pts = [], R = H.RING.R, i, t;
    while (S.group.children.length) S.group.remove(S.group.children[0]);
    clearTags();
    S.sightGroup = null; S.sweep = null;
    /* Marks round the floor. A few are long lines from the middle; many are short strokes at the rim, like a dial. */
    if (v.ticks) {
      for (t = 0; t < 360; t += v.ticks) {
        if (v.ticks >= 45) stroke(pts, [t, 1.3], [t, R - 1.5]);
        else stroke(pts, [t, t % 90 === 0 ? R - 2.9 : (t % 30 === 0 ? R - 2.4 : R - 1.95)], [t, R - 1.5]);
      }
    }
    (v.marks || []).forEach(function (m) {
      var b0, b1, span, r, mid, deg, e1, e2;
      if (m.k === 'seg') stroke(pts, m.a, m.b, m.dash);
      else if (m.k === 'ang' || m.k === 'sq') {
        b0 = bearing(m.at, m.a); b1 = bearing(m.at, m.b); span = H.turnWrap(b1 - b0);
        if (m.k === 'sq') {
          e1 = step(m.at, b0, 0.75); e2 = step(m.at, b0 + span, 0.75); mid = step(e1, b0 + span, 0.75);
          stroke(pts, e1, mid); stroke(pts, mid, e2);
          return;
        }
        deg = Math.abs(span);
        r = m.r || H.ringArc(m.at, deg);
        arc(pts, m.at, b0, span, r);
        tag(m.label === '?' ? 'ask' : 'ang', m.label, step(m.at, b0 + span / 2, r + (m.label.length > 4 ? 1.3 : 0.75)), 0.3);
      } else if (m.k === 'same') {
        mid = H.ringXY(m.a); e1 = H.ringXY(m.b);
        mid = H.ringPolar((mid.f + e1.f) / 2, (mid.r + e1.r) / 2); b0 = bearing(m.a, m.b);
        stroke(pts, step(mid, b0 + 90, 0.3), step(mid, b0 - 90, 0.3));
        stroke(pts, step(step(mid, b0, 0.16), b0 + 90, 0.3), step(step(mid, b0, 0.16), b0 - 90, 0.3));
      } else if (m.k === 'stone') {
        var rock = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.6, 7), H.flatMat(0x7d887a));
        rock.position.copy(ring.at(m.at, 0.3)); rock.castShadow = true; S.group.add(rock);
      } else if (m.k === 'round') {
        arc(pts, O, 8, 344, 1.7);
        e1 = step(O, 352, 1.7);
        stroke(pts, e1, step(e1, 352 + 90 - 150, 0.4)); stroke(pts, e1, step(e1, 352 + 90 + 150, 0.4));        // an arrowhead: all the way round
        tag('ang', m.label, [180, 2.5], 0.3);
      }
    });
    if (pts.length) S.group.add(lines(pts, CARVED));
  }

  /* Dragon sight: golden marks round whatever turns, counted from where it faces now, with a number at every third one. */
  function buildSight() {
    var v = S.v, pts = [], unit = v.words ? 45 : 10, mirror = !!v.mirror, at = mirror ? S.ring.mirror.place : O;
    var base = mirror ? 180 + S.model.a : S.model.a, r0 = mirror ? 1.15 : 3.5, reach = mirror ? 90 : 180, t, long, r1;
    if (S.sightGroup) S.group.remove(S.sightGroup);
    dropTags('sight');
    for (t = -reach + (mirror ? unit : 0); t <= reach - (mirror ? unit : 0); t += unit) {
      if (t === -180) continue;
      long = v.words ? t % 90 === 0 : t % 30 === 0;
      r1 = r0 + (long ? (mirror ? 0.42 : 0.6) : (mirror ? 0.22 : 0.3));
      var p = step(at, base + t, r0), q = step(at, base + t, r1), a = S.ring.at(p, 0.09), b = S.ring.at(q, 0.09);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      if (long && t !== 0 && !v.words) tag('tick', String(Math.abs(t)), step(at, base + t, r1 + (mirror ? 0.42 : 0.5)), 0.2, 'sight');
    }
    if (mirror) {      // which way the mirror faces now
      stroke(pts, at, step(at, base, 2.1), true, 0.09);
    }
    S.sightGroup = lines(pts, GOLD);
    S.group.add(S.sightGroup);
  }

  /* Frame the whole ring from behind the hatchling, however wide or tall the screen is. */
  function aimCamera(dur) {
    var cam = H.camera, R = H.RING.R, tall = cam.aspect < 1, el = (tall ? 64 : 52) * Math.PI / 180;
    var hHalf = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect), vHalf = cam.fov * Math.PI / 360;
    var D = Math.max((R + 1.4) / Math.tan(hHalf), (R + 1) * Math.sin(el) / Math.tan(vHalf) * (tall ? 1.3 : 1.62));
    var back = tall ? 3.2 : 2.6;                // look a little this side of the middle: the tools cover the foot of the screen
    H.cam.setOverride(S.ring.at([180, back + Math.cos(el) * D], 0.3 + Math.sin(el) * D), S.ring.at([180, back], 0.3), dur);
  }
  B.onResize = function () { if (S) aimCamera(0.3); };

  /* ---------- turning and sending the beam ---------- */
  /* The wedge swept by a turn, laid on the floor round whatever turned. */
  function wedge(at, b0, span, r) {
    var n = Math.max(2, Math.ceil(Math.abs(span) / 5)), pos = [], i, c = S.ring.at(at, 0.05), p = null, q;
    for (i = 0; i <= n; i++) {
      q = S.ring.at(step(at, b0 + span * i / n, r), 0.05);
      if (p) { if (span > 0) pos.push(c.x, c.y, c.z, q.x, q.y, q.z, p.x, p.y, p.z); else pos.push(c.x, c.y, c.z, p.x, p.y, p.z, q.x, q.y, q.z); }
      p = q;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    return geo;
  }
  function showSweep(a0, span) {
    var mirror = !!S.v.mirror, at = mirror ? S.ring.mirror.place : O, r = mirror ? 1.5 : 3.1, base = mirror ? 180 + a0 : a0;
    if (!S.sweep) {
      S.sweep = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }));
      S.sweep.frustumCulled = false; S.sweep.renderOrder = 2;
      S.group.add(S.sweep);
    }
    S.sweep.geometry.dispose();
    S.sweep.geometry = wedge(at, base, span, r);
    S.sweep.material.opacity = 0.4;
    S.sweep.visible = Math.abs(span) > 0.5;
  }
  function hideSweep() {
    var w = S.sweep;
    dropTags('sweep');
    if (w) anim(0.5, function (k) { w.material.opacity = 0.4 * (1 - k); }, function () { w.visible = false; });
  }
  /* A bar of light from one point to the next, which fades. */
  function flash(points, done) {
    var hex = H.dragon.fire.trail, bars = [], i;
    for (i = 0; i + 1 < points.length; i++) {
      var a = points[i], b = points[i + 1], len = a.distanceTo(b);
      var bar = new THREE.Mesh(H.BOX, new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      bar.position.copy(a).add(b).multiplyScalar(0.5);
      bar.lookAt(b); bar.scale.set(0.16, 0.16, len);
      bar.renderOrder = 6; S.group.add(bar); bars.push(bar);
      for (var n = 0; n < 9; n++) {
        var u = Math.random();
        H.fx.emit(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u), (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8, n % 2 ? hex : 0xfff3d6, 0.5 + Math.random() * 0.4, -0.3);
      }
    }
    var grp = S.group;
    anim(0.55, function (k) { bars.forEach(function (m) { m.material.opacity = 0.95 * (1 - k * k); m.scale.x = m.scale.y = 0.16 + 0.14 * k; }); },
      function () { bars.forEach(function (m) { grp.remove(m); m.material.dispose(); }); if (done) done(); });
  }
  /* Where the light goes when the pointer has turned to `a`: the points of its path. hit: the lantern it lands on, if any. */
  function path(a, hit, blocked) {
    var ring = S.ring, d = H.dragon, pts = [new THREE.Vector3(d.pos.x, d.pos.y + 0.1, d.pos.z)], R = H.RING.R - 0.4;
    if (!S.v.mirror) {
      pts.push(hit ? ring.at(hit.p, 1.5) : ring.at([a, R], 1.0));
      return pts;
    }
    var m = ring.mirror.place, phi = 180 + 2 * a, o = H.ringXY(m), ux = Math.cos(phi * Math.PI / 180), uy = Math.sin(phi * Math.PI / 180), bq, t;
    pts.push(ring.at(m, 1.05));
    if (blocked) return pts;
    if (hit) { pts.push(ring.at(hit.p, 1.5)); return pts; }
    bq = o.f * ux + o.r * uy;
    t = -bq + Math.sqrt(Math.max(0, bq * bq - (o.f * o.f + o.r * o.r - R * R)));       // where it would cross the rim
    pts.push(ring.at(H.ringPolar(o.f + ux * t, o.r + uy * t), 0.9));
    return pts;
  }

  /* Swing whatever turns to angle `a`, and keep the hatchling looking down the beam. */
  function point(a) {
    S.head = a;
    if (S.v.mirror) S.ring.mirror.set(a); else perch();
  }
  function missText(res, deg) {
    var side;
    if (res.why === 'blocked') return 'The mirror has turned its back on the beam.';
    if (res.why === 'lit') return 'That lantern is already alight.';
    if (S.v.mirror) {
      if (res.need * deg < 0) return 'The light swung the wrong way. The lantern is on the other side.';
      return Math.abs(deg) < Math.abs(res.need) ? 'The mirror did not turn far enough. The light fell short of the lantern.' : 'The mirror turned too far. The light swung past the lantern.';
    }
    side = res.off > 0 ? 'right' : 'left';
    return Math.abs(res.off) <= 20 ? 'So close. The lantern is just to the ' + side + ' of where the beam landed.' : 'The beam missed. The lantern is further round to the ' + side + '.';
  }
  /* dir: +1 swings the beam to the right, -1 to the left. A mirror turns the other way to do it. */
  function doSend(dir) {
    var amount = total(), mirror = !!S.v.mirror, a0, deg, res, dur;
    if (!S || S.busy) return;
    if (!amount) { say(mirror ? 'Add up a turn for the mirror first.' : 'Add up a turn first.', 4); return; }
    a0 = S.model.a; deg = amount * dir * (mirror ? -1 : 1);
    res = S.model.send(deg);
    S.busy = true; refreshUI();
    dur = clamp(amount / 150, 0.55, 1.5);
    tag('sweep', turnName(amount), step(mirror ? S.ring.mirror.place : O, (mirror ? 180 : 0) + a0 + deg / 2, mirror ? 2.3 : 3.9), 0.5, 'sweep');
    H.sfx.play('whoosh');
    anim(dur, function (k) { point(a0 + deg * k); showSweep(a0, deg * k); }, function () {
      var hit = res.ok ? S.lamps[res.i] : null;
      H.sfx.play('cut');
      flash(path(a0 + deg, hit, res.why === 'blocked'));
      if (res.ok) {
        S.ring.light(hit, true);
        var w = S.ring.at(hit.p, 1.5);
        H.fx.burst(w.x, w.y, w.z, 0xffe9a8, 26, 2.6, 0.8, 1);
        H.sfx.play('good');
        if (!S.v.keep) S.plan = [];
        later(0.6, function () {
          hideSweep();
          if (S.sight) buildSight();
          if (S.model.left() === 0) beatComplete();
          else { say(S.model.left() === 1 ? 'Alight! One more lantern.' : 'Alight! ' + S.model.left() + ' more lanterns.', 4); S.busy = false; refreshUI(); }
        });
      } else {
        H.sfx.play('no');
        say(missText(res, deg), 6);
        later(0.7, function () {
          hideSweep();
          anim(0.5, function (k) { point(a0 + deg * (1 - k)); }, function () { point(a0); S.busy = false; refreshUI(); }, ease.inOut);
        });
      }
    }, ease.inOut);
  }

  function doTile(deg) {
    if (!S || S.busy || S.v.tiles.indexOf(deg) < 0) return;
    if (total() + deg > 360) { say('That is more than a full turn. Take a turn back first.', 4); return; }
    S.plan.push(deg);
    H.sfx.play('pick');
    refreshUI();
  }
  function doUndo() {
    if (!S || S.busy || !S.plan.length) return;
    S.plan.pop();
    H.sfx.play('pick');
    refreshUI();
  }
  function doReset() {
    if (!S || S.busy) return;
    var m = S.model.mistakes;
    S.model = new H.RingModel(S.v); S.model.mistakes = m;
    S.lamps.forEach(function (L) { S.ring.light(L, false); });
    S.plan = [];
    hideSweep();
    point(0);
    if (S.sight) buildSight();
    H.sfx.play('whoosh');
    refreshUI();
  }

  /* ---------- hints: look, then dragon sight, then a worked example ---------- */
  function doHint() {
    if (!S || S.busy) return;
    S.hint = Math.min(3, S.hint + 1);
    if (S.hint === 1) {
      H.sfx.play('chirp');
      say(words('hint1'), 10);
    } else if (S.hint === 2) {
      S.sight = true;
      buildSight();
      H.sfx.play('sight');
      if (S.v.mirror) say('Dragon sight! Golden marks ring the mirror, ' + (S.v.words ? 'half a quarter turn' : '10 degrees') + ' apart, and a dotted line shows which way it faces. It must face halfway between the beam and the lantern.', 12);
      else say('Dragon sight! Golden marks ring ' + name() + ', ' + (S.v.words ? 'half a quarter turn' : '10 degrees') + ' apart, counted from where it is facing now.', 10);
    } else {
      var dreams = (S.v.words && S.den.dreamsWords) || S.den.dreams;
      H.ui.openDream(dreams[Math.min(S.beatIndex, dreams.length - 1)], name(), 'ring');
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
      say('Every lantern is alight. More are rising.', 4);
      later(1.4, function () { loadBeat(ds.beatsDone); });
    } else {
      var den = S.den;
      S.finishing = true;
      later(1.0, function () { B.leave(true); H.denComplete(den); });
    }
  }

  /* ---------- wiring to the tool buttons and the keyboard ---------- */
  function planHTML() {
    var v = S.v, sum = total();
    if (!sum) return '';
    if (v.words || S.plan.length === 1) return '<span>' + H.escapeHTML(turnName(sum)) + '</span>';
    return S.plan.map(function (t) { return t + '°'; }).join('<span>+</span>') + '<span>= ' + sum + '°</span>';
  }
  function refreshUI() {
    if (!S) return;
    var sum = total(), busy = S.busy, mirror = !!S.v.mirror, tip;
    if (!sum) tip = mirror ? 'Add up how far the mirror must turn.' : 'Add up how far the beam must turn.';
    else tip = (mirror ? 'The mirror will turn ' : 'The beam will turn ') + turnName(sum) + '. Send it left or right.';
    H.ui.benchRefresh({
      ring: true, rune: planHTML(), tip: tip, hint: S.hint, idle: !busy,
      tiles: S.v.tiles.map(function (t) { return !busy && sum + t <= 360; }), undo: !busy && S.plan.length > 0, go: !busy && sum > 0
    });
  }

  B.act = function (what, arg) {
    if (!S) return;
    if (what === 'tile') doTile(arg);
    else if (what === 'undo') doUndo();
    else if (what === 'left') doSend(-1);
    else if (what === 'right') doSend(1);
    else if (what === 'reset') doReset();
    else if (what === 'hint') doHint();
    else if (what === 'leave') { if (!S.finishing) B.leave(false); }
  };

  B.key = function (code) {
    if (!S) return;
    var m = /^(?:Digit|Numpad)(\d)$/.exec(code);
    if (m && +m[1] >= 1 && +m[1] <= S.v.tiles.length) doTile(S.v.tiles[+m[1] - 1]);
    else if (code === 'Backspace' || code === 'KeyB') doUndo();
    else if (code === 'KeyH') doHint();         // sending the beam has no key: a stray press would cost a miss
    else if (code === 'Escape') B.act('leave');
  };
  B.tap = function () {};

  B.session = function () { return S; };      // for tests

  /* Per frame: keep the carved numbers over their angles, and apart from each other. The numbers of dragon sight
     and of a turn in progress stand where they are put. */
  var marks = [];
  B.update = function () {
    if (!S) return;
    marks.length = 0;
    for (var i = 0; i < S.tags.length; i++) {
      if (S.tags[i].kind === 'mark') marks.push(S.tags[i]);
      else H.ui.placeTag(S.tags[i].el, tmpA.copy(S.tags[i].at), true);
    }
    H.ui.placeTags(marks);
  };
})(window);
