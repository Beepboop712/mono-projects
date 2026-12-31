/* The math route: two isles, each with five dens and an Elder's causeway.

   Meadow Isle teaches fractions with the Split and Fuse power.
   Cinder Isle teaches whole numbers with the Forge power: equal groups, sharing,
   common factors, primes and common multiples.

   Every beat (one hole, or one set of holes) has five variants, one for each math level:
   level 1 is about an 8-year-old's math, level 5 about a 13-year-old's.
   The player picks a level to start from, and the game moves one level up or down from it
   by how the child did in the den before.

   A variant is { gaps, pieces, cuts, tick, unit }.
     unit   (optional) the size of a log or of a gem in metres for this variant, when the den's own is too big
   Split and Fuse:
     gaps   holes to fill, each [a, b] = a/b of a log
     pieces what lies on the work stone, each [n, d] = n parts of size 1/d
     cuts   the equal splits this den allows
     tick   (optional) how many parts dragon sight divides a log into, when it differs from b
   Forge:
     gaps   holes to fill, each [v, opts] = v gems long. opts: seg (only rows of this size fit),
            many (only a chain of two or more rows fits), hide (the number stays hidden until dragon sight)
     pieces crystal rows on the work stone, each [n, d] = n rows of d gems
     cuts   the equal cracks this den allows */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  function V(gaps, pieces, cuts, tick, unit) { return { gaps: gaps, pieces: pieces, cuts: cuts, tick: tick || 0, unit: unit || 0 }; }
  var LOG = [1, 1];

  H.LEVELS = 5;
  H.LEVEL_AGES = ['about age 8', 'about age 9', 'about age 10 to 11', 'about age 12', 'about age 13'];

  H.DENS = [
    {
      id: 'den1', kind: 'den', name: 'Halfway Crossing', claws: 1, unit: 4,
      skill: 'Equal parts',
      detail: 'A fraction such as 1/3 is one of three equal parts of a whole.',
      grade: 'Grade 3',
      beats: [
        {
          ask: 'The hole is smaller than the log. Tap the log, then choose how to split it.',
          hint1: '{name} looks from the hole to the log. How many pieces that size would make one whole log?',
          ticks: true, labels: false,
          variants: [V([[1, 2]], [LOG], [2, 3, 4]), V([[1, 2]], [LOG], [2, 3, 4]), V([[1, 2]], [LOG], [2, 3, 4]), V([[1, 6]], [LOG], [2, 3]), V([[1, 8]], [LOG], [2])]
        },
        {
          ask: 'Another hole, and this one is a different size. The numbers show how big.',
          hint1: '{name} looks from the hole to the log. How many pieces that size would make one whole log?',
          ticks: true, labels: true,
          variants: [V([[1, 4]], [LOG], [2, 3, 4]), V([[1, 3]], [LOG], [2, 3, 4]), V([[1, 5]], [LOG], [2, 3, 4, 5, 6]), V([[1, 10]], [LOG], [2, 5]), V([[1, 12]], [LOG], [2, 3])]
        }
      ],
      dreams: [[
        { text: 'Picture a different bridge. Its hole is 1/3 of a log.', rows: [['hole', [[1, 3]]], ['wood', [[1, 1]]]] },
        { text: 'Split the log into 3 equal parts. Each part is 1/3.', rows: [['hole', [[1, 3]]], ['wood', [[1, 3], [1, 3], [1, 3]]]] },
        { text: 'One of those parts fills the hole.', rows: [['fits', [[1, 3]]], ['left', [[1, 3], [1, 3]]]] }
      ]]
    },
    {
      id: 'den2', kind: 'den', name: 'Tally Bridge', claws: 1, unit: 4,
      skill: 'Counting parts',
      detail: 'A fraction such as 3/4 is three pieces, each one quarter of a whole.',
      grade: 'Grades 3 to 4',
      beats: [
        {
          ask: 'This hole is bigger. One small piece will not reach across.',
          hint1: '{name} taps the pieces with its tail. Small pieces can be fused into one longer plank.',
          ticks: true, labels: true,
          variants: [V([[2, 3]], [LOG], [2, 3, 4, 5, 6]), V([[3, 4]], [LOG], [2, 3, 4, 5, 6]), V([[5, 6]], [LOG], [2, 3, 4, 5, 6]), V([[7, 8]], [LOG], [2, 3, 4, 5, 6, 8]), V([[5, 12]], [LOG], [2, 3])]
        },
        {
          ask: 'Same idea, new numbers. No cut marks on the hole this time.',
          hint1: '{name} reads the number on the hole. The bottom number says how many parts to cut. The top number says how many to fuse.',
          ticks: false, labels: true,
          variants: [V([[3, 4]], [LOG], [2, 3, 4, 5, 6]), V([[3, 5]], [LOG], [2, 3, 4, 5, 6]), V([[5, 8]], [LOG], [2, 3, 4, 5, 6, 8]), V([[7, 10]], [LOG], [2, 5]), V([[7, 9]], [LOG], [3])]
        }
      ],
      dreams: [[
        { text: 'Picture a hole that is 2/5 of a log.', rows: [['hole', [[2, 5]]], ['wood', [[1, 1]]]] },
        { text: 'Split the log into 5 equal parts. Each part is 1/5.', rows: [['hole', [[2, 5]]], ['wood', [[1, 5], [1, 5], [1, 5], [1, 5], [1, 5]]]] },
        { text: 'Fuse 2 of them. Two fifths fills the hole.', rows: [['fits', [[1, 5], [1, 5]]], ['left', [[1, 5], [1, 5], [1, 5]]]] }
      ]]
    },
    {
      id: 'den3', kind: 'den', name: 'Twin Cuts', claws: 2, unit: 4,
      skill: 'Same length, different cuts',
      detail: 'Equivalent fractions: 2/4 is exactly as long as 1/2.',
      grade: 'Grade 4',
      beats: [
        {
          ask: 'The cutting stone here only knows one cut. Can it still fill the hole?',
          hint1: '{name} lines small pieces up along the hole. Different cuts can add up to the same length.',
          ticks: false, labels: true,
          variants: [V([[1, 2]], [LOG], [4], 4), V([[1, 2]], [LOG], [6], 6), V([[1, 2]], [LOG], [8], 8), V([[2, 3]], [LOG], [9], 9), V([[3, 5]], [LOG], [10], 10)]
        },
        {
          ask: 'One cut again, and a new hole.',
          hint1: '{name} lines small pieces up along the hole. Different cuts can add up to the same length.',
          ticks: false, labels: true,
          variants: [V([[1, 2]], [LOG], [6], 6), V([[2, 3]], [LOG], [6], 6), V([[3, 4]], [LOG], [8], 8), V([[3, 4]], [LOG], [12], 12), V([[5, 6]], [LOG], [12], 12)]
        }
      ],
      dreams: [[
        { text: 'Picture a hole that is 1/3 of a log, and a stone that only cuts into 6.', rows: [['hole', [[1, 3]]], ['wood', [[1, 1]]]] },
        { text: 'Split the log into 6. Each part is 1/6.', rows: [['hole', [[1, 3]]], ['wood', [[1, 6], [1, 6], [1, 6], [1, 6], [1, 6], [1, 6]]]] },
        { text: 'Fuse 2 sixths. 2/6 is exactly as long as 1/3.', rows: [['fits', [[1, 6], [1, 6]]], ['left', [[1, 6], [1, 6], [1, 6], [1, 6]]]] }
      ]]
    },
    {
      id: 'den4', kind: 'den', name: 'Long Reach', claws: 2, unit: 2.6,
      skill: 'More than one whole',
      detail: 'Mixed numbers: 1 1/4 logs is the same as five quarters, 5/4.',
      grade: 'Grade 4',
      beats: [
        {
          ask: 'This hole is longer than a whole log.',
          hint1: '{name} tries to fuse a whole log to a small piece. It will not stick: pieces only join when they are the same size.',
          ticks: false, labels: true,
          variants: [V([[3, 2]], [LOG, LOG], [2]), V([[5, 4]], [LOG, LOG], [2, 4]), V([[5, 3]], [LOG, LOG], [2, 3, 4, 6]), V([[7, 3]], [LOG, LOG, LOG], [3]), V([[9, 5]], [LOG, LOG], [5])]
        },
        {
          ask: 'Longer still.',
          hint1: '{name} counts on its claws. How many small pieces make the whole logs, and how many more for the extra bit?',
          ticks: false, labels: true,
          variants: [V([[5, 4]], [LOG, LOG], [2, 4]), V([[7, 4]], [LOG, LOG], [2, 4]), V([[9, 4]], [LOG, LOG, LOG], [2, 3, 4, 6]), V([[11, 6]], [LOG, LOG], [2, 3]), V([[13, 8]], [LOG, LOG], [2])]
        }
      ],
      dreams: [[
        { text: 'Picture a hole 1 1/3 logs long, and two logs.', rows: [['hole', [[4, 3]]], ['wood', [[1, 1], [1, 1]]]] },
        { text: 'A whole log will not fuse with a third. Split both logs into 3.', rows: [['hole', [[4, 3]]], ['wood', [[1, 3], [1, 3], [1, 3], [1, 3], [1, 3], [1, 3]]]] },
        { text: 'Fuse 4 thirds. 4/3 is the same length as 1 1/3.', rows: [['fits', [[1, 3], [1, 3], [1, 3], [1, 3]]], ['left', [[1, 3], [1, 3]]]] }
      ]]
    },
    {
      id: 'den5', kind: 'den', name: 'Mismatch Narrows', claws: 3, unit: 4,
      skill: 'Make them match',
      detail: 'Adding fractions with unlike denominators: 1/2 + 1/3 = 5/6.',
      grade: 'Grade 5',
      beats: [
        {
          ask: 'No whole logs here, only two odd pieces.',
          hint1: function (v) {
            var a = v.pieces[0][1], b = v.pieces[1][1];
            return '{name} sniffs both pieces. They are different sizes, so they will not fuse. ' +
              (a % b === 0 || b % a === 0 ? 'Could the big one be cut to match the small one?' : 'Could both be cut into the same smaller size?');
          },
          ticks: false, labels: true, rune: true,
          variants: [V([[3, 4]], [[1, 2], [1, 4]], [2, 3, 4]), V([[3, 4]], [[1, 2], [1, 4]], [2, 3, 4]), V([[2, 3]], [[1, 2], [1, 6]], [2, 3, 4], 6), V([[7, 10]], [[1, 2], [1, 5]], [2, 5]), V([[13, 15]], [[2, 3], [1, 5]], [3, 5])]
        },
        {
          ask: 'These two do not match at all.',
          hint1: '{name} sniffs both pieces. Neither fits inside the other. Could both be cut into the same smaller size?',
          ticks: false, labels: true, rune: true,
          variants: [V([[3, 8]], [[1, 4], [1, 8]], [2, 3, 4]), V([[5, 6]], [[1, 2], [1, 3]], [2, 3, 4]), V([[7, 12]], [[1, 3], [1, 4]], [2, 3, 4]), V([[11, 12]], [[2, 3], [1, 4]], [3, 4]), V([[19, 20]], [[3, 4], [1, 5]], [4, 5])]
        }
      ],
      dreams: [
        [
          { text: 'Picture two pieces, 1/3 and 1/6, and a hole that is 1/2.', rows: [['hole', [[1, 2]]], ['wood', [[1, 3], [1, 6]]]] },
          { text: 'They are different sizes, so they will not fuse. Split the third into 2. Now everything is sixths.', rows: [['hole', [[1, 2]]], ['wood', [[1, 6], [1, 6], [1, 6]]]] },
          { text: 'Fuse all 3 sixths. 3/6 is the same length as 1/2.', rows: [['fits', [[1, 6], [1, 6], [1, 6]]]] }
        ],
        [
          { text: 'Picture two pieces, 1/2 and 1/5, and a hole that is 7/10.', rows: [['hole', [[7, 10]]], ['wood', [[1, 2], [1, 5]]]] },
          { text: 'Split the half into 5 and the fifth into 2. Now every piece is a tenth.', rows: [['hole', [[7, 10]]], ['wood', [[1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10]]]] },
          { text: 'Fuse all 7 tenths.', rows: [['fits', [[1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10], [1, 10]]]] }
        ]
      ]
    },
    {
      id: 'elder', kind: 'elder', name: 'The Elder\'s Causeway', claws: 3, unit: 6,
      skill: 'One log, every hole',
      detail: 'Planning with equal parts: one whole log shared out between every hole.',
      grade: 'Grades 4 to 5',
      beats: [
        {
          ask: 'One ironwood log, and every hole must be filled. Plan before you cut.',
          hint1: '{name} counts the holes. Which cut would let one log fill them all?',
          ticks: false, labels: true,
          variants: [
            V([[1, 2], [1, 4], [1, 4]], [LOG], [2, 4]),
            V([[1, 2], [1, 3], [1, 6]], [LOG], [2, 3, 6]),
            V([[1, 2], [1, 4], [1, 6], [1, 12]], [LOG], [2, 3, 4, 6]),
            V([[1, 2], [3, 10], [1, 5]], [LOG], [2, 5]),
            V([[5, 12], [1, 3], [1, 4]], [LOG], [2, 3])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture one log and three holes: 1/2, 3/8 and 1/8.', rows: [['hole', [[1, 2]]], ['hole', [[3, 8]]], ['hole', [[1, 8]]], ['wood', [[1, 1]]]] },
        { text: 'Split the log into 8. Each part is 1/8.', rows: [['wood', [[1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8], [1, 8]]]] },
        { text: 'Fuse 4 eighths for the 1/2 hole and 3 eighths for the 3/8 hole. One eighth is left for the last.', rows: [['fits', [[1, 8], [1, 8], [1, 8], [1, 8]]], ['fits', [[1, 8], [1, 8], [1, 8]]], ['fits', [[1, 8]]]] }
      ]]
    }
  ];

  H.DENS.forEach(function (d, i) { d.isle = 0; d.slot = i; d.power = 'fuse'; });

  /* ---------- Cinder Isle: the Forge power ---------- */
  var X = '×', DIV = '÷';
  function rows(count, size) { var a = []; while (count--) a.push([1, size]); return a; }
  function hole(v, o) { return [v, o || {}]; }
  function same(count, v) { var a = []; while (count--) a.push(hole(v, { hide: true })); return a; }
  function twin(v, a, b) { return [hole(v, { seg: a, hide: true }), hole(v, { seg: b, hide: true })]; }
  function D(scale, frames) { frames.scale = scale; return frames; }      // a worked example drawn scale gems wide
  function segs(v) { return [v.gaps[0][1].seg, v.gaps[1][1].seg]; }
  function oneSize(v) { return v.pieces.every(function (p) { return p[1] === v.pieces[0][1]; }); }      // are all the rows the same length?
  function gems(v) { return v.pieces.reduce(function (s, p) { return s + p[0] * p[1]; }, 0); }

  H.DENS = H.DENS.concat([
    {
      id: 'forge1', kind: 'den', name: 'Glimmer Ford', claws: 1, unit: 0.26, sep: 0.7,
      skill: 'Rows of the same size',
      detail: 'Multiplication as equal groups: 3 rows of 4 make 3 ' + X + ' 4 = 12.',
      grade: 'Grade 3',
      beats: [
        {
          ask: 'The hole is longer than any one crystal row. Tap some rows, then forge them into a chain that fits.',
          hint1: '{name} lays rows end to end beside the hole. How many rows of that size reach across?',
          ticks: true, labels: true,
          rune: function (v) { return '? ' + X + ' ' + (oneSize(v) ? v.pieces[0][1] : '?') + ' = ' + v.gaps[0][0]; },
          variants: [V([hole(10)], rows(3, 5), []), V([hole(12)], rows(5, 3), []), V([hole(24)], rows(5, 6), []), V([hole(21)], rows(4, 7).concat(rows(3, 6)), []), V([hole(24)], rows(4, 8).concat(rows(3, 9)), [])]
        },
        {
          ask: 'A longer hole, with no gem marks on it. The number says how many gems long it is.',
          hint1: '{name} counts in jumps. Count in jumps the size of one row until you land on the number on the hole.',
          ticks: false, labels: true,
          rune: function (v) { return '? ' + X + ' ' + (oneSize(v) ? v.pieces[0][1] : '?') + ' = ' + v.gaps[0][0]; },
          variants: [V([hole(12)], rows(4, 4), []), V([hole(20)], rows(5, 5), []), V([hole(28)], rows(5, 7), []), V([hole(27)], rows(4, 9).concat(rows(3, 8)), []), V([hole(30)], rows(6, 6).concat(rows(3, 8)), [])]
        }
      ],
      dreams: [D(22, [
        { text: 'Picture a hole 15 gems long, and crystal rows of 5.', rows: [['hole', [[1, 15]]], ['wood', [[1, 5], [1, 5], [1, 5], [1, 5]]]] },
        { text: 'Count in fives: 5, 10, 15. Three rows reach exactly.', rows: [['hole', [[1, 15]]], ['wood', [[1, 5], [1, 5], [1, 5]]]] },
        { text: 'Forge the 3 rows into one chain. 3 ' + X + ' 5 = 15, so it fits.', rows: [['fits', [[1, 5], [1, 5], [1, 5]]], ['left', [[1, 5]]]] }
      ])]
    },
    {
      id: 'forge2', kind: 'den', name: 'Fair Share Falls', claws: 1, unit: 0.22, sep: 0.7,
      skill: 'Fair shares',
      detail: 'Division as sharing: 12 gems shared between 3 holes is 12 ' + DIV + ' 3 = 4 each.',
      grade: 'Grade 3',
      beats: [
        {
          ask: 'One long row, and holes that are all the same size. Crack the row so that every hole gets an equal share.',
          hint1: '{name} counts the holes, then looks at the row. Cracking it into that many equal rows gives one row for each hole.',
          ticks: false, labels: true,
          rune: function (v) { return gems(v) + ' ' + DIV + ' ' + v.gaps.length + ' = ?'; },
          variants: [V(same(2, 4), rows(1, 8), [2, 4]), V(same(3, 4), rows(1, 12), [2, 3, 4]), V(same(3, 6), rows(1, 18), [2, 3, 6]), V(same(3, 7), rows(1, 21), [3, 7]), V(same(4, 6), rows(1, 24), [2, 3, 4, 6], 0, 0.2)]
        },
        {
          ask: function (v) { return v.pieces.length > 1 ? 'Two rows this time, to share between all the holes.' : 'More holes to share between this time.'; },
          hint1: function (v) {
            return v.pieces.length > 1 ? '{name} counts every gem in both rows, then counts the holes. How many gems is that for each hole?'
              : '{name} counts the holes again. How many equal rows does the long row need to become?';
          },
          ticks: false, labels: true,
          rune: function (v) { return gems(v) + ' ' + DIV + ' ' + v.gaps.length + ' = ?'; },
          variants: [V(same(3, 4), rows(1, 12), [2, 3, 4]), V(same(4, 5), rows(1, 20), [2, 4, 5]), V(same(4, 7), rows(1, 28), [2, 4, 7]), V(same(3, 9), rows(1, 27), [3, 9]), V(same(4, 6), rows(2, 12), [2, 3, 4], 0, 0.2)]
        }
      ],
      dreams: [D(16, [
        { text: 'Picture one row of 15 gems, and 3 holes that are all the same size.', rows: [['hole', [[1, 5, '?'], [1, 5, '?'], [1, 5, '?']]], ['wood', [[1, 15]]]] },
        { text: 'Crack the row into 3 equal rows. 15 ' + DIV + ' 3 = 5, so each row has 5 gems.', rows: [['hole', [[1, 5, '?'], [1, 5, '?'], [1, 5, '?']]], ['wood', [[1, 5], [1, 5], [1, 5]]]] },
        { text: 'One row of 5 fills each hole.', rows: [['fits', [[1, 5]]], ['fits', [[1, 5]]], ['fits', [[1, 5]]]] }
      ])]
    },
    {
      id: 'forge3', kind: 'den', name: 'Common Ground', claws: 2, unit: 0.26, sep: 0.7,
      skill: 'A size that fits both',
      detail: 'Common factors: rows of 4 and a hole of 6 can both be built from rows of 2.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: 'These rows will not make this hole as they are: too short alone, too long together. Crack them into a smaller size that fits.',
          hint1: '{name} taps the hole, then a row. Which smaller row size goes into both numbers with nothing left over?',
          ticks: false, labels: true,
          variants: [V([hole(6)], rows(2, 4), [2]), V([hole(12)], rows(2, 8), [2, 4]), V([hole(18)], rows(2, 12), [2, 3, 4]), V([hole(20)], rows(2, 12), [2, 3, 4]), V([hole(24)], rows(2, 18), [2, 3])]
        },
        {
          ask: 'New numbers. Find a row size that goes into the rows and into the hole.',
          hint1: '{name} tries a crack in its head. A good crack leaves rows that count up exactly to the number on the hole.',
          ticks: false, labels: true,
          variants: [V([hole(9)], rows(2, 6), [2, 3]), V([hole(20)], rows(3, 8), [2, 4]), V([hole(30)], rows(3, 12), [2, 3, 4]), V([hole(27)], rows(2, 18), [2, 3]), V([hole(28)], rows(2, 20), [2, 5])]
        }
      ],
      dreams: [D(15, [
        { text: 'Picture a hole 10 gems long, and two rows of 6. One row is too short. Both together are too long.', rows: [['hole', [[1, 10]]], ['wood', [[1, 6], [1, 6]]]] },
        { text: 'Crack each 6 into 3 rows of 2. Rows of 2 go into 6, and they go into 10.', rows: [['hole', [[1, 10]]], ['wood', [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2], [1, 2]]]] },
        { text: 'Forge 5 rows of 2. 5 ' + X + ' 2 = 10, so the chain fits.', rows: [['fits', [[1, 2], [1, 2], [1, 2], [1, 2], [1, 2]]], ['left', [[1, 2]]]] }
      ])]
    },
    {
      id: 'forge4', kind: 'den', name: 'The Unbreakables', claws: 2, unit: 0.22, sep: 0.7,
      skill: 'Unbreakable numbers',
      detail: 'Prime numbers such as 7 cannot be cracked into equal rows. Composite numbers such as 6 can: 6 = 2 ' + X + ' 3.',
      grade: 'Grade 4',
      beats: [
        {
          ask: 'Two crystal rows. One hole only takes a chain of equal rows, so one row must be cracked and forged again. But one of these rows is unbreakable. Which?',
          hint1: '{name} tries each crack on a row. If every crack leaves gems over, that row is unbreakable: it belongs in the plain hole.',
          ticks: false, labels: true,
          variants: [
            V([hole(6, { many: true }), hole(5)], [[1, 6], [1, 5]], [2, 3]),
            V([hole(9, { many: true }), hole(7)], [[1, 9], [1, 7]], [2, 3, 5]),
            V([hole(15, { many: true }), hole(7)], [[1, 15], [1, 7]], [2, 3, 5]),
            V([hole(25, { many: true }), hole(11)], [[1, 25], [1, 11]], [2, 3, 5], 0, 0.18),
            V([hole(26, { many: true }), hole(17)], [[1, 26], [1, 17]], [2, 3, 5, 7], 0, 0.14)
          ]
        },
        {
          ask: 'Two more rows. Which one cracks, and which one is unbreakable?',
          hint1: '{name} thinks about times tables. A number that turns up in the 2s, 3s, 5s or 7s can be cracked. A number in none of them cannot.',
          ticks: false, labels: true,
          variants: [
            V([hole(10, { many: true }), hole(7)], [[1, 10], [1, 7]], [2, 3, 5]),
            V([hole(14, { many: true }), hole(11)], [[1, 14], [1, 11]], [2, 3, 5, 7]),
            V([hole(21, { many: true }), hole(11)], [[1, 21], [1, 11]], [2, 3, 5, 7]),
            V([hole(22, { many: true }), hole(13)], [[1, 22], [1, 13]], [2, 3, 5, 7], 0, 0.18),
            V([hole(27, { many: true }), hole(19)], [[1, 27], [1, 19]], [2, 3, 5, 7], 0, 0.14)
          ]
        }
      ],
      dreams: [D(14, [
        { text: 'Picture a row of 8 and a row of 5. One hole only takes a chain of equal rows.', rows: [['hole', [[1, 8, '8 in rows']]], ['hole', [[1, 5]]], ['wood', [[1, 8], [1, 5]]]] },
        { text: 'Try to crack the 5 into 2 equal rows: 2 and 2, with 1 gem left over. Into 3: gems left over again. 5 is unbreakable. It is a prime number.', rows: [['wood', [[1, 5]]], ['try', [[1, 2], [1, 2], [1, 1, 'over']]]] },
        { text: 'The 8 cracks into 2 rows of 4. Forge them back into a chain: 2 ' + X + ' 4 = 8. The chain fills one hole and the unbreakable 5 fills the other.', rows: [['fits', [[1, 4], [1, 4]]], ['fits', [[1, 5]]]] }
      ])]
    },
    {
      id: 'forge5', kind: 'den', name: 'Meeting Point', claws: 3, unit: 0.2, sep: 0.7,
      skill: 'Meeting numbers',
      detail: 'Common multiples: counting in 2s and counting in 3s first meet at 6.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: function (v) { var s = segs(v); return 'Twin holes, exactly the same length. One only takes rows of ' + s[0] + ', the other only rows of ' + s[1] + '. What length can both kinds of row make?'; },
          hint1: function (v) { var s = segs(v); return '{name} counts in ' + s[0] + 's, then in ' + s[1] + 's. The first number that turns up in both counts is the length of the holes.'; },
          ticks: false, labels: true,
          rune: function (v) { var s = segs(v); return '? ' + X + ' ' + s[0] + ' = ? ' + X + ' ' + s[1]; },
          variants: [
            V(twin(6, 2, 3), rows(4, 2).concat(rows(3, 3)), []),
            V(twin(12, 3, 4), rows(5, 3).concat(rows(4, 4)), []),
            V(twin(12, 4, 6), rows(4, 4).concat(rows(3, 6)), []),
            V(twin(20, 4, 10), rows(6, 4).concat(rows(3, 10)), [], 0, 0.14),
            V(twin(24, 8, 12), rows(4, 8).concat(rows(3, 12)), [], 0, 0.11)
          ]
        },
        {
          ask: function (v) { var s = segs(v); return 'Twin holes again. This time the rows are ' + s[0] + 's and ' + s[1] + 's.'; },
          hint1: function (v) { var s = segs(v); return '{name} counts in ' + s[0] + 's, then in ' + s[1] + 's. Where do the two counts first meet?'; },
          ticks: false, labels: true,
          rune: function (v) { var s = segs(v); return '? ' + X + ' ' + s[0] + ' = ? ' + X + ' ' + s[1]; },
          variants: [
            V(twin(10, 2, 5), rows(6, 2).concat(rows(3, 5)), []),
            V(twin(15, 3, 5), rows(6, 3).concat(rows(4, 5)), []),
            V(twin(18, 6, 9), rows(4, 6).concat(rows(3, 9)), []),
            V(twin(24, 6, 8), rows(5, 6).concat(rows(4, 8)), [], 0, 0.14),
            V(twin(30, 6, 10), rows(6, 6).concat(rows(4, 10)), [], 0, 0.11)
          ]
        }
      ],
      dreams: [D(22, [
        { text: 'Picture twin holes of the same length. One only takes rows of 4, the other only rows of 10.', rows: [['hole', [[1, 20, '? in 4s']]], ['hole', [[1, 20, '? in 10s']]]] },
        { text: 'Count in 4s: 4, 8, 12, 16, 20. Count in 10s: 10, 20. Both counts meet at 20.', rows: [['wood', [[1, 4], [1, 4], [1, 4], [1, 4], [1, 4]]], ['wood', [[1, 10], [1, 10]]]] },
        { text: 'Forge 5 rows of 4, and forge 2 rows of 10. Both chains are 20 gems long.', rows: [['fits', [[1, 4], [1, 4], [1, 4], [1, 4], [1, 4]]], ['fits', [[1, 10], [1, 10]]]] }
      ])]
    },
    {
      id: 'forgeElder', kind: 'elder', name: 'The Forge Elder\'s Causeway', claws: 3, unit: 0.22,
      skill: 'Plan with factors',
      detail: 'Planning with factors: crack the crystal so that every hole is filled and nothing is wasted.',
      grade: 'Grades 4 to 5',
      beats: [
        {
          ask: function (v) { return (v.pieces.length > 1 ? 'Two great crystal rows' : 'One great crystal row') + ', and every hole must be filled. Plan before you crack.'; },
          hint1: '{name} reads every hole. Which row size goes into all of those numbers?',
          ticks: false, labels: true,
          variants: [
            V([hole(12), hole(8), hole(4)], rows(1, 24), [2, 3, 4, 6]),
            V([hole(18), hole(12), hole(6)], rows(1, 36), [2, 3, 4, 6]),
            V([hole(30), hole(18), hole(12)], [[1, 36], [1, 24]], [2, 3, 4, 6]),
            V([hole(24), hole(16), hole(8)], [[1, 36], [1, 12]], [2, 3, 4, 6]),
            V([hole(28), hole(20), hole(12)], [[1, 36], [1, 24]], [2, 3, 4, 6])
          ]
        }
      ],
      dreams: [D(34, [
        { text: 'Picture one row of 30 gems and three holes: 15, 10 and 5.', rows: [['hole', [[1, 15]]], ['hole', [[1, 10]]], ['hole', [[1, 5]]], ['wood', [[1, 30]]]] },
        { text: 'Rows of 5 go into 15, into 10 and into 5. Crack the row into 6 rows of 5.', rows: [['wood', [[1, 5], [1, 5], [1, 5], [1, 5], [1, 5], [1, 5]]]] },
        { text: 'Forge 3 rows for the 15 hole and 2 rows for the 10 hole. One row is left for the last hole.', rows: [['fits', [[1, 5], [1, 5], [1, 5]]], ['fits', [[1, 5], [1, 5]]], ['fits', [[1, 5]]]] }
      ])]
    }
  ]);
  H.DENS.forEach(function (d, i) { if (d.isle == null) { d.isle = 1; d.slot = i - 6; d.power = 'forge'; } });

  /* What each isle teaches, for the journal. */
  H.ISLE_TEXT = [
    { name: 'Meadow Isle', power: 'Split and Fuse', line: 'Fractions as lengths of a log', did: 'cut and joined' },
    { name: 'Cinder Isle', power: 'Forge', line: 'Whole numbers as rows of crystal gems', did: 'forged' }
  ];
  H.densOn = function (isle, kind) {
    return H.DENS.filter(function (d) { return d.isle === isle && (!kind || d.kind === kind); });
  };

  H.denById = function (id) {
    for (var i = 0; i < H.DENS.length; i++) if (H.DENS[i].id === id) return H.DENS[i];
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
