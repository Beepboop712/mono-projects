/* The nest on the beach, and the things the traders sell for it.

   Every game begins at the nest on Meadow Isle's beach. Ten things can be bought for it at the stalls of the seven
   isles, so that it fills with keepsakes of the journey: a string of lanterns, a banner with the hatchling's name, a
   perch the dragon rests on, a shelf that shows every scale earned, a fire bowl that burns in the colour of the
   dragon's fire, a weather vane that turns an eighth of a turn at a time, a rug woven like a tile court, pots of
   orchids, an ice lantern, a sandcastle, a scarecrow and a little cairn. Each has a place of its own, and can be put out or packed away at the nest.
   None of them changes the math.

   Because the nest is a long walk from the later isles, the journal can fly the child home and back again.

   What is sold, what the shelf shows and how the rug is woven are plain data in shop.js. This file needs the 3D world. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {}, THREE = root.THREE;
  var nest = H.nest = {};
  var W, N, flat;
  var things = {};            // id -> the thing that stands at the nest
  var samples = {};           // id -> a copy on level ground, shown beside the child at a stall
  var sample = null, holding = false, shelfSaid = false, sig = '', sigT = 0, drawn = null, nameTex = null, nameCv = null;
  var fireOuter, fireInner, coalMat, fireGlow;
  var MEDAL = { gold: 0xffd24a, silver: 0xe1e8ee, bronze: 0xcf8a4f };
  var ISLE_HEX = [0x6fbf4a, 0xa06aff, 0x2fa07a, 0xf2b233, 0xe070b8, 0x8fd0f0, 0x4f7fe0, 0xb4d84a, 0xb4b8c6];      // the colour of each isle's row on the shelf
  var SEAT = 1.52;            // how high the perch's bar is
  /* Where each thing stands, in metres east and south of the nest, and which way it is turned. */
  var SPOT = {
    'nest-lanterns': [0, 0, 0],
    'nest-banner': [3.3, -1.1, 0],
    'nest-perch': [4.4, 2.5, -0.5],
    'nest-shelf': [0.95, -2.45, 0],
    'nest-bowl': [0.35, 2.5, 0],
    'nest-vane': [-3.3, 0.4, 0],
    'nest-rug': [-1.55, 1.45, 0],
    'nest-orchids': [0, 0, 0],
    'nest-icelamp': [-2.3, -1.4, 0],
    'nest-castle': [-0.9, 3.5, 0.35],
    'nest-scarecrow': [-3.5, 2.7, 0.6],
    'nest-cairn': [2.4, 3.8, 0]
  };

  function mesh(geo, mat, x, y, z, parent) { var m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  function box(w, h, d, mat, x, y, z, parent) { return mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); }
  function cyl(rt, rb, h, seg, mat, x, y, z, parent) { return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, parent); }
  function ball(r, mat, x, y, z, parent) { return mesh(new THREE.SphereGeometry(r, 9, 7), mat, x, y, z, parent); }
  function rock(r, mat, x, y, z, parent) { return mesh(new THREE.IcosahedronGeometry(r, 0), mat, x, y, z, parent); }
  function cone(r, h, seg, mat, x, y, z, parent) { return mesh(new THREE.ConeGeometry(r, h, seg), mat, x, y, z, parent); }
  /* A flat shape from corner points, three numbers to a corner, three corners to a face. */
  function panel(pts, mat, parent) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  }
  function lit(hex) { return new THREE.MeshBasicMaterial({ color: hex }); }
  var UP = new THREE.Vector3(0, 0, 1), aim3 = new THREE.Vector3();
  /* A thin bar from one point to another. */
  function stick(a, b, thick, mat, parent) {
    var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    var m = box(thick, thick, len, mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, parent);
    m.quaternion.setFromUnitVectors(UP, aim3.set(dx / len, dy / len, dz / len));
    return m;
  }

  /* ---------- the seven things ---------- */
  /* Each builder fills the group g, whose origin stands on the ground. gy(x, z) says how much higher or lower the ground
     is at a place inside the group. T is the thing's record: it may be given colliders (cols), a light (src), something
     to do every frame (tick) and something to show again when the game changes (paint). */
  var BUILD = {};

  /* Paper lanterns on a line between four poles, round the back of the nest. */
  BUILD['nest-lanterns'] = function (g, gy, T) {
    var wood = flat(0x6a4630), cord = flat(0x4a3a2c), cap = flat(0x3a2a22), hues = [0xffd27a, 0xff9a7a, 0x9fe8d0], paper = hues.map(lit);
    var posts = T.real ? [[-0.25, -3.0], [2.35, -3.45], [4.7, -2.2], [6.0, 0.2]] : [[-2.1, 0.3], [-0.7, -0.5], [0.7, -0.5], [2.1, 0.3]];
    var tops = posts.map(function (p) {
      var y = gy(p[0], p[1]);
      box(0.1, 2.7, 0.1, wood, p[0], y + 1.35, p[1], g);
      ball(0.075, cap, p[0], y + 2.73, p[1], g);
      if (T.real) T.cols.push([p[0], p[1], 0.14, 2.7]);
      return [p[0], y + 2.62, p[1]];
    });
    T.lamps = [];
    var n = 0, i, k, a, b, pts, t, sag;
    for (i = 0; i < tops.length - 1; i++) {
      a = tops[i]; b = tops[i + 1]; pts = [a];
      for (k = 1; k <= 2; k++) {
        t = k / 3; sag = 0.5 * 4 * t * (1 - t);
        pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag, a[2] + (b[2] - a[2]) * t]);
      }
      pts.push(b);
      for (k = 0; k < 3; k++) stick(pts[k], pts[k + 1], 0.025, cord, g);
      for (k = 1; k <= 2; k++) {
        var hue = hues[n % 3], p = pts[k], body = ball(0.15, paper[n++ % 3], p[0], p[1] - 0.24, p[2], g), halo = H.halo(hue, 1.5, 0.42);
        body.scale.y = 1.2;
        box(0.02, 0.1, 0.02, cord, p[0], p[1] - 0.05, p[2], g);
        cyl(0.07, 0.07, 0.035, 8, cap, p[0], p[1] - 0.075, p[2], g);
        cyl(0.06, 0.06, 0.03, 8, cap, p[0], p[1] - 0.425, p[2], g);
        halo.position.set(p[0], p[1] - 0.24, p[2]); g.add(halo);
        T.lamps.push(halo);
      }
    }
    if (T.real) T.src = { at: [3.0, 2.1, -2.4], color: 0xffc878, power: 0.8, reach: 9 };
    T.tick = function (dt, t) {
      for (var j = 0; j < T.lamps.length; j++) T.lamps[j].scale.setScalar(1.5 + Math.sin(t * 2.1 + j * 1.9) * 0.12);
    };
  };

  /* A flag on a tall pole. The hatchling's name is painted on the cloth, and reads the right way round from both sides. */
  BUILD['nest-banner'] = function (g, gy, T) {
    var wood = flat(0x6a4630), cloth = flat(0xffffff, { map: nameTex }), fl = new THREE.Group(), geo = new THREE.PlaneGeometry(1.75, 0.74);
    box(0.11, 3.5, 0.11, wood, 0, 1.75, 0, g);
    ball(0.1, flat(0xf2b233), 0, 3.56, 0, g);
    [-0.2, 0.2, -0.1].forEach(function (a, i) { rock(0.17, flat(0x8d8488), Math.cos(i * 2.1) * 0.2, 0.07, Math.sin(i * 2.1) * 0.2, g).rotation.y = a * 9; });
    fl.position.set(0, 3.02, 0); fl.userData.live = true; g.add(fl);
    mesh(geo, cloth, 0.95, 0, 0.012, fl);
    mesh(geo, cloth, 0.95, 0, -0.012, fl).rotation.y = Math.PI;
    box(0.04, 0.8, 0.04, wood, 0.06, 0, 0, fl);
    if (T.real) T.cols.push([0, 0, 0.16, 3.5]);
    T.tick = function (dt, t) { fl.rotation.y = Math.sin(t * 0.8) * 0.16 + Math.sin(t * 2.3) * 0.05; };
  };

  /* A perch of driftwood: a post, a bar across it, and a forked branch. */
  BUILD['nest-perch'] = function (g, gy, T) {
    var pale = flat(0xb89a74), grey = flat(0x9a8468), stone = flat(0x8d8488), m;
    m = cyl(0.11, 0.17, SEAT, 7, pale, 0, SEAT / 2, 0, g); m.rotation.z = 0.05;
    m = cyl(0.075, 0.09, 1.35, 7, grey, 0.04, SEAT - 0.06, 0, g); m.rotation.z = Math.PI / 2 - 0.05;
    m = cyl(0.03, 0.055, 0.5, 6, pale, -0.42, SEAT + 0.16, 0.02, g); m.rotation.z = 0.5;
    m = cyl(0.025, 0.045, 0.34, 6, grey, 0.52, SEAT + 0.08, -0.02, g); m.rotation.z = -0.7;
    [[0.2, 0.12], [-0.18, 0.14], [0.02, -0.22]].forEach(function (p, i) { rock(0.16 + i * 0.02, stone, p[0], 0.07, p[1], g).rotation.y = i * 1.3; });
    if (T.real) T.cols.push([0, 0, 0.3, SEAT + 0.2]);
  };

  /* A shelf with a row for each isle: five scales and, at the end of the row, a crystal for the isle's Elder. */
  BUILD['nest-shelf'] = function (g, gy, T) {
    var dark = flat(0x5f4028), board = flat(0x7a5234), pale = flat(0xc9a06a), hole = flat(0x3f2c1e), rows = nest.shelfRows || H.ISLE_TEXT.length, i, k, at, lens;
    /* Five rows fill the board. More rows sit closer together, and what they hold is made smaller to match. With more
       than eight the shelf is built wider, in two bays (shop.shelfPlan), so that a game of many isles still has room. */
    /* (nest.shelfRows, if it is set before the nest is built, makes a shelf of that many rows: for looking at a shelf of more rows than there are isles.) */
    var plan = H.shop.shelfPlan(rows), step = plan.step, size = plan.size, fx = plan.fx, half = plan.half, low = plan.per > 5;
    (plan.bays > 1 ? [-half, 0, half] : [-half, half]).forEach(function (x) { box(0.11, 2.3, 0.11, dark, x, gy(x, 0) / 2 + 1.15, 0, g).scale.y = 1 - gy(x, 0) / 2.3; });
    box(2 * half, low ? 1.94 : 1.72, 0.06, board, 0, low ? 1.25 : 1.36, -0.03, g);         // with six rows or more to a bay the board reaches lower
    box(2 * half + 0.22, 0.07, 0.36, dark, 0, 2.27, 0.06, g).rotation.x = 0.16;
    for (i = 0; i < rows; i++) {
      at = H.shop.shelfRow(plan, i);
      box(2.2 * fx, 0.04, 0.2, pale, at.x, at.y, 0.08, g);
      ball(0.075 * size, flat(ISLE_HEX[i] || 0xcfd8e8), at.x - 0.93 * fx, at.y + 0.115 * size, 0.09, g);
      for (k = 0; k < 5; k++) cyl(0.05 * size, 0.05 * size, 0.02, 8, hole, at.x + (-0.62 + k * 0.3) * fx, at.y + 0.16 * size, 0.012, g).rotation.x = Math.PI / 2;
    }
    lens = new THREE.SphereGeometry(0.115, 8, 6); lens.scale(1, 1.12, 0.34);
    T.scales = new THREE.InstancedMesh(lens, new THREE.MeshLambertMaterial({ color: 0xffffff }), rows * 5);
    T.scales.instanceColor = new THREE.BufferAttribute(new Float32Array(rows * 5 * 3), 3);        // room for every colour from the start: it is not made bigger later
    T.crests = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), rows);
    T.crests.instanceColor = new THREE.BufferAttribute(new Float32Array(rows * 3), 3);
    T.scales.frustumCulled = T.crests.frustumCulled = false;
    g.add(T.scales); g.add(T.crests);
    if (T.real) (plan.bays > 1 ? [-1.32, -0.66, 0, 0.66, 1.32] : [-0.72, 0, 0.72]).forEach(function (x) { T.cols.push([x, 0, 0.42, 2.3]); });
    T.paint = function () {
      var shelf = H.shop.shelf(H.state), m4 = new THREE.Matrix4(), col = new THREE.Color(), q = new THREE.Quaternion(), s = new THREE.Vector3(), at = new THREE.Vector3();
      shelf.forEach(function (row, r) {
        var place = H.shop.shelfRow(plan, r), yy = place.y + 0.16 * size;
        if (r >= rows) return;
        row.medals.forEach(function (medal, c) {
          s.setScalar(medal ? size : 0.0001);
          T.scales.setMatrixAt(r * 5 + c, m4.compose(at.set(place.x + (-0.62 + c * 0.3) * fx, yy, 0.07), q, s));
          T.scales.setColorAt(r * 5 + c, col.setHex(MEDAL[medal] || 0x000000));
        });
        s.set(size, 1.25 * size, size);
        T.crests.setMatrixAt(r, m4.compose(at.set(place.x + 0.93 * fx, yy, 0.09), q, s));
        T.crests.setColorAt(r, col.setHex(row.awake ? (ISLE_HEX[r] || 0xcfd8e8) : 0x40384a));
      });
      T.scales.instanceMatrix.needsUpdate = T.crests.instanceMatrix.needsUpdate = true;
      T.scales.instanceColor.needsUpdate = T.crests.instanceColor.needsUpdate = true;
    };
  };

  /* A block of clear ice on a slab of dark stone, with a light frozen into the middle of it. */
  BUILD['nest-icelamp'] = function (g, gy, T) {
    var ice = new THREE.MeshLambertMaterial({ color: 0xcfeaf6, transparent: true, opacity: 0.62 }), stone = flat(0x6c7a8c), glow = H.halo(0xbfeaff, 2.2, 0.5);
    cyl(0.42, 0.46, 0.14, 8, stone, 0, 0.07, 0, g);
    box(0.5, 0.62, 0.5, ice, 0, 0.47, 0, g).rotation.y = 0.5;
    mesh(new THREE.OctahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xeaffff }), 0, 0.47, 0, g);
    glow.position.set(0, 0.5, 0); g.add(glow);
    if (T.real) { T.cols.push([0, 0, 0.42, 0.85]); T.src = { at: [0, 0.6, 0], color: 0xbfeaff, power: 0.7, reach: 7 }; }
    T.tick = function (dt, t) { var s = 2.2 + Math.sin(t * 1.7) * 0.2; glow.scale.set(s, s, 1); };
  };

  /* A sandcastle: a low mound, four corner towers joined by walls, a gate in the front wall, and a keep with a flag. */
  BUILD['nest-castle'] = function (g, gy, T) {
    var sand = flat(0xe6d3a0), dark = flat(0xcdb884), wet = flat(0x8a7350), s = 0.42;
    cyl(0.78, 0.9, 0.16, 12, dark, 0, 0.08, 0, g);
    [[-s, -s], [s, -s], [-s, s], [s, s]].forEach(function (c) {
      cyl(0.15, 0.18, 0.5, 8, sand, c[0], 0.41, c[1], g);
      cyl(0.19, 0.15, 0.08, 8, dark, c[0], 0.7, c[1], g);                               // the top of a tower, turned out of a bucket
    });
    [[0, -s, 0], [0, s, 0], [-s, 0, 1], [s, 0, 1]].forEach(function (w) { var m = box(2 * s - 0.2, 0.3, 0.12, sand, w[0], 0.31, w[1], g); if (w[2]) m.rotation.y = Math.PI / 2; });
    box(0.2, 0.24, 0.14, wet, 0, 0.28, s, g);                                            // the gate
    box(0.34, 0.5, 0.34, sand, 0, 0.41, 0, g);
    cyl(0.1, 0.12, 0.3, 8, sand, 0, 0.8, 0, g);
    stick([0, 0.95, 0], [0, 1.36, 0], 0.025, flat(0x6a4630), g);
    panel([0, 1.35, 0, 0, 1.2, 0, 0.27, 1.275, 0], flat(0xd9523a, { side: THREE.DoubleSide }), g);
    if (T.real) T.cols.push([0, 0, 0.78, 0.9]);
  };

  /* A scarecrow from Hurdlewick: a pole and a crossbar in a patched coat, a head of sacking under a straw hat, and straw for hands. */
  BUILD['nest-scarecrow'] = function (g, gy, T) {
    var wood = flat(0x6a5038), straw = flat(0xe6cf6a), hat = flat(0x8a6a3c);
    box(0.09, 1.7, 0.09, wood, 0, 0.85, 0, g);
    box(1.3, 0.08, 0.08, wood, 0, 1.28, 0, g);
    box(0.5, 0.62, 0.2, flat(0x3f86c8), 0, 1.03, 0, g);                                   // a coat
    box(0.16, 0.16, 0.03, flat(0xe0b04a), 0.1, 0.96, 0.105, g);                           // with two patches on it
    box(0.13, 0.13, 0.03, flat(0xd9523a), -0.12, 1.14, 0.105, g);
    ball(0.19, flat(0xe6d3a0), 0, 1.55, 0, g);                                            // a head of sacking, with two buttons for eyes
    [-0.07, 0.07].forEach(function (x) { ball(0.026, lit(0x2a2028), x, 1.58, 0.172, g); });
    cyl(0.4, 0.42, 0.04, 12, hat, 0, 1.69, 0, g);                                         // and a straw hat
    cone(0.22, 0.26, 10, hat, 0, 1.83, 0, g);
    [-1, 1].forEach(function (sd) { cone(0.09, 0.24, 5, straw, sd * 0.72, 1.28, 0, g).rotation.z = -sd * Math.PI / 2; });      // straw for hands
    cone(0.17, 0.3, 6, straw, 0, 0.6, 0, g).rotation.z = Math.PI;                         // and straw below the coat
    if (T.real) T.cols.push([0, 0, 0.35, 1.9]);
  };

  /* A little cairn from Tallystone: seven flat stones, the biggest at the bottom, and a white pebble on the top. */
  BUILD['nest-cairn'] = function (g, gy, T) {
    var tones = [0xb6b8be, 0x7b7e89, 0xc0c2c7, 0x858893], k, r;      // pale and dark by turns
    for (k = 0; k < 7; k++) { r = 0.42 - k * 0.04; cyl(r, r + 0.03, 0.13, 6, flat(tones[k % 4]), (k % 3 - 1) * 0.015, 0.075 + k * 0.14, 0, g).rotation.y = k * 1.1; }
    ball(0.09, flat(0xf6f4ee), 0, 0.075 + 7 * 0.14 + 0.01, 0, g).scale.set(1, 0.75, 1);
    if (T.real) T.cols.push([0, 0, 0.45, 1.2]);
  };

  /* A bowl of black stone on three feet. Its flame is the colour of the hatchling's own fire. */
  BUILD['nest-bowl'] = function (g, gy, T) {
    var stone = flat(0x3a3440), rim = flat(0x55505c), fl = new THREE.Group(), glow = new THREE.Sprite(fireGlow), i, a;
    for (i = 0; i < 3; i++) { a = i / 3 * H.TAU + 0.4; rock(0.17, rim, Math.cos(a) * 0.27, 0.1, Math.sin(a) * 0.27, g).rotation.y = a; }
    cyl(0.47, 0.3, 0.27, 12, stone, 0, 0.36, 0, g);
    mesh(new THREE.TorusGeometry(0.46, 0.04, 6, 14), rim, 0, 0.495, 0, g).rotation.x = Math.PI / 2;
    cyl(0.41, 0.41, 0.03, 12, coalMat, 0, 0.485, 0, g);
    fl.position.set(0, 0.5, 0); fl.userData.live = true; g.add(fl);
    T.flames = [mesh(new THREE.ConeGeometry(0.19, 0.6, 6), fireOuter, 0, 0.3, 0, fl), mesh(new THREE.ConeGeometry(0.13, 0.42, 6), fireOuter, 0.13, 0.21, 0.06, fl),
      mesh(new THREE.ConeGeometry(0.12, 0.38, 6), fireOuter, -0.12, 0.19, -0.07, fl), mesh(new THREE.ConeGeometry(0.1, 0.36, 6), fireInner, 0, 0.2, 0.02, fl)];
    glow.scale.set(3.4, 3.4, 1); glow.position.set(0, 0.85, 0); g.add(glow);
    if (T.real) { T.cols.push([0, 0, 0.5, 0.9]); T.src = { at: [0, 1.0, 0], color: 0xff9a4a, power: 0.85, reach: 8 }; }
    T.tick = function (dt, t) {
      for (var j = 0; j < T.flames.length; j++) {
        T.flames[j].scale.set(1 + Math.sin(t * 9 + j * 2.3) * 0.12, 1 + Math.sin(t * 13 + j * 1.7) * 0.22, 1 + Math.cos(t * 8 + j) * 0.12);
        T.flames[j].rotation.y = t * (j % 2 ? 1.4 : -1.1);
      }
      glow.scale.setScalar(3.4 + Math.sin(t * 11) * 0.25);
      if (T.real && Math.random() < dt * 4) {
        H.fx.emit(T.x + (Math.random() - 0.5) * 0.3, T.y + 0.8, T.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4, H.dragon.fire.trail, 0.7, -0.15);
      }
    };
  };

  /* A weather vane from Windrose: four arms that stand still, and over them an arrow with a small dragon for its tail.
     Every three seconds it turns an eighth of a turn, so eight turns bring it back to where it began. */
  BUILD['nest-vane'] = function (g, gy, T) {
    var wood = flat(0x6a4630), brass = flat(0xd9a84a), teal = flat(0x2fa07a, { side: THREE.DoubleSide }), stone = flat(0x8d8488), top = new THREE.Group();
    box(0.1, 2.5, 0.1, wood, 0, 1.25, 0, g);
    [[0.18, 0.1], [-0.16, 0.12], [0, -0.2]].forEach(function (p, i) { rock(0.15 + i * 0.02, stone, p[0], 0.06, p[1], g).rotation.y = i * 1.7; });
    box(0.9, 0.035, 0.035, brass, 0, 2.3, 0, g);
    box(0.035, 0.035, 0.9, brass, 0, 2.3, 0, g);
    [[0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].forEach(function (p) { ball(0.05, brass, p[0], 2.3, p[1], g); });
    top.position.set(0, 2.62, 0); top.userData.live = true; g.add(top);
    box(0.035, 0.035, 1.3, brass, 0, 0, 0, top);
    cone(0.075, 0.22, 4, brass, 0, 0, 0.74, top).rotation.x = Math.PI / 2;                    // the arrow's point
    ball(0.06, brass, 0, 0, 0, top);
    panel([0, 0.02, 0.3, 0, 0.13, -0.08, 0, 0.02, -0.36,                                        // the dragon's body, lying along the arrow
      0, 0.03, 0.18, 0, 0.3, 0.4, 0, 0.05, 0.4,                                                 // its neck
      0, 0.3, 0.4, 0, 0.23, 0.62, 0, 0.14, 0.4,                                                 // its head, looking the way the arrow points
      0, 0.07, 0.08, 0, 0.52, -0.3, 0, 0.07, -0.26,                                             // its wing, swept back
      0, 0.03, -0.3, 0, 0.11, -0.6, 0, -0.01, -0.56,                                            // its tail
      0, 0.11, -0.6, 0, 0.2, -0.76, 0, -0.03, -0.72], teal, top);                               // and the spade at the end of it
    H.mergeStatic(top);
    if (T.real) T.cols.push([0, 0, 0.16, 2.5]);
    T.tick = function (dt, t) {
      var n = Math.floor(t / 3), f = Math.min(1, (t / 3 - n) * 4);
      top.rotation.y = -(n + f * f * (3 - 2 * f)) * Math.PI / 4;                                // clockwise, seen from above
    };
  };

  /* A rug that lies on the sand as the sand lies. Its squares are sky and sun, 2 to 3, as in the courts of Saffron Sands. */
  BUILD['nest-rug'] = function (g, gy, T) {
    var R = H.shop.RUG, tile = 0.42, edge = 0.13, xs = [], zs = [], pos = [], col = [], c = new THREE.Color(), i, j, geo;
    xs.push(-R.cols * tile / 2 - edge); for (i = 0; i <= R.cols; i++) xs.push((i - R.cols / 2) * tile); xs.push(R.cols * tile / 2 + edge);
    zs.push(-R.rows * tile / 2 - edge); for (i = 0; i <= R.rows; i++) zs.push((i - R.rows / 2) * tile); zs.push(R.rows * tile / 2 + edge);
    function corner(x, z) { pos.push(x, gy(x, z) + 0.05, z); col.push(c.r, c.g, c.b); }
    for (i = 0; i < xs.length - 1; i++) for (j = 0; j < zs.length - 1; j++) {
      var inner = i > 0 && i <= R.cols && j > 0 && j <= R.rows;
      c.setHex(!inner ? 0xf4ead2 : (H.shop.rugSky(i - 1, j - 1) ? 0x4fb8d6 : 0xf2b233));
      corner(xs[i], zs[j]); corner(xs[i], zs[j + 1]); corner(xs[i + 1], zs[j + 1]);
      corner(xs[i], zs[j]); corner(xs[i + 1], zs[j + 1]); corner(xs[i + 1], zs[j]);
    }
    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  };

  /* Three clay pots, each with a spray of orchids. */
  BUILD['nest-orchids'] = function (g, gy, T) {
    var clay = flat(0xb5653a), soil = flat(0x4a3424), leaf = flat(0x4f9a4a), stem = flat(0x6fa84e), gold = flat(0xffd84d);
    var pots = T.real ? [[-0.55, -1.75, 0xd070c8], [2.45, -1.75, 0xf4f0ff], [1.55, 0.85, 0xa868e8]] : [[-0.5, 0.1, 0xd070c8], [0.5, 0.1, 0xf4f0ff], [0, -0.45, 0xa868e8]];
    pots.forEach(function (p, n) {
      var y = gy(p[0], p[1]), pg = new THREE.Group(), petal = flat(p[2]), lean = n % 2 ? -0.22 : 0.22, k, m;
      pg.position.set(p[0], y, p[1]); pg.rotation.y = n * 2.1; g.add(pg);
      cyl(0.21, 0.14, 0.28, 9, clay, 0, 0.14, 0, pg);
      cyl(0.225, 0.225, 0.045, 9, clay, 0, 0.275, 0, pg);
      cyl(0.18, 0.18, 0.02, 9, soil, 0, 0.292, 0, pg);
      for (k = 0; k < 4; k++) {
        m = ball(1, leaf, Math.cos(k * 1.6) * 0.14, 0.36, Math.sin(k * 1.6) * 0.14, pg);
        m.scale.set(0.07, 0.02, 0.24); m.rotation.set(-0.5, -k * 1.6 + Math.PI / 2, 0, 'YXZ');
      }
      stick([0, 0.3, 0], [lean, 0.98, 0.04], 0.028, stem, pg);
      for (k = 0; k < 4; k++) {
        var f = 0.5 + k * 0.17, bx = lean * f + (k % 2 ? 0.1 : -0.1), by = 0.3 + 0.68 * f, bz = 0.04 * f + 0.05;
        m = ball(0.085, petal, bx, by, bz, pg); m.scale.set(1.15, 1, 0.5);
        ball(0.03, gold, bx, by, bz + 0.045, pg);
      }
      if (T.real) T.cols.push([p[0], p[1], 0.22, 0.9]);
    });
  };

  /* Build one thing: the real one in its place at the nest, or a copy on level ground to show at a stall. */
  function make(id, real) {
    var sp = SPOT[id], ax = real ? N.x + sp[0] : 0, az = real ? N.z + sp[1] : 0, ay = real ? W.groundAt(ax, az) : 0, turn = real ? sp[2] : 0;
    var cs = Math.cos(turn), sn = Math.sin(turn), g = new THREE.Group(), T = { id: id, real: real, group: g, x: ax, y: ay, z: az, cols: [], src: null, on: false };
    function gy(x, z) { return real ? W.groundAt(ax + x * cs + z * sn, az - x * sn + z * cs) - ay : 0; }
    g.position.set(ax, ay, az); g.rotation.y = turn; g.visible = false;
    BUILD[id](g, gy, T);
    H.mergeStatic(g);
    H.scene.add(g);
    /* Its colliders stand only while it is out; so does its light. */
    T.cols = T.cols.map(function (c) {
      var x = ax + c[0] * cs + c[1] * sn, z = az - c[0] * sn + c[1] * cs, top = W.groundAt(x, z) + c[3], col = H.addCollider(x, z, c[2], -999);
      return { col: col, top: top };
    });
    if (T.src) {
      T.power = T.src.power;
      T.src = { x: ax + T.src.at[0] * cs + T.src.at[2] * sn, y: ay + T.src.at[1], z: az - T.src.at[0] * sn + T.src.at[2] * cs, color: T.src.color, power: 0, reach: T.src.reach };
      H.glowSources.push(T.src);
    }
    return T;
  }

  /* How big a copy is, and where its middle is, so that it can be set down beside the child at a size that fits. */
  function measure(T) {
    var boxAll = new THREE.Box3(), one = new THREE.Box3();
    T.group.updateMatrixWorld(true);
    T.group.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      boxAll.union(one.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    T.span = Math.max(boxAll.max.x - boxAll.min.x, boxAll.max.y - boxAll.min.y, boxAll.max.z - boxAll.min.z);
    T.mid = { x: (boxAll.max.x + boxAll.min.x) / 2, z: (boxAll.max.z + boxAll.min.z) / 2 };
  }

  /* ---------- the name on the banner ---------- */
  function drawName(name) {
    var ctx = nameCv.getContext('2d'), size = 60;
    function spark(x, y, r) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.7, y); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#2f5fa8'; ctx.fillRect(0, 0, 256, 108);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 240, 92);
    ctx.fillStyle = '#ffd24a'; spark(28, 54, 11); spark(228, 54, 11);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    do { ctx.font = '700 ' + size + 'px "Baloo 2", "Trebuchet MS", Verdana, sans-serif'; size -= 3; } while (ctx.measureText(name).width > 168 && size > 16);
    ctx.lineWidth = 7; ctx.strokeStyle = '#1b2f5e'; ctx.strokeText(name, 128, 58);
    ctx.fillStyle = '#fff3d6'; ctx.fillText(name, 128, 58);
    nameTex.needsUpdate = true;
    drawn = name;
  }

  /* ---------- showing what the saved game says ---------- */
  function each(fn) { var id; for (id in things) fn(things[id]); for (id in samples) fn(samples[id]); }
  /* A short string that changes whenever something the nest shows has changed: the name, the fire, a scale, an Elder. */
  function signature() {
    var st = H.state;
    return st.name + '|' + H.dragon.fire.halo + '|' + H.shop.shelf(st).map(function (r) { return r.medals.map(function (m) { return m ? m[0] : '-'; }).join('') + (r.awake ? '!' : ''); }).join('/');
  }
  function paint() {
    var f = H.dragon.fire, bowl = things['nest-bowl'];
    fireOuter.color.setHex(f.halo); fireInner.color.setHex(f.light); coalMat.color.setHex(f.trail); fireGlow.color.setHex(f.halo);
    if (bowl && bowl.src) bowl.src.color = f.light;
    if (H.state.name !== drawn) drawName(H.state.name);
    each(function (T) { if (T.paint) T.paint(); });
    sig = signature();
  }
  /* Called whenever what is worn changes (a game loaded, something bought, put out or packed away, or looked at). */
  nest.apply = function () {
    var worn = H.state.shop.worn, look = H.shop.looking();
    if (!N) return;
    each(function (T) {
      if (!T.real) return;
      T.on = worn[H.shop.byId[T.id].slot] === T.id;
      T.cols.forEach(function (c) { c.col.top = T.on ? c.top : -999; });
      if (T.src) T.src.power = T.on ? T.power : 0;
    });
    if (look && !samples[look]) { samples[look] = make(look, false); measure(samples[look]); }
    if (sample && sample.id !== look) sample.group.visible = false;
    if (look && (!sample || sample.id !== look)) samples[look].group.rotation.y = Math.atan2(H.shop.fx, H.shop.fz) - 0.6;      // it begins with its face to the camera
    sample = look ? samples[look] : null;
    paint();
    placeSample(0);
  };

  /* The copy being looked at stands beside the child at the stall, small enough to take in, and turns slowly. */
  function placeSample(dt) {
    if (!sample) return;
    var p = H.player, S = H.shop, wide = S.wide, k = Math.min(1, (wide ? 1.7 : 1.1) / sample.span), g = sample.group;
    var out = wide ? 1.9 : 0.95, fore = wide ? 0.2 : 0, cx = p.x + S.fz * out + S.fx * fore, cz = p.z - S.fx * out + S.fz * fore;
    var cs, sn;
    g.rotation.y += dt * 0.55;
    cs = Math.cos(g.rotation.y); sn = Math.sin(g.rotation.y);
    g.scale.setScalar(k);
    g.position.set(cx - (sample.mid.x * cs + sample.mid.z * sn) * k, H.groundY(cx, cz, p.y + 1.5) + 0.02, cz - (-sample.mid.x * sn + sample.mid.z * cs) * k);
    g.visible = S.open;
  }

  /* ---------- flying home, and back again ---------- */
  function atHome() { var p = H.player; return W.isleOf(p.x) === 0 && Math.hypot(p.x - N.x, p.z - N.z) < 30; }
  /* What the button says: a way home when the child is away, a way back when the child flew home, nothing otherwise. */
  nest.flyLabel = function () {
    var st = H.state;
    if (H.mode !== 'play' && H.mode !== 'shop' || !st.started) return '';
    if (!atHome()) return 'Fly to the nest';
    return st.away ? 'Fly back to ' + W.ISLES[W.isleOf(st.away.x)].name : '';
  };
  function travel(x, z, facing, words) {
    var p = H.player, st = H.state;
    p.frozen = true;
    H.ui.fade(true);
    H.sfx.play('whoosh');
    H.wait(0.4, function () {
      H.placePlayer(x, z, facing);
      H.dragon.pos.set(x + 0.8, p.y + 1.6, z);
      H.cam.yaw = facing + Math.PI; H.cam.pitch = 0.3;
      H.ui.fade(false);
      if (H.mode === 'play') p.frozen = false;
      H.ui.say(st.name, words, 7);
      H.save();
    });
  }
  nest.travel = travel;                          // the rides after the ending go the same way
  /* Fly home to the nest, remembering the spot left behind; or, at home, fly back to that spot. */
  nest.fly = function () {
    var st = H.state, p = H.player, a = st.away, name = st.name;
    if (H.mode !== 'play' || !st.started || p.frozen) return false;
    if (!atHome()) {
      st.away = { x: Math.round(p.safe.x * 10) / 10, z: Math.round(p.safe.z * 10) / 10, f: Math.round(p.facing * 100) / 100 };
      travel(nest.HOME.x, nest.HOME.z, Math.PI, name + ' knew the way home. Your journal has the way back to ' + W.ISLES[W.isleOf(st.away.x)].name + '.');
      return true;
    }
    if (!a) return false;
    st.away = null;
    travel(a.x, a.z, a.f, 'Back ' + H.shop.where(W.isleOf(a.x)) + ', right where you left off.');
    return true;
  };
  /* ---------- at the nest ---------- */
  /* Use sets things out or packs them away, once there is something to set out. */
  nest.canArrange = function () {
    var p = H.player;
    return H.shop.nestOwned(H.state.shop) > 0 && Math.hypot(p.x - N.x, p.z - N.z) < 3.1 && Math.abs(p.y - N.y) < 2.5;
  };
  /* Stand the camera on the seaward side, far enough back to take in the whole nest, looking straight at the middle of
     it. The picture is then slid across the screen (or up it, on a narrow screen) so that the nest sits in the part
     the panel leaves free. Sliding the picture, not turning the camera, keeps the far ends of the nest from stretching. */
  var slide = { x: 0, y: 0, wantX: 0, wantY: 0 };
  nest.aim = function () {
    var panel = document.getElementById('shop').getBoundingClientRect(), vw = root.innerWidth || 1, vh = root.innerHeight || 1;
    var beside = panel.width < vw * 0.8, freeW = beside ? Math.max(0.3, panel.left / vw) : 1, freeH = beside ? 1 : Math.max(0.25, panel.top / vh);
    var hh = Math.tan(H.camera.fov * Math.PI / 360), hw = hh * H.camera.aspect;        // half the view's height and width, one metre away
    var top = beside ? 0 : 0.12;                                                       // the name and the sparks lie along the top of a narrow screen
    /* The nest is about 10 m across, from its weather vane to its last lantern, and, seen from this low, nearly 7 m
       from its nearest rug to the top of its banner. */
    var cx = N.x + 1.0, cy = N.y + 0.5, cz = N.z - 0.4, tilt = beside ? 0.4 : 0.33;
    var D = H.clamp(Math.max(11.2 / (2 * hw * freeW), 7 / (2 * hh * (freeH - top))), 11, 28);
    slide.wantX = (1 - freeW) / 2; slide.wantY = (1 - freeH - top) / 2;
    H.cam.setOverride(new THREE.Vector3(cx, cy + Math.sin(tilt) * D, cz + Math.cos(tilt) * D), new THREE.Vector3(cx, cy, cz), 0.7);
  };

  nest.init = function () {
    var id;
    W = H.W; N = H.egg; flat = H.flatMat;
    nest.HOME = { x: N.x - 0.6, z: N.z + 3.7 };
    nameCv = document.createElement('canvas'); nameCv.width = 256; nameCv.height = 108;
    nameTex = new THREE.CanvasTexture(nameCv);
    fireOuter = lit(0xff8a3d); fireInner = lit(0xffe0a0); coalMat = lit(0xff9a4a);
    fireGlow = new THREE.SpriteMaterial({ map: H.glowTex, color: 0xff8a3d, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    drawName('Ember');
    for (id in BUILD) things[id] = make(id, true);
    nest.things = things;
    /* The name is painted again once the page's own lettering has arrived. */
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(function () { drawn = null; if (H.state) paint(); });
  };

  nest.update = function (dt, t) {
    var st = H.state, p = H.player, d = H.dragon, cam = H.camera.position, play = H.mode === 'play', id, T, want = false, sy, dd;
    var near = H.mode !== 'title' && Math.hypot(cam.x - N.x, cam.z - N.z) < 170;
    /* While a copy is being looked at, what stands at the nest steps aside: Meadow Isle's stall is so near the nest
       that the lanterns and the shelf would stand in the way of the copy. */
    for (id in things) {
      T = things[id];
      T.group.visible = T.on && near && !sample;
      if (T.group.visible && T.tick) T.tick(dt, t);
    }
    if (sample) { placeSample(dt); if (sample.tick) sample.tick(dt, t); }
    /* While the nest is being arranged, the picture is slid clear of the panel; afterwards it slides back. */
    var wantX = H.shop.open && H.shop.atNest ? slide.wantX : 0, wantY = H.shop.open && H.shop.atNest ? slide.wantY : 0;
    if (slide.x || slide.y || wantX || wantY) {
      slide.x += (wantX - slide.x) * Math.min(1, dt * 7); slide.y += (wantY - slide.y) * Math.min(1, dt * 7);
      if (!wantX && !wantY && Math.abs(slide.x) < 0.002 && Math.abs(slide.y) < 0.002) { slide.x = slide.y = 0; H.camera.clearViewOffset(); }
      else H.camera.setViewOffset(1000 * H.aspect, 1000, slide.x * 1000 * H.aspect, slide.y * 1000, 1000 * H.aspect, 1000);      // the first two numbers also set the camera's shape, so they must be the screen's own
    }
    /* Twice a second: has anything the nest shows changed? */
    sigT -= dt;
    if (sigT <= 0) { sigT = 0.5; if (near && signature() !== sig) paint(); }

    /* With a perch out, the dragon flies to it when the child comes home, and leaves it when the child walks away. */
    T = things['nest-perch'];
    if (T.on && play && d.group.visible) {
      dd = Math.hypot(p.x - T.x, p.z - T.z);
      want = dd < (holding ? 10 : 8.5);
    }
    if (want) {
      sy = T.y + SEAT + 0.3 * d.size;
      if (!d.look) d.look = new THREE.Vector3();
      d.mode = 'script'; d.target.set(T.x, sy, T.z); d.look.set(p.x, p.y, p.z);
      d.resting = Math.hypot(d.pos.x - T.x, d.pos.z - T.z) < 0.35 && Math.abs(d.pos.y - sy) < 0.35;
      holding = true;
    } else if (holding) {
      holding = false; d.resting = false;
      if (play) d.follow();
    }

    /* Close to the shelf, it is read out once, like a sign. */
    T = things['nest-shelf'];
    dd = Math.hypot(p.x - T.x, p.z - T.z);
    if (T.on && play && !p.frozen && dd < 2.2 && !shelfSaid && H.ui.quiet()) {
      shelfSaid = true;
      var rows = H.shop.shelf(st), n = 0, gold = 0;
      rows.forEach(function (r) { r.medals.forEach(function (m) { if (m) n++; if (m === 'gold') gold++; }); });
      H.ui.say('Scale shelf', n + ' of ' + rows.length * 5 + ' scales' + (!gold ? '' : (gold < n ? ', ' + gold + ' of them gold' : (n === 1 ? ', and it is gold' : ', all of them gold'))) +
        '. The rows run from ' + rows[0].name + ' at the top down to ' + rows[rows.length - 1].name + ', and a crystal lights at the end of a row when its Elder wakes.', 10);
    } else if (dd > 6) shelfSaid = false;
  };
})(typeof window !== 'undefined' ? window : globalThis);
