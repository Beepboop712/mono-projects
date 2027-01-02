/* The ground of the isles.
   Meadow Isle and Cinder Isle are each a ring of land around a lagoon, cut into five sectors by channels,
   with an Elder's spire standing in the middle. Meadow Isle's channels are sea water;
   Cinder Isle's are dammed at the shore and hold lava.
   Lantern Wood is whole: a rolling forest floor with a hill at its heart, where its Elder sleeps.
   Saffron Sands is whole as well: dunes round a stepped table of rock. So is Jade Jungle: rough green ground under tall trees.
   All five are laid out alike in their own frame, with five places for dens on a ring path and a spur
   from the beach to the middle. Every isle but Meadow Isle is turned a quarter turn,
   so that the black road arrives where its own path begins. The isles stand in a row from west to east:
   Cairn Moor, Patchwork Downs, Longstrand, Jade Jungle, Saffron Sands, Lantern Wood, Meadow Isle, Cinder Isle, Frostfell.
   Frostfell is a ring of land round a lagoon, like Meadow Isle and Cinder Isle, under snow. A ring isle has a channel
   on its far side, so nothing can lie beyond it: isles that come later are whole isles, added at the west end of the row.
   Longstrand is the first of those: a low isle of sand and dune grass, with a pool at each place where a den would be.
   Patchwork Downs is the second: rolling chalk hills laid out in fields of different crops, like a quilt, with a walled
   field at each place where a den would be.
   Cairn Moor is the third: a high moor of heather, bracken and peat under grey stone, with a row of cairns on a floor
   of flagstones at each place where a den would be.
   The ground is one height function sampled on a grid, so collision is a lookup.
   Nothing here needs a browser until buildMeshes is called. */
(function (root) {
  'use strict';
  var H = root.H, clamp = H.clamp, lerp = H.lerp, smooth = H.smooth;
  var DEG = Math.PI / 180;

  var W = H.W = {
    CELL: 1.5, X0: -1965, Z0: -165, NX: 1820, NZ: 220,  // the sampled grid: 2730 m by 330 m
    NX0: 1020,                               // how far east the grid reached when there were five isles (what was drawn then is drawn the same now)
    NXW: 600,                                // how many columns have been added at its west end since then: 200 for each isle there (300 m)
    WEST: [9, 10, 11],                       // for each of those isles, nearest first, the seed of the run of numbers that nudges the colours of its ground
    RIM_H: 14,                               // height of the lagoon rim and of the spire
    DECK_H: 8.6,                             // height of the five den bridges
    DECK_R: 70,                              // their distance from the isle's centre
    BRIDGE_L: 18.2,                          // long enough to rest on level ground at both ends
    CHANNEL_DEG: [126, 198, 270, 342, 54],   // in the isle's own frame: channel i is crossed by den i + 1
    START: { x: 0, z: 99 },                  // in the isle's own frame: where its path meets the beach
    SPLIT_X: 150,                            // west of this line is Meadow Isle, east of it Cinder Isle
    SPLIT_W: -150,                           // and west of this one is Lantern Wood
    SPLIT_S: -450,                           // and west of this one, Saffron Sands
    SPLIT_J: -750,                           // and west of this one, Jade Jungle
    SPLIT_F: 450,                            // east of this line is Frostfell
    LAVA_Y: 0.3, LAVA_R: 100.5,              // the lava lake of Cinder Isle
    /* The black roads. isle: where a road leads. from: the isle it sets out from. */
    ROAD: { ax: 100.5, az: 0, bx: 199.5, bz: 0, y: 1.5, halfW: 2.4, isle: 1, from: 0 },      // east, to Cinder Isle
    ROAD2: { ax: -199.5, az: 0, bx: -100.5, bz: 0, y: 1.5, halfW: 2.4, isle: 2, from: 0 },   // west, to Lantern Wood
    ROAD3: { ax: -499.5, az: 0, bx: -400.5, bz: 0, y: 1.5, halfW: 2.4, isle: 3, from: 2 },   // and on from Lantern Wood's far shore to Saffron Sands
    ROAD4: { ax: -799.5, az: 0, bx: -700.5, bz: 0, y: 1.5, halfW: 2.4, isle: 4, from: 3 },   // and on again from the far shore of Saffron Sands to Jade Jungle
    ROAD5: { ax: 400.5, az: 0, bx: 499.5, bz: 0, y: 1.5, halfW: 2.4, isle: 5, from: 1 },     // east again, from the dam on Cinder Isle's far shore to Frostfell
    ROAD6: { ax: -1099.5, az: 0, bx: -1000.5, bz: 0, y: 1.5, halfW: 2.4, isle: 6, from: 4 }, // and west once more, from the far shore of Jade Jungle to Longstrand
    ROAD7: { ax: -1399.5, az: 0, bx: -1300.5, bz: 0, y: 1.5, halfW: 2.4, isle: 7, from: 6 }, // and again, from the far shore of Longstrand to Patchwork Downs
    ROAD8: { ax: -1699.5, az: 0, bx: -1600.5, bz: 0, y: 1.5, halfW: 2.4, isle: 8, from: 7 }, // and on, from the far shore of Patchwork Downs to Cairn Moor
    GREAT: { x: 0, z: 27 },                  // in a whole isle's own frame: the terrace of its Great Ring, Great Court or Great Balance, below the hilltop
    GREEN: { x: -24, z: 82, r0: 9, r1: 19, rise: [1.5, 2, 0, -1.2, -1.5, 1.2, -0.8, 0.4, -0.4] },   // in every isle's own frame: its village green, level out to r0 and eased into the land by r1
    DAM_X: 24                                // in Cinder Isle's own frame: how far to one side of the lava channel its far spur comes down
  };
  W.ROADS = [W.ROAD, W.ROAD2, W.ROAD3, W.ROAD4, W.ROAD5, W.ROAD6, W.ROAD7, W.ROAD8];        // the road to isle k is ROADS[k - 1]
  W.polar = function (deg, r) { return { x: Math.cos(deg * DEG) * r, z: Math.sin(deg * DEG) * r }; };

  var CH = W.CH = W.CHANNEL_DEG.map(function (d) { return { deg: d, cx: Math.cos(d * DEG), cz: Math.sin(d * DEG) }; });

  /* c and s are the cosine and sine of the isle's turn. */
  var ISLES = W.ISLES = [
    { id: 0, name: 'Meadow Isle', cx: 0, cz: 0, c: 1, s: 0, lava: false },
    { id: 1, name: 'Cinder Isle', cx: 300, cz: 0, c: 0, s: 1, lava: true },
    { id: 2, name: 'Lantern Wood', cx: -300, cz: 0, c: 0, s: -1, lava: false, wood: true, whole: true },
    { id: 3, name: 'Saffron Sands', cx: -600, cz: 0, c: 0, s: -1, lava: false, sand: true, whole: true },
    { id: 4, name: 'Jade Jungle', cx: -900, cz: 0, c: 0, s: -1, lava: false, jungle: true, whole: true },
    { id: 5, name: 'Frostfell', cx: 600, cz: 0, c: 0, s: 1, lava: false, frost: true },
    { id: 6, name: 'Longstrand', cx: -1200, cz: 0, c: 0, s: -1, lava: false, strand: true, whole: true },
    { id: 7, name: 'Patchwork Downs', cx: -1500, cz: 0, c: 0, s: -1, lava: false, downs: true, whole: true },
    { id: 8, name: 'Cairn Moor', cx: -1800, cz: 0, c: 0, s: -1, lava: false, moor: true, whole: true }
  ];
  /* A whole isle that a road leaves from, for an isle further on, has a far spur down to the beach where that road begins. */
  W.ROADS.forEach(function (R) { if (ISLES[R.from].whole) ISLES[R.from].onward = true; });
  /* The isles from west to east, and the lines half way between neighbours. A new isle needs no line of its own here. */
  var ROW = W.ROW = ISLES.slice().sort(function (a, b) { return a.cx - b.cx; });
  var SPLITS = W.SPLITS = ROW.slice(1).map(function (I, k) { return (ROW[k].cx + I.cx) / 2; });
  W.isleOf = function (x) {
    for (var k = 0; k < SPLITS.length; k++) if (x < SPLITS[k]) return ROW[k].id;
    return ROW[ROW.length - 1].id;
  };
  /* The line between two isles that is nearest to x. */
  W.splitNear = function (x) {
    return SPLITS.reduce(function (best, s) { return Math.abs(x - s) < Math.abs(x - best) ? s : best; });
  };
  /* World coordinates to an isle's own frame, and back. */
  W.toLocal = function (i, x, z, out) {
    var I = ISLES[i], dx = x - I.cx, dz = z - I.cz;
    out = out || {};
    out.x = I.c * dx + I.s * dz; out.z = -I.s * dx + I.c * dz;
    return out;
  };
  W.toWorld = function (i, lx, lz, out) {
    var I = ISLES[i];
    out = out || {};
    out.x = I.cx + I.c * lx - I.s * lz; out.z = I.cz + I.s * lx + I.c * lz;
    return out;
  };
  W.polarOn = function (i, deg, r) { return W.toWorld(i, Math.cos(deg * DEG) * r, Math.sin(deg * DEG) * r); };
  /* The fifth road does not start where Cinder Isle's middle points: the way to it goes down a spur and along the beach. */
  W.ROAD5.via = [W.toWorld(1, W.DAM_X, -67), W.toWorld(1, W.DAM_X, -96)];
  /* Distance to the nearer isle's centre. */
  W.isleDist = function (x, z) { var I = ISLES[W.isleOf(x)]; return Math.hypot(x - I.cx, z - I.cz); };
  W.lavaAt = function (x, z) { var I = ISLES[W.isleOf(x)]; return I.lava && Math.hypot(x - I.cx, z - I.cz) < W.LAVA_R; };

  /* Landmarks of Meadow Isle. Lookout Rock has an exactly flat top so the glide sign beside it tells the truth. */
  var LOOKOUT = W.LOOKOUT = Object.assign(W.polar(234, 84), { r: 12, h: 14, flat: 0.3, top: 19.6 });
  var CRAG = W.CRAG = Object.assign(W.polar(18, 57), { r: 9, h: 26, flat: 0.2 });
  var STACK = W.STACK = Object.assign(W.polar(234, 146), { r: 7.5, top: 3.6 });
  /* Landmark of Cinder Isle: a tall smoking cone. Kept twice: in the isle's frame, and in the world. */
  var CHIMNEY_L = Object.assign(W.polar(162, 58), { r: 10, h: 24, flat: 0.16 });
  W.CHIMNEY = Object.assign(W.polarOn(1, 162, 58), { r: 10, h: 24 });

  function bridgePads() { return CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 15, r1: 21, h: W.DECK_H }; }); }

  ISLES[0].hills = [
    LOOKOUT, CRAG,
    Object.assign(W.polar(152, 86), { r: 14, h: 3.4, flat: 0.3 }),
    Object.assign(W.polar(304, 86), { r: 13, h: 3.0, flat: 0.3 }),
    Object.assign(W.polar(97, 60), { r: 12, h: 2.2, flat: 0.4 })
  ];
  /* Flat pads: the approach to each den bridge, and the top of Lookout Rock. */
  ISLES[0].pads = bridgePads().concat([{ x: LOOKOUT.x, z: LOOKOUT.z, r0: 2.6, r1: 4.4, h: LOOKOUT.top }]);
  ISLES[0].stack = STACK;
  ISLES[0].clear = [LOOKOUT, CRAG];
  ISLES[0].noise = function (x, z) {
    return Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13 - 0.7) * 1.1 +
           Math.sin((x + z) * 0.071 + 0.4) * 0.8 +
           Math.sin(x * 0.23 - 2.0) * Math.sin(z * 0.19 + 2.0) * 0.45;
  };

  ISLES[1].hills = [
    CHIMNEY_L,
    Object.assign(W.polar(22, 86), { r: 13, h: 4.2, flat: 0.25 }),
    Object.assign(W.polar(300, 85), { r: 12, h: 3.6, flat: 0.3 }),
    Object.assign(W.polar(236, 86), { r: 14, h: 5.0, flat: 0.25 }),
    Object.assign(W.polar(80, 62), { r: 11, h: 2.0, flat: 0.4 })
  ];
  ISLES[1].pads = bridgePads();
  ISLES[1].stack = null;
  ISLES[1].clear = [CHIMNEY_L];
  ISLES[1].noise = function (x, z) {          // rougher, broken ground
    return Math.sin(x * 0.15 + 0.6) * Math.cos(z * 0.14 + 1.9) * 1.2 +
           Math.sin((x - z) * 0.08 + 2.2) * 0.85 +
           Math.sin(x * 0.27 + 1.0) * Math.sin(z * 0.25 - 0.4) * 0.5;
  };

  /* Lantern Wood: knolls among the trees, a level glade for each lantern ring, and a terrace for the Great Ring. */
  ISLES[2].hills = [
    Object.assign(W.polar(150, 88), { r: 15, h: 5.0, flat: 0.25 }),
    Object.assign(W.polar(232, 46), { r: 12, h: 3.6, flat: 0.3 }),
    Object.assign(W.polar(304, 88), { r: 14, h: 6.0, flat: 0.2 }),
    Object.assign(W.polar(22, 90), { r: 13, h: 4.2, flat: 0.3 })
  ];
  ISLES[2].pads = CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 10.5, r1: 17, h: 6.4 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z, r0: 9.5, r1: 19.5, h: 10 }]);
  ISLES[2].stack = null;
  ISLES[2].clear = [];
  ISLES[2].noise = function (x, z) {          // long, soft swells
    return Math.sin(x * 0.09 + 0.8) * Math.cos(z * 0.1 - 1.1) * 1.1 +
           Math.sin((x - z) * 0.06 + 1.7) * 0.8 +
           Math.sin(x * 0.21 + 0.3) * Math.sin(z * 0.17 - 1.2) * 0.4;
  };

  ISLES[2].shape = { shelf: 6.2, shelfR: 78, heart: 42, steps: 0, land: [104, 88] };

  /* Saffron Sands: dunes, a few buttes of red rock, a level court for each den, and a terrace for the Great Court. */
  var NEEDLE_L = Object.assign(W.polar(306, 84), { r: 10, h: 13, flat: 0.55 });
  W.NEEDLE = Object.assign(W.polarOn(3, 306, 84), { r: 10, h: 13 });
  ISLES[3].hills = [
    NEEDLE_L,
    Object.assign(W.polar(160, 86), { r: 12, h: 5.5, flat: 0.5 }),
    Object.assign(W.polar(232, 47), { r: 9, h: 4.0, flat: 0.5 }),
    Object.assign(W.polar(22, 88), { r: 11, h: 4.5, flat: 0.45 })
  ];
  ISLES[3].pads = CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 10.5, r1: 17, h: 6.4 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z, r0: 9.5, r1: 19.5, h: 10 }]);
  ISLES[3].stack = null;
  ISLES[3].clear = [];
  ISLES[3].noise = function (x, z) {          // dunes: long ridges that lean, gentle on one side and steeper on the other
    var a = x * 0.13 + Math.sin(z * 0.045 + 0.6) * 1.3 + 0.4;
    return Math.sin(a + 0.45 * Math.sin(a)) * 1.9 +
           Math.sin(z * 0.13 + x * 0.04 - 1.0) * 0.55 +
           Math.sin(x * 0.31 + 1.2) * Math.sin(z * 0.27 - 0.5) * 0.22;
  };
  ISLES[3].shape = { shelf: 5.6, shelfR: 80, heart: 40, steps: 3, land: [100, 80] };      // land: where the dunes die away towards the beach

  /* Jade Jungle: rough ground under the trees, one tall rock the parrots keep, a level floor for each balance,
     and a terrace for the Great Balance. */
  var PARROT_L = Object.assign(W.polar(234, 85), { r: 11, h: 15, flat: 0.5 });
  W.PARROT = Object.assign(W.polarOn(4, 234, 85), { r: 11, h: 15 });
  ISLES[4].hills = [
    PARROT_L,
    Object.assign(W.polar(158, 88), { r: 13, h: 5.0, flat: 0.35 }),
    Object.assign(W.polar(306, 87), { r: 13, h: 6.0, flat: 0.3 }),
    Object.assign(W.polar(20, 89), { r: 12, h: 4.5, flat: 0.35 }),
    Object.assign(W.polar(128, 44), { r: 10, h: 3.4, flat: 0.4 })
  ];
  ISLES[4].pads = CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 10.5, r1: 17, h: 6.4 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z, r0: 9.5, r1: 19.5, h: 10 }]);
  ISLES[4].stack = null;
  ISLES[4].clear = [];
  ISLES[4].noise = function (x, z) {          // lumpy ground: roots, hollows and old river banks
    return Math.sin(x * 0.12 + 2.1) * Math.cos(z * 0.11 + 0.4) * 1.2 +
           Math.sin((x + z) * 0.07 - 0.9) * 0.8 +
           Math.sin(x * 0.26 - 0.7) * Math.sin(z * 0.23 + 1.6) * 0.45;
  };
  ISLES[4].shape = { shelf: 6.0, shelfR: 78, heart: 44, steps: 0, land: [100, 84] };

  /* Frostfell: snowfields round a frozen lagoon, with one tall horn of ice. Its bridges cross the channels as Meadow Isle's do. */
  var ICEHORN_L = Object.assign(W.polar(18, 58), { r: 9.5, h: 25, flat: 0.2 });
  W.ICEHORN = Object.assign(W.polarOn(5, 18, 58), { r: 9.5, h: 25 });
  ISLES[5].hills = [
    ICEHORN_L,
    Object.assign(W.polar(236, 86), { r: 13, h: 4.6, flat: 0.3 }),
    Object.assign(W.polar(150, 87), { r: 14, h: 3.8, flat: 0.3 }),
    Object.assign(W.polar(304, 85), { r: 12, h: 3.2, flat: 0.35 }),
    Object.assign(W.polar(96, 61), { r: 11, h: 2.0, flat: 0.4 })
  ];
  ISLES[5].pads = bridgePads();
  ISLES[5].stack = null;
  ISLES[5].clear = [ICEHORN_L];
  ISLES[5].noise = function (x, z) {          // drifts: broad and smooth, with a fine ripple the wind has left
    return Math.sin(x * 0.085 + 2.4) * Math.cos(z * 0.095 + 0.3) * 1.0 +
           Math.sin((x + z) * 0.055 - 1.3) * 0.75 +
           Math.sin(x * 0.33 + 0.5) * Math.sin(z * 0.29 - 1.4) * 0.18;
  };

  /* Longstrand: low dunes combed into long lines by the wind, a wide strand of sand all round, one tall rock the gulls
     keep, a level place for each pier and the pool it crosses, and a terrace for the Great Pier. */
  var GULL_L = Object.assign(W.polar(162, 85), { r: 10, h: 14, flat: 0.5 });
  W.GULL = Object.assign(W.polarOn(6, 162, 85), { r: 10, h: 14 });
  ISLES[6].hills = [
    GULL_L,
    Object.assign(W.polar(234, 88), { r: 15, h: 3.8, flat: 0.2 }),
    Object.assign(W.polar(306, 87), { r: 14, h: 4.4, flat: 0.25 }),
    Object.assign(W.polar(20, 89), { r: 13, h: 3.4, flat: 0.3 }),
    Object.assign(W.polar(232, 46), { r: 11, h: 2.4, flat: 0.35 })
  ];
  ISLES[6].pads = CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 10.5, r1: 18, h: 5.0 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z, r0: 10.5, r1: 21, h: 10 }]);      // wider than the other isles' terraces: the Great Pier's pool is long, and the way up the dune goes round its end
  ISLES[6].stack = null;
  ISLES[6].clear = [];
  ISLES[6].noise = function (x, z) {          // long low dunes, with a fine ripple across them
    return Math.sin(x * 0.07 + z * 0.045 + 1.1) * 0.9 +
           Math.sin(z * 0.16 - x * 0.03 + 0.5) * 0.45 +
           Math.sin(x * 0.29 + 2.0) * Math.sin(z * 0.31 + 0.7) * 0.16;
  };
  ISLES[6].shape = { shelf: 4.6, shelfR: 72, heart: 54, steps: 0, land: [98, 80] };      // the land climbs slowly from the beach, a wide strand, and the dune at its heart is broad

  /* The piers of Longstrand, one at each place where a den is built and the Great Pier on the terrace.
     HALF: half the length of a pier. MID: how far towards the middle of the isle it lies from the middle of its place.
     DECK: how high its planks are. WIDE: how long they are, across the pier. POOL, BANK: half the length and half the
     width of the pool it crosses. */
  W.PIER = { HALF: 8.2, MID: 3.4, DECK: 0.55, WIDE: 1.5, POOL: 9.55, BANK: 1.55 };
  /* The Great Pier's pool lies right across the way up the dune, so the path parts and goes round it. In the isle's own
     frame: how far a spot is from the edge of that pool, whether it is on the walk round it, and the walk itself as a
     row of points half a pace apart, each with the way that points straight out from the pool. */
  function poolGap(lx, lz) {
    return Math.hypot(Math.max(Math.abs(lx - W.GREAT.x) - W.PIER.POOL, 0), Math.max(Math.abs(W.GREAT.z - lz - W.PIER.MID) - W.PIER.BANK, 0));
  }
  W.onPoolWalk = function (lx, lz) { var d = poolGap(lx, lz); return d > 0.5 && d < 2.3; };
  W.poolWalk = (function () {
    var P = W.PIER, out = [], off = 1.4, cx = W.GREAT.x, cz = W.GREAT.z - P.MID, s, a, n;
    for (s = -P.POOL; s <= P.POOL; s += 0.56) { out.push([cx + s, cz + P.BANK + off, 0, 1]); out.push([cx + s, cz - P.BANK - off, 0, -1]); }
    for (s = -P.BANK; s <= P.BANK; s += 0.56) { out.push([cx + P.POOL + off, cz + s, 1, 0]); out.push([cx - P.POOL - off, cz + s, -1, 0]); }
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
      for (n = 1; n < 4; n++) { a = n / 4 * Math.PI / 2; out.push([cx + c[0] * (P.POOL + Math.cos(a) * off), cz + c[1] * (P.BANK + Math.sin(a) * off), c[0] * Math.cos(a), c[1] * Math.sin(a)]); }
    });
    return out;
  })();

  /* Patchwork Downs: broad, smooth chalk hills under a quilt of small fields, one tall white tor, a level place for
     each walled field, and a terrace for the Great Field.
     The fields where the dens are. SIDE: how long each wall is. NEAR: how far towards the middle of the isle the near wall
     lies from the middle of its place, so that the ring path passes in front of it. WALL: how thick the wall is.
     PAD: how far towards the middle of the isle the level ground is centred, so that it lies under the whole field. */
  W.FIELD = { SIDE: 9.6, NEAR: 2, WALL: 0.4, PAD: 4 };
  var TOR_L = Object.assign(W.polar(18, 86), { r: 10.5, h: 14, flat: 0.5 });
  W.TOR = Object.assign(W.polarOn(7, 18, 86), { r: 10.5, h: 14 });
  ISLES[7].hills = [
    TOR_L,
    Object.assign(W.polar(162, 88), { r: 16, h: 4.6, flat: 0.15 }),
    Object.assign(W.polar(234, 87), { r: 15, h: 3.8, flat: 0.2 }),
    Object.assign(W.polar(306, 88), { r: 15, h: 4.2, flat: 0.15 }),
    Object.assign(W.polar(232, 45), { r: 11, h: 2.2, flat: 0.3 })
  ];
  ISLES[7].pads = CH.map(function (c) { return { x: c.cx * (W.DECK_R - W.FIELD.PAD), z: c.cz * (W.DECK_R - W.FIELD.PAD), r0: 14, r1: 21.5, h: 6.4 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z - 2, r0: 11, r1: 19.5, h: 10 }]);      // the terrace is level as far up the hill as the Great Field's far wall, and no further: the hilltop above it is the Elder's
  ISLES[7].stack = null;
  ISLES[7].clear = [];
  ISLES[7].noise = function (x, z) {          // broad, smooth swells, like a quilt thrown over pillows
    return Math.sin(x * 0.06 + 0.9) * Math.cos(z * 0.07 - 0.4) * 1.3 +
           Math.sin((x + z) * 0.045 + 2.0) * 0.7 +
           Math.sin(x * 0.19 - 1.1) * Math.sin(z * 0.17 + 0.8) * 0.22;
  };
  ISLES[7].shape = { shelf: 6.2, shelfR: 76, heart: 54, steps: 0, land: [101, 84] };      // a broad hill, so that the way up to the terrace is a walk and not a climb
  /* The quilt. The land is laid out in fields, 27 paces by 21, in rows like bricks in a wall and turned a little from
     the compass. Which field a spot lies in, as a number from 0 to 6 (no two neighbours have the same), or -1 where it
     lies on the margin between two. In the isle's own frame. */
  W.QUILT = { ACROSS: 27, UP: 21, TURN: 0.42, MARGIN: 0.85, CROPS: 7 };
  W.patchOf = function (lx, lz) {
    var Q = W.QUILT, u = lx * Math.cos(Q.TURN) + lz * Math.sin(Q.TURN), v = -lx * Math.sin(Q.TURN) + lz * Math.cos(Q.TURN);
    var fv = v / Q.UP, row = Math.floor(fv), fu = u / Q.ACROSS + (((row % 2) + 2) % 2 ? 0.5 : 0), col = Math.floor(fu);
    if (Math.min(fu - col, col + 1 - fu) * Q.ACROSS < Q.MARGIN || Math.min(fv - row, row + 1 - fv) * Q.UP < Q.MARGIN) return -1;
    return (((col * 3 + row * 5) % Q.CROPS) + Q.CROPS) % Q.CROPS;
  };
  /* The Great Field stands right across the way up the hill, so the path parts and goes round its wall, as Longstrand's
     goes round the Great Pier's pool. In the isle's own frame: how far a spot is from the outside of that wall, whether it
     is on the walk round it, and the walk itself as a row of points half a pace apart, each with the way that points
     straight out from the field. */
  function fieldGap(lx, lz) {
    var F = W.FIELD, half = F.SIDE / 2 + F.WALL;
    return Math.hypot(Math.max(Math.abs(lx - W.GREAT.x) - half, 0), Math.max(Math.abs(W.GREAT.z - lz - F.NEAR - F.SIDE / 2) - half, 0));
  }
  W.onFieldWalk = function (lx, lz) { var d = fieldGap(lx, lz); return d > 0.5 && d < 2.3; };
  W.fieldWalk = (function () {
    var F = W.FIELD, out = [], off = 1.4, half = F.SIDE / 2 + F.WALL, cx = W.GREAT.x, cz = W.GREAT.z - F.NEAR - F.SIDE / 2, s, a, n;
    for (s = -half; s <= half; s += 0.56) {
      out.push([cx + s, cz + half + off, 0, 1]); out.push([cx + s, cz - half - off, 0, -1]);
      out.push([cx + half + off, cz + s, 1, 0]); out.push([cx - half - off, cz + s, -1, 0]);
    }
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
      for (n = 1; n < 4; n++) { a = n / 4 * Math.PI / 2; out.push([cx + c[0] * (half + Math.cos(a) * off), cz + c[1] * (half + Math.sin(a) * off), c[0] * Math.cos(a), c[1] * Math.sin(a)]); }
    });
    return out;
  })();

  /* Cairn Moor: rough, open moorland, hummocks of heather and hollows of peat, one tall stack of grey rock that stands
     far above everything else, a level floor for each row of cairns, and a terrace for the Great Cairns.
     The rows of cairns where the dens are. GAP: how far apart two cairns stand. R: how wide a stone is, from its middle.
     STONE: how thick a stone is. MID: how far towards the middle of the isle the row lies from the middle of its place,
     so that the ring path passes in front of it. LEFT, RIGHT: where the floor the row stands on ends. PILE: where the
     spare pile lies, to the left of the row. BOARD: how far behind the row the tally board stands, how high it begins
     and ends, and half its width. SIDE: how far to one side of the hill path the Great Cairns stand, in a row along it. */
  W.CAIRNROW = { GAP: 1.4, R: 0.38, STONE: 0.19, MID: 3.2, LEFT: -6.1, RIGHT: 5.6, PILE: -5.15, BOARD: 2.0, BOARD_LO: 2.14, BOARD_HI: 3.02, BOARD_HALF: 2.3, SIDE: 3 };
  var OUTLIER_L = Object.assign(W.polar(306, 85), { r: 10.5, h: 19, flat: 0.5 });      // taller than the tall rock of any other whole isle: it is named for that
  W.OUTLIER = Object.assign(W.polarOn(8, 306, 85), { r: 10.5, h: 19 });
  ISLES[8].hills = [
    OUTLIER_L,
    Object.assign(W.polar(18, 88), { r: 15, h: 4.4, flat: 0.2 }),
    Object.assign(W.polar(162, 87), { r: 14, h: 5.0, flat: 0.25 }),
    Object.assign(W.polar(234, 88), { r: 15, h: 3.6, flat: 0.2 }),
    Object.assign(W.polar(128, 45), { r: 11, h: 2.6, flat: 0.3 })
  ];
  ISLES[8].pads = CH.map(function (c) { return { x: c.cx * W.DECK_R, z: c.cz * W.DECK_R, r0: 10.5, r1: 17.5, h: 6.4 }; })
    .concat([{ x: W.GREAT.x, z: W.GREAT.z, r0: 10.5, r1: 19.5, h: 10 }]);
  ISLES[8].stack = null;
  ISLES[8].clear = [];
  ISLES[8].noise = function (x, z) {          // hummocks and hollows: broad swells, with the small lumps that heather grows in
    return Math.sin(x * 0.075 + 2.6) * Math.cos(z * 0.082 + 1.2) * 1.15 +
           Math.sin((x - z) * 0.052 - 0.6) * 0.75 +
           Math.sin(x * 0.24 + 0.9) * Math.sin(z * 0.22 - 2.1) * 0.3;
  };
  ISLES[8].shape = { shelf: 6.2, shelfR: 77, heart: 48, steps: 0, land: [100, 84] };
  /* What grows on a spot of the moor, in the isle's own frame: 0 heather, 1 moor grass, 2 bracken, 3 bare peat (in the
     hollows, where the ground is wet), 4 moss and bilberry. The moor is painted in drifts of these, not in sectors. */
  W.heathOf = function (lx, lz) {
    var n = Math.sin(lx * 0.083 + 1.7) * Math.cos(lz * 0.091 - 0.6) + 0.55 * Math.sin((lx - lz) * 0.047 + 0.9) + 0.3 * Math.sin(lx * 0.21 + 2.2) * Math.sin(lz * 0.19 - 1.4);
    return n < -0.8 ? 3 : (n < -0.2 ? 1 : (n < 0.5 ? 0 : (n < 1.0 ? 2 : 4)));
  };
  /* Nine small waymark cairns stand beside the ring path, one at every tenth of the way round from where the path from
     the road crosses it, going left: the first has 1 stone and the ninth has 9. Where each stands, in the isle's own frame. */
  W.WAYMARKS = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { var p = W.polar(90 + 36 * n + 6.5, W.DECK_R + 2.7); return { n: n, x: p.x, z: p.z }; });

  /* Height of a whole isle, in its own frame. No lagoon and no channels: the land rises to a hill at its heart.
     Lantern Wood's is Heart Hill. The hill of Saffron Sands is cut into three broad steps, with the path as a ramp up them. */
  function wholeHeight(I, x, z) {
    var r = Math.hypot(x, z), h, i, d, hills = I.hills, pads = I.pads, S = I.shape, t, k, f;
    if (r >= 108) h = -5 * smooth(108, 126, r);              // sea bed
    else if (r >= 96) h = 2.6 * smooth(108, 96, r);          // beach
    else h = lerp(2.6, S.shelf, smooth(96, S.shelfR, r));    // a low shelf under the trees, or under the dunes
    var land = smooth(S.land[0], S.land[1], r);
    if (land > 0) h += land * I.noise(x, z);
    for (i = 0; i < hills.length; i++) {
      d = Math.hypot(x - hills[i].x, z - hills[i].z);
      if (d < hills[i].r) h += hills[i].h * (1 - smooth(hills[i].r * hills[i].flat, hills[i].r, d));
    }
    if (r < S.heart) {                                       // the hill, with a level top for the Elder
      t = smooth(S.heart, 11, r);
      if (S.steps) {
        k = t * S.steps; f = Math.floor(k);
        t = lerp((f + smooth(0.78, 1, k - f)) / S.steps, t, z > 0 ? smooth(6.5, 3.5, Math.abs(x)) : 0);      // level treads and short steep risers, but an even slope where the path climbs
      }
      h = lerp(h, W.RIM_H, t);
    }
    for (i = 0; i < pads.length; i++) {
      d = Math.hypot(x - pads[i].x, z - pads[i].z);
      if (d < pads[i].r1) h = lerp(h, pads[i].h, smooth(pads[i].r1, pads[i].r0, d));
    }
    return h;
  }

  /* Height of Meadow Isle or Cinder Isle, in its own frame. */
  function isleHeight(I, x, z) {
    var r = Math.hypot(x, z), h, i, d, k, hills = I.hills, pads = I.pads;
    if (r >= 108) h = -5 * smooth(108, 126, r);              // sea bed
    else if (r >= 96) h = 2.6 * smooth(108, 96, r);          // beach
    else h = lerp(2.6, W.RIM_H, smooth(96, 46, r));          // slope up to the rim
    var land = smooth(104, 90, r) * smooth(40, 50, r);
    if (land > 0) h += land * I.noise(x, z);
    for (i = 0; i < hills.length; i++) {
      d = Math.hypot(x - hills[i].x, z - hills[i].z);
      if (d < hills[i].r) h += hills[i].h * (1 - smooth(hills[i].r * hills[i].flat, hills[i].r, d));
    }
    for (i = 0; i < pads.length; i++) {
      d = Math.hypot(x - pads[i].x, z - pads[i].z);
      if (d < pads[i].r1) h = lerp(h, pads[i].h, smooth(pads[i].r1, pads[i].r0, d));
    }
    for (i = 0; i < CH.length; i++) {                         // channels, from the lagoon outwards
      var along = x * CH[i].cx + z * CH[i].cz;
      if (along <= 22) continue;
      var perp = Math.abs(x * CH[i].cz - z * CH[i].cx);
      if (perp >= 7.2) continue;
      k = smooth(7.2, 4.2, perp) * smooth(22, 28, along);
      if (I.lava) k *= smooth(101, 96, along);                // a dam of cooled rock keeps the lava from the sea
      if (h > -3.5) h = lerp(h, -3.5, k);
    }
    if (r < 37) h = lerp(h, -3.5, smooth(36.5, 31.5, r));     // lagoon
    if (r < 12.5) h = lerp(h, W.RIM_H, smooth(12, 8.2, r));   // the Elder's spire
    if (I.stack) {
      d = Math.hypot(x - I.stack.x, z - I.stack.z);
      if (d < I.stack.r) h = lerp(h, I.stack.top, smooth(I.stack.r, I.stack.r * 0.5, d));
    }
    return h;
  }

  /* Water falls from Parrot Rock into a pool beside the ring path. The pool lies in a level hollow a little below the ground round it. */
  var POOL_L = W.polar(242, 78.5);
  W.POOL = Object.assign(W.polarOn(4, 242, 78.5), { r: 3.3 });
  ISLES[4].pads.push({ x: POOL_L.x, z: POOL_L.z, r0: 3.8, r1: 8, h: Math.round((wholeHeight(ISLES[4], POOL_L.x, POOL_L.z) - 0.35) * 10) / 10 });
  W.POOL.h = ISLES[4].pads[ISLES[4].pads.length - 1].h;

  W.heightFn = function (x, z) {
    var I = ISLES[W.isleOf(x)], dx = x - I.cx, dz = z - I.cz;
    return (I.whole ? wholeHeight : isleHeight)(I, I.c * dx + I.s * dz, -I.s * dx + I.c * dz);
  };

  /* Sample the height function once. */
  var NX = W.NX, NZ = W.NZ, NXV = NX + 1, NZV = NZ + 1, X0 = W.X0, Z0 = W.Z0, CELL = W.CELL;
  var hs = W.heights = new Float32Array(NXV * NZV);
  (function () {
    for (var iz = 0; iz < NZV; iz++) for (var ix = 0; ix < NXV; ix++) {
      hs[iz * NXV + ix] = W.heightFn(X0 + ix * CELL, Z0 + iz * CELL);
    }
  })();

  /* A height read from a grid of samples, matching the triangles of the mesh exactly. */
  function sample(arr, x, z) {
    var fx = (x - X0) / CELL, fz = (z - Z0) / CELL;
    if (fx < 0 || fz < 0 || fx >= NX || fz >= NZ) return -5;
    var ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, i = iz * NXV + ix;
    var h00 = arr[i], h10 = arr[i + 1], h01 = arr[i + NXV], h11 = arr[i + NXV + 1];
    if (tx + tz <= 1) return h00 + (h10 - h00) * tx + (h01 - h00) * tz;
    return h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - tz);
  }

  /* Each isle's village stands on a green that is levelled after the rest of the ground is made.
     The ground as it was before is kept as well (heights0), so that the trees and stones of the older isles
     can be set out exactly as they always have been, and then cleared from the green. */
  var hs0 = W.heights0 = new Float32Array(hs);
  W.GREENS = ISLES.map(function (I) {
    var c = W.toWorld(I.id, W.GREEN.x, W.GREEN.z), g = { isle: I.id, x: c.x, z: c.z, r0: W.GREEN.r0, r1: W.GREEN.r1, h: 0 };
    g.h = Math.round((sample(hs0, c.x, c.z) + W.GREEN.rise[I.id]) * 10) / 10;      // a little above the middle of the place as it was: on a hillside that makes the gentlest banks
    var ix0 = Math.max(0, Math.floor((c.x - g.r1 - X0) / CELL)), ix1 = Math.min(NX, Math.ceil((c.x + g.r1 - X0) / CELL));
    var iz0 = Math.max(0, Math.floor((c.z - g.r1 - Z0) / CELL)), iz1 = Math.min(NZ, Math.ceil((c.z + g.r1 - Z0) / CELL)), ix, iz, d, k;
    for (iz = iz0; iz <= iz1; iz++) for (ix = ix0; ix <= ix1; ix++) {
      d = Math.hypot(X0 + ix * CELL - c.x, Z0 + iz * CELL - c.z);
      if (d < g.r1) { k = iz * NXV + ix; hs[k] = lerp(hs[k], g.h, smooth(g.r1, g.r0, d)); }
    }
    return g;
  });
  /* Is this spot on its isle's green, or within margin metres of where the levelling ends? */
  W.onGreen = function (x, z, margin) {
    var g = W.GREENS[W.isleOf(x)];
    return Math.hypot(x - g.x, z - g.z) < g.r1 + (margin || 0);
  };
  /* A short lane runs from each isle's beach path to its green. */
  W.onLane = function (x, z) {
    W.toLocal(W.isleOf(x), x, z, L);
    return L.x < -1.2 && L.x > W.GREEN.x + W.GREEN.r0 - 1 && Math.abs(L.z - 83 + Math.sin(L.x * 0.4) * 0.5) < 1.3;
  };

  W.groundAt = function (x, z) { return sample(hs, x, z); };
  W.groundAt0 = function (x, z) { return sample(hs0, x, z); };        // the ground before the greens were levelled

  var gradOut = { gx: 0, gz: 0, mag: 0 }, gradOut0 = { gx: 0, gz: 0, mag: 0 };
  function grad(arr, out, x, z) {
    var e = 0.75;
    out.gx = (sample(arr, x + e, z) - sample(arr, x - e, z)) / (2 * e);
    out.gz = (sample(arr, x, z + e) - sample(arr, x, z - e)) / (2 * e);
    out.mag = Math.hypot(out.gx, out.gz);
    return out;
  }
  W.gradAt = function (x, z) { return grad(hs, gradOut, x, z); };
  W.gradAt0 = function (x, z) { return grad(hs0, gradOut0, x, z); };

  var L = { x: 0, z: 0 };

  /* Which of an isle's five sectors a point is in. Sector 0 is where its path begins. */
  W.sectorOf = function (x, z) {
    W.toLocal(W.isleOf(x), x, z, L);
    var a = Math.atan2(L.z, L.x) / DEG;
    if (a < 0) a += 360;
    if (a >= 54 && a < 126) return 0;
    if (a >= 126 && a < 198) return 1;
    if (a >= 198 && a < 270) return 2;
    if (a >= 270 && a < 342) return 3;
    return 4;
  };

  /* A path rings each isle past every bridge, with a spur from the beach to the rim. */
  function pathCore(lx, lz) {
    var r = Math.hypot(lx, lz);
    if (Math.abs(r - W.DECK_R + Math.sin(Math.atan2(lz, lx) * 23) * 0.5) < 1.5) return true;
    return Math.abs(lx + Math.sin(lz * 0.3) * 0.5) < 1.4 && lz > 40 && lz < 97;
  }
  /* On a whole isle the spur goes on past the ring path, across the Great Ring or the Great Court, and up to the hilltop. */
  function pathWood(lx, lz) {
    var r = Math.hypot(lx, lz);
    if (Math.abs(r - W.DECK_R + Math.sin(Math.atan2(lz, lx) * 23) * 0.5) < 1.5) return true;
    return Math.abs(lx + Math.sin(lz * 0.3) * 0.5) < 1.4 && lz > 11 && lz < 97;
  }
  /* Lantern Wood has one more spur, laid when Saffron Sands was found: from its far ring down to the beach where the third road begins.
     Saffron Sands has the same, laid when Jade Jungle was found, Jade Jungle had its own laid when Longstrand was,
     Longstrand when Patchwork Downs was, and Patchwork Downs when Cairn Moor was.
     It is given in the isle's own frame. */
  W.onFarSpur = function (lx, lz) { return Math.abs(lx + Math.sin(lz * 0.3) * 0.5) < 1.4 && lz < -78.4 && lz > -101; };
  /* On Meadow Isle two more spurs run from the ring to the black roads: one east, one west. */
  W.onEastSpur = function (x, z) { return x > 70.5 && x < 101 && Math.abs(z + Math.sin(x * 0.3) * 0.5) < 1.4; };
  W.onWestSpur = function (x, z) { return x < -70.5 && x > -101 && Math.abs(z + Math.sin(x * 0.3) * 0.5) < 1.4; };
  /* Cinder Isle has a far spur as well, laid when Frostfell was found. A lava channel runs out through the middle of its
     far shore, so the spur comes down to one side of it and then follows the beach to the dam of cooled rock at the
     channel's mouth, where the fifth road begins. It is given in the isle's own frame. */
  W.onDamSpur = function (lx, lz) {
    if (lz < -65.6 && lz > -97.2 && Math.abs(lx - W.DAM_X + Math.sin(lz * 0.3) * 0.5) < 1.4) return true;
    return lx > -1.2 && lx < W.DAM_X + 1.4 && Math.abs(lz - lerp(-101.6, -96.4, clamp(lx / W.DAM_X, 0, 1))) < 1.4;      // it meets the road a step out from the shore, clear of the channel's mouth
  };
  W.onPath = function (x, z) {
    var i = W.isleOf(x);
    W.toLocal(i, x, z, L);
    if (ISLES[i].whole) return pathWood(L.x, L.z) || (!!ISLES[i].onward && W.onFarSpur(L.x, L.z)) || (!!ISLES[i].strand && W.onPoolWalk(L.x, L.z)) || (!!ISLES[i].downs && W.onFieldWalk(L.x, L.z));
    return pathCore(L.x, L.z) || (i === 0 && (W.onEastSpur(x, z) || W.onWestSpur(x, z))) || (i === 1 && W.onDamSpur(L.x, L.z));
  };
  W.onPath0 = function (x, z) { return pathCore(x, z); };       // Meadow Isle's paths as first laid out
  W.onPathWood0 = function (x, z) { W.toLocal(2, x, z, L); return pathWood(L.x, L.z); };      // and Lantern Wood's
  W.onPathSand0 = function (x, z) { W.toLocal(3, x, z, L); return pathWood(L.x, L.z); };      // and those of Saffron Sands
  W.onPathCinder0 = function (x, z) { W.toLocal(1, x, z, L); return pathCore(L.x, L.z); };     // and Cinder Isle's, before its far spur
  /* Any isle's paths as first laid out, before a spur was added for an isle beyond it. What grows on an isle is set out
     against these, so that a spur laid later moves nothing: it is cleared afterwards instead. */
  W.onPathFirst = function (i, x, z) { W.toLocal(i, x, z, L); return ISLES[i].whole ? pathWood(L.x, L.z) || (!!ISLES[i].strand && W.onPoolWalk(L.x, L.z)) || (!!ISLES[i].downs && W.onFieldWalk(L.x, L.z)) : pathCore(L.x, L.z); };

  W.inChannel = function (x, z, margin) {
    if (ISLES[W.isleOf(x)].whole) return false;               // Lantern Wood, Saffron Sands, Jade Jungle, Longstrand, Patchwork Downs and Cairn Moor have none
    W.toLocal(W.isleOf(x), x, z, L);
    for (var i = 0; i < CH.length; i++) {
      if (L.x * CH[i].cx + L.z * CH[i].cz > 20 && Math.abs(L.x * CH[i].cz - L.z * CH[i].cx) < margin) return true;
    }
    return false;
  };

  /* True where trees and rocks must not grow. */
  W.keepClear = function (x, z) {
    var I = ISLES[W.isleOf(x)], i;
    W.toLocal(I.id, x, z, L);
    var lx = L.x, lz = L.z, r = Math.hypot(lx, lz);
    if (I.whole) {
      if (I.id >= 3 && (Math.hypot(lx - W.GREEN.x, lz - W.GREEN.z) < W.GREEN.r1 + 0.5 || (lx < 0 && lx > W.GREEN.x && Math.abs(lz - 83) < 3))) return true;      // the village green and its lane (on the three oldest isles these were cleared afterwards)
      if (r < 13 || r > 104) return true;                                       // the Elder's hilltop, and the sea
      if (Math.abs(r - W.DECK_R) < 3.4) return true;                            // the ring path
      if (Math.abs(lx) < 3.4 && lz > 10) return true;                           // the spur from the beach to the hilltop
      if (Math.hypot(lx - W.START.x, lz - W.START.z) < 10) return true;
      if (Math.hypot(lx - W.GREAT.x, lz - W.GREAT.z) < 13.5) return true;       // the Great Ring
      if (Math.abs(lx) < 10 && lz > W.GREAT.z && lz < W.GREAT.z + 27) return true;      // and the open ground it is watched from
      for (i = 0; i < CH.length; i++) {                                         // the five lantern rings, each open towards the sea
        var along = lx * CH[i].cx + lz * CH[i].cz, across = Math.abs(lx * CH[i].cz - lz * CH[i].cx);
        if (Math.hypot(lx - CH[i].cx * W.DECK_R, lz - CH[i].cz * W.DECK_R) < 13.5) return true;
        if (along > W.DECK_R && along < W.DECK_R + 27 && across < 10) return true;      // (the same for the tile courts of Saffron Sands and the balances of Jade Jungle)
      }
      return false;
    }
    if (I.id >= 3 && (Math.hypot(lx - W.GREEN.x, lz - W.GREEN.z) < W.GREEN.r1 + 0.5 || (lx < 0 && lx > W.GREEN.x && Math.abs(lz - 83) < 3))) return true;      // a ring isle made after the villages were
    if (r < 39.5 || r > 104) return true;
    if (Math.abs(r - W.DECK_R) < 3.6) return true;
    if (Math.abs(lx) < 3.6 && lz > 36) return true;
    if (Math.hypot(lx - W.START.x, lz - W.START.z) < 10) return true;
    if (Math.hypot(lx - 2.8, lz - 40.2) < 7) return true;
    for (i = 0; i < CH.length; i++) {
      if (Math.hypot(lx - CH[i].cx * W.DECK_R, lz - CH[i].cz * W.DECK_R) < 23) return true;
      if (lx * CH[i].cx + lz * CH[i].cz > 20 && Math.abs(lx * CH[i].cz - lz * CH[i].cx) < 9.5) return true;
    }
    for (i = 0; i < I.clear.length; i++) {
      if (Math.hypot(lx - I.clear[i].x, lz - I.clear[i].z) < I.clear[i].r + 1.5) return true;
    }
    return false;
  };

  /* Build the visible ground: one mesh for each isle, so the far ones can be skipped when they are out of view.
     Colours come from height, slope and sector. */
  W.buildMeshes = function (THREE, tile) {
    var total = NXV * NZV, pos = new Float32Array(total * 3), col = new Float32Array(total * 3), nrm = new Float32Array(total * 3), uv = new Float32Array(total * 2);
    var rnd = H.rng(7), rndNew = H.rng(8), c = new THREE.Color(), white = new THREE.Color(0xffffff);
    /* Each corner's colour is nudged a little at random. The corners the five isles had take their nudges from the same
       run of numbers, in the same order, as they always did, so the old ground is painted exactly as it was. The strip
       added in the east for Frostfell has a run of its own, and so has each strip of 200 columns added in the west. */
    var NXV0 = W.NX0 + 1, nudge = new Float32Array(NXV0 * NZV), q, wx;
    for (q = 0; q < nudge.length; q++) nudge[q] = rnd();
    var rndWest = W.WEST.map(function (seed) { return H.rng(seed); });
    var C = function (hex) { return new THREE.Color(hex); };
    var seabed = C(0x86b9aa), deep = C(0x10314f), foam = C(0xe8f3ee);
    var PAL = [
      {
        sand: C(0xdcc790), sandWet: C(0xbba97c), rock: C(0x8d838a), rockDark: C(0x5f5866), path: C(0xb99c70), spire: C(0x627884), rim: C(0x62aa62), rimMix: 0.55,
        ground: [C(0x73b657), C(0x41864a), C(0x8f9e59), C(0x80c25e), C(0xb9a14d)]
      },
      {
        sand: C(0x5e5662), sandWet: C(0x453f4a), rock: C(0x5c545e), rockDark: C(0x38323c), path: C(0xb0a6a4), spire: C(0x4c3440), rim: C(0x6a4238), rimMix: 0.5,
        ground: [C(0x7d7783), C(0x8c5c4c), C(0x4f4763), C(0xa59b59), C(0x625d5b)]
      },
      {
        sand: C(0xcbbf96), sandWet: C(0xa79f7e), rock: C(0x6b7868), rockDark: C(0x485446), path: C(0x8c7c5c), spire: C(0x66785e), rim: C(0x3c7350), rimMix: 0.35,
        ground: [C(0x5a9450), C(0x2f6c45), C(0x2a5c4b), C(0x3f725f), C(0x4c7f3f)]
      },
      {
        sand: C(0xe8d2a0), sandWet: C(0xc4ad82), rock: C(0xb5694a), rockDark: C(0x7d4636), path: C(0xe6d6b4), spire: C(0xc98a5e), rim: C(0xc9814e), rimMix: 0.6,
        ground: [C(0xe0b266), C(0xd99a5b), C(0xcf8f6a), C(0xe6c27a), C(0xd4a055)]
      },
      {
        sand: C(0xd9cfa0), sandWet: C(0xb3aa84), rock: C(0x66756a), rockDark: C(0x45524a), path: C(0xa8875e), spire: C(0x5f7a66), rim: C(0x2f7a4a), rimMix: 0.4,
        ground: [C(0x4aa04a), C(0x2f8a52), C(0x278060), C(0x55aa3f), C(0x35905a)]
      },
      {
        sand: C(0xe9f0f3), sandWet: C(0xc3d3dc), rock: C(0x8b99a6), rockDark: C(0x5a6878), path: C(0xb9c6cf), spire: C(0x7f93a8), rim: C(0xdcebf2), rimMix: 0.5,
        ground: [C(0xf1f5f7), C(0xe2ecf3), C(0xd6e3dc), C(0xe6e4f2), C(0xf2eee0)]
      },
      {
        sand: C(0xf0e6c8), sandWet: C(0xcbbd9c), rock: C(0x9c968a), rockDark: C(0x6b685f), path: C(0xe6d9c2), spire: C(0xd6cfa8), rim: C(0xb4c088), rimMix: 0.4,
        ground: [C(0xdcd3a4), C(0xc6c98c), C(0xb6c48a), C(0xd8cda0), C(0xc9c291)]
      },
      {
        /* Patchwork Downs: white chalk wherever the turf is broken, and a crop colour for each field of the quilt:
           pasture, barley, lavender, clover, beans, flax and fresh-turned earth. margin: the strip of long grass between two fields. */
        sand: C(0xe9e2cc), sandWet: C(0xc4bca2), rock: C(0xefece2), rockDark: C(0xbdb9aa), path: C(0xf2ecdc), spire: C(0xdcd8c6), rim: C(0x8cc070), rimMix: 0.28,
        ground: [C(0x7fb85a), C(0xd9c163), C(0xa990d2), C(0xd0808f), C(0x5fa862), C(0x7fa9d9), C(0xb38c64)], margin: C(0x4c8a4c)
      },
      {
        /* Cairn Moor: grey granite wherever the ground is steep, pale gravel on the paths, and the colours of a moor in late
           summer, in drifts: heather, moor grass, bracken, bare peat, and moss. */
        sand: C(0xd6d0c2), sandWet: C(0xb0aa9c), rock: C(0x8e9098), rockDark: C(0x5c5e68), path: C(0xcfc9ba), spire: C(0x9c9da6), rim: C(0x9a7a9c), rimMix: 0.25,
        ground: [C(0x80607f), C(0xa89c62), C(0x9c6a3e), C(0x54433a), C(0x5a8248)]
      }
    ];
    var glow = C(0xff8a2a), scorch = C(0x2c2228);
    var k = 0, ix, iz, x, z, h, r, slope, gx, gz, m, isle, I, P;
    for (iz = 0; iz < NZV; iz++) for (ix = 0; ix < NXV; ix++) {
      x = X0 + ix * CELL; z = Z0 + iz * CELL; h = hs[iz * NXV + ix];
      isle = W.isleOf(x); I = ISLES[isle]; P = PAL[isle];
      r = Math.hypot(x - I.cx, z - I.cz);
      gx = (hs[iz * NXV + Math.min(NX, ix + 1)] - hs[iz * NXV + Math.max(0, ix - 1)]) / (2 * CELL);
      gz = (hs[Math.min(NZ, iz + 1) * NXV + ix] - hs[Math.max(0, iz - 1) * NXV + ix]) / (2 * CELL);
      slope = Math.hypot(gx, gz);
      var basin = I.lava && r < W.LAVA_R;
      if (basin && h < 2.4 && (r < 40 || W.inChannel(x, z, 8.5))) {
        c.copy(glow).lerp(scorch, Math.pow(clamp((h - W.LAVA_Y) / 2.1, 0, 1), 0.7));      // rock heated by the lava beside it
      } else if (h < -0.3) c.copy(seabed).lerp(deep, clamp((-h - 0.3) / 3, 0, 1));
      else if (h < 0.9 || (r > 94 && h < 2.9 && slope < 0.6)) c.copy(h < 0.5 ? P.sandWet : P.sand);
      else {
        if (r < 9.5) c.copy(P.spire);
        else {
          if (I.downs) { W.toLocal(isle, x, z, L); m = W.patchOf(L.x, L.z); c.copy(m < 0 ? P.margin : P.ground[m]); }      // a field of the quilt, or the margin between two
          else if (I.moor) { W.toLocal(isle, x, z, L); c.copy(P.ground[W.heathOf(L.x, L.z)]); }                            // a drift of heather, grass, bracken, peat or moss
          else c.copy(P.ground[W.sectorOf(x, z)]);
          if (r < 47) c.lerp(P.rim, P.rimMix);
          c.lerp(white, clamp((h - 12) / 50, 0, 0.22));
          if (W.onGreen(x, z, -W.GREEN.r1 + W.GREEN.r0 + 1.5)) c.lerp(P.path, 0.4 * smooth(W.GREEN.r0 + 1.5, W.GREEN.r0 - 2, Math.hypot(x - W.GREENS[isle].x, z - W.GREENS[isle].z)));      // trodden ground
          if (r < 110 && slope < 0.5 && (W.onPath(x, z) || W.onLane(x, z))) c.copy(P.path);
        }
        if (slope > 0.75) c.lerp(slope > 1.5 ? P.rockDark : P.rock, clamp((slope - 0.75) / 0.45, 0, 1));
      }
      if (!basin && h > -0.5 && h < 0.16) c.lerp(foam, clamp(1 - Math.abs(h + 0.14) / 0.32, 0, 1) * 0.85);      // foam along the shore
      wx = ix - W.NXW;                                            // the column, counted from where the grid first began
      c.offsetHSL(0, 0, ((wx < 0 ? rndWest[Math.floor((-wx - 1) / 200)]() : (wx < NXV0 ? nudge[iz * NXV0 + wx] : rndNew())) - 0.5) * 0.03);
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
      m = 1 / Math.sqrt(gx * gx + 1 + gz * gz);
      nrm[k] = -gx * m; nrm[k + 1] = m; nrm[k + 2] = -gz * m;
      uv[(k / 3) * 2] = x / 3.2; uv[(k / 3) * 2 + 1] = z / 3.2;  // the ground texture repeats every 3.2 m
      k += 3;
    }
    /* Cells of open sea bed are left out: a plain floor lies under the whole sea. */
    var lists = ISLES.map(function () { return []; });
    for (iz = 0; iz < NZ; iz++) for (ix = 0; ix < NX; ix++) {
      var a = iz * NXV + ix, b = a + NXV, cc = b + 1, d = a + 1;
      if (hs[a] <= -4.99 && hs[b] <= -4.99 && hs[cc] <= -4.99 && hs[d] <= -4.99) continue;
      lists[W.isleOf(X0 + (ix + 0.5) * CELL)].push(a, b, d, b, cc, d);
    }
    var aPos = new THREE.BufferAttribute(pos, 3), aCol = new THREE.BufferAttribute(col, 3), aNrm = new THREE.BufferAttribute(nrm, 3), aUv = new THREE.BufferAttribute(uv, 2);
    var mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tile || null });       // lit at the corners and blended across, as on 64-bit hardware
    return lists.map(function (list, i) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', aPos); geo.setAttribute('color', aCol); geo.setAttribute('normal', aNrm); geo.setAttribute('uv', aUv);
      geo.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(ISLES[i].cx, 5, ISLES[i].cz), 156);
      return new THREE.Mesh(geo, mat);
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
