/* The math route through Lantern Wood: five lantern rings and the Great Ring, for the Beam power.

   Lantern Wood teaches the geometry of turning: quarter turns and right angles, measuring a turn in degrees,
   angles on a straight line and round a point, the angles of a triangle, mirrors, and sharing a full turn.
   In every ring the question is the same: how far must the beam turn to land on the lantern?
   What changes is how the answer is found: by counting marks, or by working it out from what is carved.

   As on the other isles, every beat has five variants, one for each math level. Here the levels bring
   new ideas as well as bigger numbers: level 1 speaks only of quarter turns, level 2 meets degrees,
   and levels 4 and 5 ask for a step of reasoning before the sum.
   The shape of a variant is set out in ring.js. Every carving is drawn to its true size, and the checks
   in test/check_logic.js measure each one against its label. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var DEG = Math.PI / 180, E = H.RING.LANTERN, O = [0, 0];
  var d = function (n) { return n + '°'; };                 // a number of degrees, as it is carved
  var QUARTER = 'a quarter turn', HALFQ = 'half a quarter';

  function V(tiles, ticks, lanterns, marks, more) {
    var v = { tiles: tiles, ticks: ticks, lanterns: lanterns.map(function (l) { return typeof l === 'number' ? { at: l } : l; }), marks: marks || [] }, k;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  var WORDS = { words: true };
  function seg(a, b, dash) { return { k: 'seg', a: a, b: b, dash: !!dash }; }
  function ang(at, a, b, label, is, r) { var m = { k: 'ang', at: at, a: a, b: b, label: label }; if (is != null) m.is = is; if (r) m.r = r; return m; }
  /* Where two angles share a corner and one lies inside the other, the wider is drawn with the bigger arc. list: [the size of each]. */
  function nest(list, i) {
    if (list.length < 2) return 0;
    return list.every(function (x) { return x <= list[i]; }) ? 2.6 : 1.3;
  }
  function sq(at, a, b) { return { k: 'sq', at: at, a: a, b: b }; }
  function stone(at) { return { k: 'stone', at: at }; }
  function same(a, b) { return { k: 'same', a: a, b: b }; }
  function edge(at) { return [at, E]; }

  /* ---------- ring 3: a straight line under the hatchling ---------- */
  var LINE = seg(edge(180), edge(0));
  /* One lantern beside the line. The angle between it and the far end of the line is carved; the turn is left to find. */
  function beside(at, label) { return [seg(O, edge(at), true), ang(O, edge(at), edge(180), label), ang(O, edge(0), edge(at), '?')]; }

  /* ---------- ring 4: three stones ---------- */
  /* A triangle with the hatchling at one corner, a marker stone straight ahead (B), and the lantern (C).
     x: the angle at the hatchling, which is the turn. beta: the angle at the stone. left: the lantern is on the left.
     size: the longest of the two sides that meet at the hatchling. */
  function tri(x, beta, left, size) {
    var gamma = 180 - x - beta, k = (size || 5.9) / Math.max(Math.sin(gamma * DEG), Math.sin(beta * DEG));
    var B = [0, k * Math.sin(gamma * DEG)], C = [left ? 360 - x : x, k * Math.sin(beta * DEG)];
    return { B: B, C: C, gamma: gamma, lantern: { at: C[0], d: C[1] }, sides: [seg(O, B), seg(B, C), seg(O, C), stone(B)] };
  }
  function corner(at, a, b, deg, words) { return deg === 90 ? sq(at, a, b) : ang(at, a, b, words ? (deg === 45 ? HALFQ : H.turnWords(deg)) : d(deg)); }
  /* The plain case: both far corners carved. */
  function triangle(x, beta, left, words) {
    var t = tri(x, beta, left);
    return V(words ? [90, 45] : (x % 10 ? [90, 30, 10, 5] : [90, 30, 10]), 0, [t.lantern],
      t.sides.concat([corner(t.B, O, t.C, beta, words), corner(t.C, O, t.B, t.gamma, words), ang(O, t.B, t.C, '?')]), words ? WORDS : null);
  }
  /* Where two straight ways meet: from place p along bearing a, and from place q along bearing b. */
  function meet(p, a, q, b) {
    var P = H.ringXY(p), Q = H.ringXY(q), ax = Math.cos(a * DEG), ay = Math.sin(a * DEG), bx = Math.cos(b * DEG), by = Math.sin(b * DEG);
    var det = ax * by - ay * bx, s = ((Q.f - P.f) * by - (Q.r - P.r) * bx) / det;
    return H.ringPolar(P.f + ax * s, P.r + ay * s);
  }

  /* ---------- ring 5: the mirror stone ---------- */
  var MD = 4, M = [0, MD], MIRROR = { d: MD };
  /* Where a lantern stands that the mirror lights when it has turned by `turn`, t metres from the mirror. */
  function lit(turn, t) { return H.ringLayout({ mirror: MIRROR, lanterns: [{ turn: turn, t: t }] }).lanterns[0]; }
  /* Lanterns lit by way of the mirror: each is [the mirror's turn, metres from the mirror]. The angle at the mirror
     between the beam coming in and the way to the lantern is carved: twice the mirror's turn. */
  function mirror(tiles, list, words) {
    var marks = [seg(O, M)], sizes = list.map(function (l) { return Math.abs(l[0]) * 2; });
    list.forEach(function (l, i) {
      var p = lit(l[0], l[1]), two = sizes[i];
      marks.push(seg(M, p, true), ang(M, O, p, words ? (two === 90 ? QUARTER : H.turnWords(two)) : d(two), null, nest(sizes, i)));
    });
    return V(tiles, 0, list.map(function (l) { return { turn: l[0], t: l[1] }; }), marks, words ? { mirror: MIRROR, words: true } : { mirror: MIRROR });
  }
  /* The same, but what is carved is the angle between the beam's straight-on path and the way to the lantern. */
  function mirrorPast(tiles, list) {
    var X = [0, MD + 2.6], marks = [seg(O, M), seg(M, X, true)], sizes = list.map(function (l) { return 180 - Math.abs(l[0]) * 2; });
    list.forEach(function (l, i) {
      var p = lit(l[0], l[1]);
      marks.push(seg(M, p, true), ang(M, X, p, d(sizes[i]), null, nest(sizes, i)));
    });
    return V(tiles, 0, list.map(function (l) { return { turn: l[0], t: l[1] }; }), marks, { mirror: MIRROR });
  }
  /* A triangle of light: hatchling, mirror, lantern. The angles at the hatchling (alpha) and at the lantern (lambda)
     are carved. The angle at the mirror is left to find, and the mirror's turn is half of it. */
  function mirrorTri(tiles, list) {
    var marks = [seg(O, M)], lanterns = [];
    list.forEach(function (l) {
      var alpha = l[0], lambda = l[1], turn = (180 - alpha - lambda) / 2 * (l[2] ? 1 : -1), t = MD * Math.sin(alpha * DEG) / Math.sin(lambda * DEG), p = lit(turn, t);
      lanterns.push({ turn: turn, t: t });
      marks.push(seg(M, p, true), seg(O, p, true), ang(O, M, p, d(alpha)), ang(p, O, M, d(lambda)), ang(M, O, p, '?', 180 - alpha - lambda));
    });
    return V(tiles, 0, lanterns, marks, { mirror: MIRROR });
  }

  /* ---------- the Great Ring: lanterns set evenly all the way round ---------- */
  function share(n, tiles, words) {
    var list = [], k;
    for (k = 1; k < n; k++) list.push(k * 360 / n);
    return V(tiles, 0, list, [{ k: 'round', label: words ? 'a full turn' : d(360) }], words ? { words: true, keep: true } : { keep: true });      // keep: the turn stays ready to send again
  }

  var triX = tri(75, 50, false, 5.4), D5 = [0, triX.B[1] + 1.5];                        // level 5: a side that runs on past the stone
  var QB = [0, 5.2], QC = [280, 5.2], QD = meet(QB, 280, QC, 10);                        // level 5: four corners, two of them square

  H.DENS = H.DENS.concat([
    {
      id: 'ring1', kind: 'den', name: 'Quarter Turn Ring', claws: 1,
      skill: 'Turns and right angles',
      detail: 'A quarter turn is a right angle: 90 degrees. Two make a half turn, and four make a full turn.',
      grade: 'Grades 3 to 4',
      beats: [
        {
          ask: 'The lantern has gone dark. Choose a turn, then send {name}\'s beam to the left or to the right.',
          hint1: function (v) { return '{name} looks along the lines carved in the floor. From one line to the next is a quarter turn' + (v.words ? '.' : ': 90 degrees.'); },
          variants: [
            V([90], 90, [90], [sq(O, edge(0), edge(90))], WORDS),
            V([90], 90, [90, 180], [sq(O, edge(0), edge(90))]),
            V([90, 45], 90, [135, 270]),
            V([90, 30], 90, [120, 210]),
            V([90, 15], 90, [105, 285])
          ]
        },
        {
          ask: 'More lanterns. The beam turns on from wherever {name} is facing now.',
          hint1: '{name} turns its head left, then right. Sometimes the short way round is the other way.',
          variants: [
            V([90], 90, [180, 270], [], WORDS),
            V([90, 45], 90, [45, 270]),
            V([90, 45], 90, [45, 225, 315]),
            V([90, 30], 90, [30, 300, 240]),
            V([90, 15], 90, [15, 195, 240])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another ring. Its lantern stands straight behind the hatchling.', ring: { ticks: 90, lanterns: [[edge(180), false]], head: 0 } },
        { text: 'One quarter turn swings the beam from one line to the next. Count them round to the lantern: one, two.', ring: { ticks: 90, lanterns: [[edge(180), false]], head: 180, sweep: [0, 180, 'two quarter turns'] } },
        { text: 'Two quarter turns make a half turn. The beam lands on the lantern.', ring: { ticks: 90, lanterns: [[edge(180), true]], head: 180, beam: edge(180) } }
      ]]
    },
    {
      id: 'ring2', kind: 'den', name: 'Dial Hollow', claws: 1,
      skill: 'Measuring a turn',
      detail: 'A turn is measured in degrees. A full turn is 360 degrees, so a quarter turn is 90.',
      grade: 'Grade 4',
      beats: [
        {
          ask: function (v) { return v.words ? 'This floor has a mark every half quarter turn. Count the marks from {name} to the lantern.' : 'This floor is a dial, with a mark every 10 degrees. Count the marks from {name} to the lantern.'; },
          hint1: function (v) { return v.words ? '{name} counts the marks. Two of them make one quarter turn.' : '{name} counts along the marks. Every long mark is 30 degrees, and every short one 10.'; },
          variants: [
            V([90, 45], 45, [45], [], WORDS),
            V([90, 30, 10], 10, [60]),
            V([90, 30, 10, 5], 10, [75]),
            V([90, 30, 10, 5], 10, [115, 205]),
            V([90, 30, 10, 5], 10, [235])
          ]
        },
        {
          ask: 'More than one lantern now. After the first, count on from where {name} is facing.',
          hint1: '{name} is not facing the sun stone any more. Count only the marks between the beam and the next lantern.',
          variants: [
            V([90, 45], 45, [135, 225], [], WORDS),
            V([90, 30, 10], 10, [120, 150]),
            V([90, 30, 10, 5], 10, [105, 165]),
            V([90, 30, 10, 5], 10, [25, 155, 280]),
            V([90, 30, 10, 5], 10, [35, 170, 325])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a dial with a mark every 10 degrees, and a lantern at the fourth mark.', ring: { ticks: 10, lanterns: [[edge(40), false]], head: 0 } },
        { text: 'Count from where the hatchling faces: 10, 20, 30, 40.', ring: { ticks: 10, lanterns: [[edge(40), false]], head: 40, sweep: [0, 40, d(40)] } },
        { text: 'Make 40 from the turns on offer: 30 and 10. The beam lands on the lantern.', ring: { ticks: 10, lanterns: [[edge(40), true]], head: 40, beam: edge(40) } }
      ]],
      dreamsWords: [[
        { text: 'Picture a ring with a mark every half quarter turn, and a lantern at the third mark.', ring: { ticks: 45, lanterns: [[edge(135), false]], head: 0 } },
        { text: 'Count from where the hatchling faces: half a quarter, one quarter, one and a half quarters.', ring: { ticks: 45, lanterns: [[edge(135), false]], head: 135, sweep: [0, 135, '1 and a half quarter turns'] } },
        { text: 'Add a quarter turn and half a quarter turn. The beam lands on the lantern.', ring: { ticks: 45, lanterns: [[edge(135), true]], head: 135, beam: edge(135) } }
      ]]
    },
    {
      id: 'ring3', kind: 'den', name: 'Straight Path Ring', claws: 2,
      skill: 'Angles on a straight line',
      detail: 'Angles along a straight line add up to a half turn, 180 degrees. Angles all the way round a point add up to 360.',
      grade: 'Grades 4 to 7',
      beats: [
        {
          ask: 'No dial here. A straight line runs under {name}, and one angle is carved. How big is the turn with the question mark?',
          hint1: function (v) { return '{name} looks along the straight line. From one end to the other is a half turn: ' + (v.words ? 'two quarter turns.' : '180 degrees.'); },
          variants: [
            V([90, 45], 0, [90], [LINE].concat(beside(90, QUARTER)), WORDS),
            V([90, 30, 10], 0, [120], [LINE].concat(beside(120, d(60)))),
            V([90, 30, 10, 5], 0, [115], [LINE].concat(beside(115, d(65)))),
            V([90, 30, 10, 5], 0, [55], [LINE, seg(edge(235), edge(55)), ang(O, edge(180), edge(235), d(55)), ang(O, edge(0), edge(55), '?')],
              { ask: 'Two straight lines cross under {name}. One angle is carved. How big is the turn with the question mark?', hint1: '{name} looks along one line, then the other. Each carved angle and the one beside it make 180 degrees.' }),
            V([90, 30, 10, 5], 0, [70, 140], [LINE, seg(O, edge(70), true), seg(O, edge(140), true), ang(O, edge(0), edge(70), 'x', 70), ang(O, edge(70), edge(140), 'x', 70), ang(O, edge(140), edge(180), d(40))],
              { keep: true, ask: 'The two angles marked x are the same size. Find x, and both lanterns are yours.', hint1: 'The whole line is 180 degrees. Take away the carved 40, and share what is left between the two equal angles.' })
          ]
        },
        {
          ask: 'Read every carved angle before you turn. What is left for the question mark?',
          hint1: function (v) { return v.words ? 'Everything on one side of a straight line makes a half turn: two quarter turns.' : 'Everything on one side of a straight line makes 180 degrees. All the way round makes 360.'; },
          variants: [
            V([90, 45], 0, [135, 225], [LINE].concat(beside(135, HALFQ)).concat(beside(225, HALFQ)), WORDS),
            V([90, 30, 10], 0, [150, 240], [LINE].concat(beside(150, d(30))).concat(beside(240, d(60)))),
            V([90, 30, 10, 5], 0, [65, 305], [LINE, seg(O, edge(65), true), seg(O, edge(140)), ang(O, edge(65), edge(140), d(75)), ang(O, edge(140), edge(180), d(40)), ang(O, edge(0), edge(65), '?'),
              seg(O, edge(305), true), seg(O, edge(250)), ang(O, edge(180), edge(250), d(70)), ang(O, edge(250), edge(305), d(55)), ang(O, edge(305), edge(0), '?')]),
            V([90, 30, 10, 5], 0, [125], [seg(O, edge(0)), seg(O, edge(125), true), seg(O, edge(200)), seg(O, edge(290)),
              ang(O, edge(125), edge(200), d(75)), sq(O, edge(200), edge(290)), ang(O, edge(290), edge(0), d(70)), ang(O, edge(0), edge(125), '?')],
              { ask: 'No straight line this time. The carved angles and the turn go all the way round {name}.' }),
            V([90, 30, 10, 5], 0, [240], [LINE, seg(O, edge(240), true), ang(O, edge(180), edge(240), 'x', 60), ang(O, edge(240), edge(0), '2x', 120)],
              { ask: 'One angle is x and the turn is twice as big: 2x. Together they make the straight line.', hint1: 'x and 2x make three lots of x. Three lots of x are 180 degrees.' })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a straight line with a lantern off to one side. The carved angle is 50 degrees.', ring: { marks: [LINE].concat(beside(130, d(50))), lanterns: [[edge(130), false]], head: 0 } },
        { text: 'From one end of a straight line to the other is a half turn: 180 degrees.', ring: { marks: [LINE, seg(O, edge(130), true), ang(O, edge(130), edge(180), d(50))], lanterns: [[edge(130), false]], head: 0, sweep: [0, 180, d(180)] } },
        { text: 'Take the 50 away: 180 - 50 = 130. Turn 130 degrees.', ring: { marks: [LINE, ang(O, edge(130), edge(180), d(50))], lanterns: [[edge(130), true]], head: 130, sweep: [0, 130, d(130)], beam: edge(130) } }
      ]],
      dreamsWords: [[
        { text: 'Picture a straight line with a lantern off to the left. The carved angle is half a quarter turn.', ring: { marks: [LINE].concat(beside(225, HALFQ)), lanterns: [[edge(225), false]], head: 0 } },
        { text: 'From one end of a straight line to the other is a half turn: two quarter turns.', ring: { marks: [LINE, seg(O, edge(225), true), ang(O, edge(225), edge(180), HALFQ)], lanterns: [[edge(225), false]], head: 0, sweep: [0, -180, 'a half turn'] } },
        { text: 'Take the half quarter away. One and a half quarter turns are left, to the left.', ring: { marks: [LINE, ang(O, edge(225), edge(180), HALFQ)], lanterns: [[edge(225), true]], head: 225, sweep: [0, -135, '1 and a half quarter turns'], beam: edge(225) } }
      ]]
    },
    {
      id: 'ring4', kind: 'den', name: 'Three Stone Ring', claws: 2,
      skill: 'Angles in a triangle',
      detail: 'The three angles of any triangle add up to a half turn: 180 degrees.',
      grade: 'Grades 5 to 8',
      beats: [
        {
          ask: 'Three corners: {name}, the stone straight ahead, and the lantern. Two angles are carved. The third is your turn.',
          hint1: function (v) { return '{name} taps each corner in turn. The three angles of a triangle always make ' + (v.words ? 'a half turn together: two quarter turns.' : '180 degrees together.'); },
          variants: [
            triangle(45, 90, false, true),
            triangle(60, 90, false),
            triangle(70, 50, false),
            (function () {
              var t = tri(40, 70, false);
              return V([90, 30, 10, 5], 0, [t.lantern], t.sides.concat([same(O, t.B), same(O, t.C), ang(t.B, O, t.C, d(70)), ang(O, t.B, t.C, '?')]),
                { ask: 'Two sides of this triangle are marked as the same length, so the angles facing them are equal. Only one angle is carved.', hint1: 'The angle at the lantern matches the one at the stone. Add those two, and take them from 180.' });
            })(),
            V([90, 30, 10, 5], 0, [triX.lantern], [seg(O, D5), seg(triX.B, triX.C), seg(O, triX.C), stone(triX.B), ang(triX.B, D5, triX.C, d(130)), ang(triX.C, O, triX.B, d(55)), ang(O, triX.B, triX.C, '?')],
              { ask: 'One side runs on past the stone, and the angle carved there is outside the triangle.', hint1: 'A straight line makes 180 degrees. Find the angle inside the triangle at the stone first.' })
          ]
        },
        {
          ask: 'Another triangle, on the other side. Look at which corners are carved this time.',
          hint1: function (v) { return 'The three angles still make ' + (v.words ? 'a half turn: two quarter turns.' : '180 degrees.') + ' Add up what is carved, and see what is left.'; },
          variants: [
            triangle(45, 45, true, true),
            triangle(60, 60, true),
            triangle(45, 35, true),
            (function () {
              var t = tri(70, 40, true);
              return V([90, 30, 10, 5], 0, [t.lantern], t.sides.concat([same(t.B, O), same(t.B, t.C), ang(t.B, O, t.C, d(40)), ang(O, t.B, t.C, '?')]),
                { ask: 'The two sides that meet at the stone are marked as the same length. The angles facing them are equal.', hint1: 'Take the carved 40 from 180. What is left is shared equally between the other two corners.' });
            })(),
            V([90, 30, 10, 5], 0, [{ at: QC[0], d: QC[1] }], [seg(O, QB), seg(QB, QD), seg(QD, QC), seg(QC, O), stone(QB), stone(QD),
              ang(QB, O, QD, d(100)), sq(QD, QB, QC), sq(QC, QD, O), ang(O, QB, QC, '?')],
              { ask: 'Four corners this time, and two of them are square. The angles of a four-sided shape add up to a full turn: 360 degrees.', hint1: 'A square corner is 90 degrees. Add the three angles you know, and take the sum from 360.' })
          ]
        }
      ],
      dreams: [[
        (function () { var t = tri(80, 40); return { text: 'Picture a triangle with corners of 40 and 60 degrees. The hatchling sits at the third corner.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, d(40)), ang(t.C, O, t.B, d(60)), ang(O, t.B, t.C, '?')]), lanterns: [[t.C, false]], head: 0 } }; })(),
        (function () { var t = tri(80, 40); return { text: 'The three corners of a triangle make 180 degrees together. Two of them are 40 + 60 = 100.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, d(40)), ang(t.C, O, t.B, d(60))]), lanterns: [[t.C, false]], head: 0 } }; })(),
        (function () { var t = tri(80, 40); return { text: '180 - 100 = 80. Turn 80 degrees, and the beam runs along the third side to the lantern.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, d(40)), ang(t.C, O, t.B, d(60))]), lanterns: [[t.C, true]], head: 80, sweep: [0, 80, d(80)], beam: t.C } }; })()
      ]],
      dreamsWords: [[
        (function () { var t = tri(45, 45); return { text: 'Picture a triangle with a square corner at the lantern, and a corner of half a quarter turn at the stone.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, HALFQ), sq(t.C, O, t.B), ang(O, t.B, t.C, '?')]), lanterns: [[t.C, false]], head: 0 } }; })(),
        (function () { var t = tri(45, 45); return { text: 'The three corners of a triangle make a half turn together: two quarter turns. One quarter and half a quarter are used.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, HALFQ), sq(t.C, O, t.B)]), lanterns: [[t.C, false]], head: 0 } }; })(),
        (function () { var t = tri(45, 45); return { text: 'Half a quarter turn is left. That is the turn, and the beam runs along the third side to the lantern.', ring: { marks: t.sides.concat([ang(t.B, O, t.C, HALFQ), sq(t.C, O, t.B)]), lanterns: [[t.C, true]], head: 45, sweep: [0, 45, HALFQ], beam: t.C } }; })()
      ]]
    },
    {
      id: 'ring5', kind: 'den', name: 'Mirror Pool', claws: 3,
      skill: 'Mirrors and equal angles',
      detail: 'A mirror sends light away at the same angle it came in, so it must face halfway between the light and where the light should go.',
      grade: 'Grades 4 to 8',
      beats: [
        {
          ask: '{name}\'s beam strikes the mirror stone and bounces straight back. Turn the mirror so that the light leaves for the lantern.',
          hint1: '{name} looks from the beam to the lantern and back. The mirror must face exactly halfway between them.',
          variants: [
            mirror([45], [[-45, 4.4]], true),
            mirror([30, 10, 5], [[-30, 4.6]]),
            mirror([30, 10, 5], [[-35, 4.6]]),
            mirrorPast([30, 10, 5], [[-40, 4.6]]),
            mirrorTri([30, 10, 5], [[35, 45, false]])
          ]
        },
        {
          ask: 'More lanterns. The mirror turns on from wherever it is facing now.',
          hint1: 'Halve the angle at the mirror to find where the mirror must face. Then work out how far that is from where it faces now.',
          variants: [
            mirror([45], [[45, 4.4]], true),
            mirror([30, 10, 5], [[50, 4.6], [20, 4.2]]),
            mirror([30, 10, 5], [[55, 4.4], [25, 4.4]]),
            mirrorPast([30, 10, 5], [[25, 4.4], [65, 3.2]]),
            mirrorTri([30, 10, 5], [[40, 60, true]])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a mirror with a beam coming in, and a lantern that the light must reach. The angle between the two paths is 80 degrees.', ring: { marks: [seg(O, M), seg(M, lit(40, 4.4), true), ang(M, O, lit(40, 4.4), d(80))], lanterns: [[lit(40, 4.4), false]], head: 0, mirror: 0 } },
        { text: 'A mirror sends light away at the same angle it came in. So it must face exactly halfway: half of 80 is 40.', ring: { marks: [seg(O, M), seg(M, lit(40, 4.4), true), ang(M, O, lit(40, 4.4), d(80))], lanterns: [[lit(40, 4.4), false]], head: 0, mirror: 0, half: 40 } },
        { text: 'Turn the mirror 40 degrees towards the lantern. In at 40, out at 40.', ring: { marks: [seg(O, M)], lanterns: [[lit(40, 4.4), true]], head: 0, mirror: 40, via: lit(40, 4.4), half: 40 } }
      ]],
      dreamsWords: [[
        { text: 'Picture a mirror with a beam coming in, and a lantern off to the left. The angle between the two paths is a quarter turn.', ring: { marks: [seg(O, M), seg(M, lit(45, 4.4), true), ang(M, O, lit(45, 4.4), QUARTER)], lanterns: [[lit(45, 4.4), false]], head: 0, mirror: 0 } },
        { text: 'A mirror sends light away at the same angle it came in. So it must face exactly halfway: half of a quarter turn.', ring: { marks: [seg(O, M), seg(M, lit(45, 4.4), true), ang(M, O, lit(45, 4.4), QUARTER)], lanterns: [[lit(45, 4.4), false]], head: 0, mirror: 0, half: 45 } },
        { text: 'Turn the mirror half a quarter turn towards the lantern, and the light bounces to it.', ring: { marks: [seg(O, M)], lanterns: [[lit(45, 4.4), true]], head: 0, mirror: 45, via: lit(45, 4.4), half: 45 } }
      ]]
    },
    {
      id: 'woodElder', kind: 'elder', name: 'The Great Ring', claws: 3,
      skill: 'Sharing a full turn',
      detail: 'A full turn is 360 degrees. Lanterns set evenly round a ring share it equally.',
      grade: 'Grades 4 to 7',
      beats: [
        {
          ask: function (v) { return 'The Great Ring has gone dark. Its lanterns stand evenly all the way round, with ' + (v.lanterns.length + 1) + ' equal gaps. Share one full turn between the gaps.'; },
          hint1: function (v) { return '{name} spins once, all the way round. A full turn is ' + (v.words ? 'four quarter turns' : '360 degrees') + ', shared equally between the gaps.'; },
          variants: [
            share(4, [90], true),
            share(6, [90, 30, 10]),
            share(9, [30, 10]),
            share(8, [30, 10, 5]),
            share(5, [60, 10, 2])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a ring with three equal gaps: the sun stone and two lanterns, set evenly all the way round.', ring: { marks: [{ k: 'round', label: d(360) }], lanterns: [[edge(120), false], [edge(240), false]], head: 0 } },
        { text: 'All the way round is 360 degrees. Shared between 3 equal gaps, each one is 360 ÷ 3 = 120.', ring: { marks: [], lanterns: [[edge(120), false], [edge(240), false]], head: 120, sweep: [0, 120, d(120)] } },
        { text: 'Turn 120 degrees, then 120 again. Every turn is the same.', ring: { marks: [], lanterns: [[edge(120), true], [edge(240), true]], head: 240, sweep: [120, 240, d(120)], beam: edge(240) } }
      ]],
      dreamsWords: [[
        { text: 'Picture a ring with two equal gaps: the sun stone, and one lantern straight across from it.', ring: { marks: [{ k: 'round', label: 'a full turn' }], lanterns: [[edge(180), false]], head: 0 } },
        { text: 'All the way round is a full turn. Shared between 2 equal gaps, each one is a half turn.', ring: { marks: [], lanterns: [[edge(180), false]], head: 180, sweep: [0, 180, 'a half turn'] } },
        { text: 'A half turn is two quarter turns. The beam lands on the lantern.', ring: { marks: [], lanterns: [[edge(180), true]], head: 180, beam: edge(180) } }
      ]]
    }
  ]);
  H.DENS.forEach(function (den) { if (den.isle == null) { den.isle = 2; den.power = 'beam'; } });
  H.densOn(2, 'den').forEach(function (den, i) { den.slot = i; });

  H.ISLE_TEXT.push({ name: 'Lantern Wood', power: 'Beam', line: 'Turns and angles, by the light of a beam', did: 'aimed' });
})(typeof window !== 'undefined' ? window : globalThis);
