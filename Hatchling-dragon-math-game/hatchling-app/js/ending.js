/* The ending, for now: the Gathering.

   When every Elder there is has been woken, the Elders fly to the nest on Meadow Isle's beach, where the game began.
   They circle it and lend the hatchling their light, and its wings turn gold. A closing card says what the child and
   the dragon did, and from then on the child can ride the dragon to any isle from the journal.

   "Every Elder there is" is counted from the isles that exist, and a saved game remembers how many Elders were awake
   when it saw the Gathering. So an isle added later moves the ending further off, and a game that has already seen
   this one will see the next. The Elders' words are put together from each isle's own entry in H.ISLE_TEXT.

   The first part of this file is plain rules and words, so it can be checked without a browser. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {}, THREE = root.THREE;
  var ending = H.ending = {};
  var NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen'];

  ending.isles = function () { return H.ISLE_TEXT.length; };
  /* Is every Elder awake? */
  ending.all = function (game) {
    var n = ending.isles(), a = Array.isArray(game.awake) ? game.awake : [], i;
    for (i = 0; i < n; i++) if (!a[i]) return false;
    return n > 0;
  };
  /* Has this game seen a Gathering? It rides the dragon and its wings are gold from then on. */
  ending.seen = function (game) { return (game.ended || 0) > 0; };
  /* Is a Gathering owed: every Elder awake, and more of them than when one was last seen? */
  /* The isles the child can be taken to from the journal, by their numbers. Before the Gathering: the isles the child
     has already set foot on, which is Meadow Isle and every isle whose breath is awake in the saved game. The hatchling
     knows the way back to those. After the Gathering: every isle, been to or not, because the dragon carries the child. */
  ending.rides = function (game) {
    var out = [];
    H.ISLE_TEXT.forEach(function (t, i) { if (ending.seen(game) || !t.flag || game[t.flag]) out.push(i); });
    return out;
  };
  ending.due = function (game) { return ending.all(game) && (game.ended || 0) < ending.isles(); };
  /* Make a saved count safe to use. */
  ending.mend = function (v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(Math.floor(v), ending.isles()) : 0; };

  /* What the child and the dragon did, counted from the saved game. */
  ending.tally = function (game) {
    var out = { gold: 0, silver: 0, bronze: 0, scales: 0, of: 0, problems: 0, wonders: 0, wondersOf: H.folk ? H.folk.WONDERS : 0, sparks: H.shop.earned(game), minutes: Math.round((game.time > 0 ? game.time : 0) / 60) };
    H.DENS.forEach(function (d) {
      var ds = (game.dens || {})[d.id] || {};
      if (d.kind === 'den') { out.of++; if (ds.medal === 'gold' || ds.medal === 'silver' || ds.medal === 'bronze') { out.scales++; out[ds.medal]++; } }
      out.problems += Math.max(0, Math.min(d.beats.length, ds.beatsDone || 0));
    });
    out.wonders = game.folk && Array.isArray(game.folk.wonders) ? game.folk.wonders.length : 0;
    return out;
  };
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }
  /* Everything said at the Gathering, and on the card that closes it. */
  ending.words = function (game) {
    var name = game.name || 'Ember', n = ending.isles(), N = NUMBER[n] || String(n), t = ending.tally(game);
    var did = H.ISLE_TEXT.map(function (x) { return x.did || 'learned'; });
    var list = did.length > 1 ? did.slice(0, -1).join(', ') + ' and ' + did[did.length - 1] : did[0];
    var medals = [many(t.gold, 'gold', 'gold'), many(t.silver, 'silver', 'silver'), many(t.bronze, 'bronze', 'bronze')].join(', ');
    return {
      coming: 'Wings, far out over the sea. ' + N + ' pairs of them.',
      praise: N + ' isles. ' + N + ' breaths. One dragon. You ' + list + ', and every answer was your own.',
      gift: name + ', you are a hatchling no longer. Carry your friend wherever the wind goes.',
      after: 'Open your journal to ride ' + name + ' to any isle.',
      title: 'The isles are yours',
      card: 'You and ' + name + ' woke every Elder. Together you solved ' + many(t.problems, 'problem', 'problems') + ' and earned ' + t.scales + ' of ' + t.of + ' scales (' + medals + '). You heard ' +
        t.wonders + ' of ' + t.wondersOf + ' wonders, earned ' + many(t.sparks, 'spark', 'sparks') + ', and played for ' + many(t.minutes, 'minute', 'minutes') + '. ' + name + ' will carry you to any isle now: the rides are in your journal.',
      rows: H.shop.shelf(game).map(function (r) { return { name: r.name, line: H.ISLE_TEXT[r.isle].line, power: H.ISLE_TEXT[r.isle].power, awake: r.awake, medals: r.medals }; })
    };
  };
  /* Where a ride sets the child down on each isle: beside the nest at home, else where the path begins. */
  ending.landing = function (isle) {
    if (isle === 0) return { x: H.nest.HOME.x, z: H.nest.HOME.z, facing: Math.PI };
    var a = H.W.toWorld(isle, 0, 97.5);
    return { x: a.x, z: a.z, facing: H.W.ISLES[isle].cx > H.W.ISLES[0].cx ? Math.PI / 2 : -Math.PI / 2 };
  };

  /* ---------- everything below needs the 3D world and the page ---------- */
  var S = null;                 // the Gathering in progress: { t, again, next, card }
  var flyers = null, N = null, UPY = null, v1 = null, v2 = null;

  function part(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  function tri(pts, mat, parent) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    geo.computeVertexNormals();
    return part(geo, mat, 0, 0, 0, parent);
  }
  /* An Elder on the wing, about seven metres from nose to tail, in the colours of the Elder asleep on its isle. Its nose points along +z. */
  function makeFlyer(look, i) {
    var flat = H.flatMat, g = new THREE.Group(), skin = flat(look.skin), belly = flat(look.belly), dark = flat(look.dark, { side: THREE.DoubleSide }), horn = flat(look.horn), m;
    var eye = new THREE.MeshBasicMaterial({ color: look.awake });
    m = part(new THREE.SphereGeometry(1, 12, 9), skin, 0, 0, 0, g); m.scale.set(0.78, 0.64, 1.75);
    m = part(new THREE.SphereGeometry(1, 10, 7), belly, 0, -0.24, 0.1, g); m.scale.set(0.64, 0.44, 1.5);
    m = part(new THREE.SphereGeometry(1, 9, 7), skin, 0, 0.34, 1.75, g); m.scale.set(0.42, 0.42, 0.85);            // neck
    m = part(new THREE.SphereGeometry(0.54, 10, 8), skin, 0, 0.62, 2.5, g); m.scale.set(1, 0.86, 1.25);            // head
    part(new THREE.BoxGeometry(0.6, 0.32, 0.8), skin, 0, 0.5, 3.15, g);
    part(new THREE.BoxGeometry(0.52, 0.12, 0.7), belly, 0, 0.3, 3.1, g);
    [-1, 1].forEach(function (s) {
      part(new THREE.ConeGeometry(0.11, 0.8, 5), horn, s * 0.3, 1.05, 2.1, g).rotation.x = -0.9;
      part(new THREE.SphereGeometry(0.09, 6, 5), eye, s * 0.36, 0.78, 2.82, g);
    });
    part(new THREE.ConeGeometry(0.5, 2.7, 6), skin, 0, 0, -2.75, g).rotation.x = -Math.PI / 2;                     // tail
    m = part(new THREE.OctahedronGeometry(0.6, 0), dark, 0, 0, -4.2, g); m.scale.set(1, 0.2, 1.3);
    for (var k = 0; k < 5; k++) part(new THREE.ConeGeometry(0.14, 0.42, 4), horn, 0, 0.72 - k * 0.03, 0.9 - k * 0.6, g);      // spines down the back
    var wings = [-1, 1].map(function (s) {
      var pivot = new THREE.Group();
      pivot.position.set(s * 0.55, 0.3, 0.35); pivot.userData.live = true; g.add(pivot);
      tri([0, 0, 0.95, s * 4.1, 0.5, 0.25, s * 3.4, 0.1, -1.7], dark, pivot);
      tri([0, 0, 0.95, s * 3.4, 0.1, -1.7, 0, 0, -1.2], dark, pivot);
      H.mergeStatic(pivot);
      return pivot;
    });
    H.mergeStatic(g);
    var aura = H.halo(look.aura, 10, 0.3, true); g.add(aura);
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.085, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: look.awake, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    g.visible = false; beam.visible = false; beam.frustumCulled = false;
    H.scene.add(g); H.scene.add(beam);
    /* The way it comes from: the direction of its own isle. Elders from the same side are fanned out, the nearest isle's
       first, so that no two fly in one behind the other. */
    var I0 = H.W.ISLES[0], dx = H.W.ISLES[i].cx - I0.cx;
    var side = H.W.ISLES.filter(function (I) { return (I.cx - I0.cx) * dx > 0; }).sort(function (a, b) { return Math.abs(a.cx - I0.cx) - Math.abs(b.cx - I0.cx); });
    var rank = side.indexOf(H.W.ISLES[i]), fan = dx > 0 ? 0.12 - 0.42 * rank : (rank < 3 ? (rank - 1) * 0.3 : (rank % 2 ? -1 : 1) * (0.6 + 0.15 * Math.floor((rank - 3) / 2)));
    var dir = dx === 0 ? [0, -1] : [dx > 0 ? 1 : -1, fan], len = Math.hypot(dir[0], dir[1]);
    return { group: g, wings: wings, beam: beam, look: look, dir: [dir[0] / len, dir[1] / len], px: 0, pz: 0, yaw: 0 };
  }

  /* Where Elder i flies at time T: in from the sea, round the nest, and away again. */
  function place(f, i, T, dt, t) {
    var n = flyers.length, a = 0.6 + i * (H.TAU / n) + T * 0.34, R = 10.5, begins = 1.0 + i * 0.45;
    var rx = N.x + Math.cos(a) * R, ry = N.y + 9 + Math.sin(T * 0.7 + i * 1.3) * 0.5, rz = N.z + Math.sin(a) * R, e, k, x, y, z;
    if (T < begins) { f.group.visible = false; return; }
    e = Math.min(1, (T - begins) / 5.4); k = 1 - Math.pow(1 - e, 3);
    x = (N.x + f.dir[0] * 135) * (1 - k) + rx * k; y = (N.y + 46) * (1 - k) + ry * k; z = (N.z + f.dir[1] * 135) * (1 - k) + rz * k;
    if (T > 22 + i * 0.25) {
      e = Math.min(1, (T - 22 - i * 0.25) / 5.2); k = e * e;
      x += f.dir[0] * 150 * k; y += 42 * k; z += f.dir[1] * 150 * k;
      if (e >= 1) { f.group.visible = false; return; }
    }
    if (!f.group.visible) { f.group.visible = true; f.px = x - f.dir[0]; f.pz = z - f.dir[1]; }
    if (Math.hypot(x - f.px, z - f.pz) > 0.001) f.yaw += H.angDiff(f.yaw, Math.atan2(x - f.px, z - f.pz)) * Math.min(1, dt * 6);
    f.px = x; f.pz = z;
    f.group.position.set(x, y, z);
    f.group.rotation.set(0, f.yaw, 0.3, 'YXZ');                                 // banked into the turn
    k = 0.2 + Math.sin(t * 4.6 + i * 1.7) * 0.5;
    f.wings[0].rotation.z = -k; f.wings[1].rotation.z = k;
  }

  /* A beam of each Elder's light, from its jaws to the hatchling. */
  function shine(f, T) {
    var k = T < 15 || T > 20.6 ? 0 : Math.min(1, (T - 15) / 0.7, (20.6 - T) / 0.7), d = H.dragon.pos, len;
    f.beam.visible = k > 0;
    if (!k) return;
    f.group.updateMatrixWorld(true);
    v1.set(0, 0.4, 3.5).applyMatrix4(f.group.matrixWorld);
    v2.set(d.x - v1.x, d.y - v1.y, d.z - v1.z); len = v2.length() || 1;
    f.beam.position.set((v1.x + d.x) / 2, (v1.y + d.y) / 2, (v1.z + d.z) / 2);
    f.beam.quaternion.setFromUnitVectors(UPY, v2.multiplyScalar(1 / len));
    f.beam.scale.set(1, len, 1);
    f.beam.material.opacity = 0.55 * k * (0.8 + Math.sin(T * 14) * 0.2);
  }

  function shot(px, py, pz, lx, ly, lz, secs) {
    H.cam.setOverride(new THREE.Vector3(N.x + px, N.y + py, N.z + pz), new THREE.Vector3(N.x + lx, N.y + ly, N.z + lz), secs);
  }
  /* What happens when, in seconds from the start. */
  var CUES = [
    [0, function (w) { shot(0.4, 2.3, 12.6, 0, 10, -7, 1.2); H.ui.say(H.state.name, w.coming, 5.5); }],
    [6.3, function () { H.sfx.play('roar'); H.fx.shake(0.22, 1.6); shot(-7.5, 3.6, 12, 0, 8.2, 0, 2.4); }],
    [7.4, function (w) { H.ui.say('The Elders', w.praise, 7.4); }],
    [15, function () { shot(5.2, 4.4, 7.4, -0.4, 5.4, 1.4, 1.8); H.sfx.play('rumble'); }],
    [17.6, function () {
      var d = H.dragon.pos, st = H.state;
      H.fx.burst(d.x, d.y, d.z, 0xffd24a, 70, 5.5, 1.5, 1); H.fx.burst(d.x, d.y, d.z, 0xfff3d6, 40, 3.2, 1.1, 0.5);
      H.fx.shake(0.3, 0.9); H.sfx.play('medal'); H.music.flourish();
      if (!S.again) { st.ended = ending.isles(); H.refreshState(); H.save(); }           // from this moment its wings are gold
    }],
    [18.5, function (w) { H.ui.say('The Elders', w.gift, 6.5); }],
    [22, function () { shot(0, 3, 15.5, 0, 15, -12, 2.6); H.sfx.play('whoosh'); }],
    [26.6, function (w) { S.card = true; H.ui.openEnding(w, finish); }]
  ];

  /* Begin the Gathering. again = it has been seen before and is only being watched again. */
  ending.start = function (again) {
    var st = H.state, p = H.player, home;
    if (S || H.mode !== 'play' || !st.started || (again ? !ending.seen(st) : !ending.due(st))) return false;
    N = H.egg; home = H.nest.HOME;
    UPY = UPY || new THREE.Vector3(0, 1, 0); v1 = v1 || new THREE.Vector3(); v2 = v2 || new THREE.Vector3();
    if (!flyers || flyers.length !== ending.isles()) flyers = H.ELDER_LOOK.slice(0, ending.isles()).map(makeFlyer);
    S = { t: -1, again: !!again, next: 0, card: false, words: ending.words(st) };
    p.frozen = true;
    H.setMode('cutscene');
    H.ui.hush();
    H.ui.fade(true);
    H.wait(0.4, function () {
      if (!S) return;
      H.placePlayer(home.x, home.z, Math.PI);
      H.dragon.pos.set(N.x - 0.6, p.y + 2.4, N.z + 1.4);
      H.cam.yaw = 0; H.cam.pitch = 0.3;
      H.ui.fade(false);
      S.t = 0;
    });
    return true;
  };
  /* The card has been read: hand the game back. */
  function finish() {
    var st = H.state, w = S ? S.words : ending.words(st);
    ending.stop();
    H.cam.clearOverride(1.4);
    H.player.frozen = false;
    H.dragon.follow();
    H.setMode('play');
    H.refreshState();
    H.save();
    H.wait(1.4, function () { if (H.mode === 'play') H.ui.say(st.name, w.after, 8); });
  }
  /* Put the Elders away, whatever was going on (a game is being swapped for another, or the Gathering is over). */
  ending.stop = function () {
    if (flyers) flyers.forEach(function (f) { f.group.visible = false; f.beam.visible = false; });
    S = null;
  };
  ending.running = function () { return !!S; };

  ending.update = function (dt, t) {
    var d = H.dragon, p = H.player, T, lift;
    if (!S || S.t < 0) return;
    S.t += dt; T = S.t;
    while (S && S.next < CUES.length && T >= CUES[S.next][0]) { CUES[S.next][1](S.words); if (S) S.next++; }
    if (!S) return;
    flyers.forEach(function (f, i) { place(f, i, T, dt, t); shine(f, T); });
    /* The hatchling waits over the nest, rises into the light, and comes down again with gold wings. */
    lift = T < 15 ? 0 : (T < 20.6 ? Math.min(1, (T - 15) / 2.2) : Math.max(0, 1 - (T - 20.6) / 2));
    lift = lift * lift * (3 - 2 * lift);
    if (!d.look) d.look = new THREE.Vector3();
    d.mode = 'script'; d.resting = false;
    d.target.set(N.x - 0.6, N.y + 2.4 + lift * 3.4, N.z + 1.4);
    d.look.set(p.x, p.y, p.z);
    if (T > 15.4 && T < 20.4 && Math.random() < dt * 30) {
      H.fx.emit(d.pos.x + (Math.random() - 0.5) * 1.6, d.pos.y + (Math.random() - 0.5) * 1.2, d.pos.z + (Math.random() - 0.5) * 1.6, 0, 1.2 + Math.random(), 0, Math.random() < 0.5 ? 0xffd24a : 0xfff3d6, 0.8, -0.2);
    }
  };

  /* After the Gathering the dragon carries the child to any isle. */
  ending.ride = function (isle) {
    var st = H.state, p = H.player, to, name;
    if (H.mode !== 'play' || ending.rides(st).indexOf(isle) < 0 || p.frozen || !H.W.ISLES[isle]) return false;
    to = ending.landing(isle); name = H.W.ISLES[isle].name;
    H.nest.travel(to.x, to.z, to.facing, ending.seen(st) ? st.name + ' set you down ' + H.shop.where(isle) + '.' : st.name + ' knew the way back to ' + name + '.');
    return true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
