/* The math route through Patchwork Downs: five fields and the Great Field, for the Sow power.

   Patchwork Downs teaches area and perimeter. Every field asks the same thing in a new way: from the post, set
   out a rectangle of beds, so far across and so far up, and sow it. What changes from field to field is what is
   known: a plot that is marked, the beds and one side, the fence, the beds and the fence together, or a plot
   with a bend in it that no single rectangle can cover.

   As on the other isles, every beat has five variants, one for each math level, and here the levels bring new
   ideas as well as bigger numbers:
     level 1  sides of 6 beds at most, in a field 6 by 6 with its bed lines drawn, so that every bed and every
              length of fence can be counted. The tiles are 1, 2 and 5.
     level 2  sides up to 12, in a field 12 by 12 with no bed lines: marked plots carry numbers on their sides,
              and a side that is missing has to be worked out by sharing or taking away. The tiles gain a 10.
     level 3  a fence with a condition (one side so much longer than the other, a square), plots with a bend
              whose sides have lost two of their numbers, and a fence that has no square of whole beds.
     level 4  half beds (a side of 2½, from a tile of ½), and plots that run up towards the 144 beds of a whole
              field. The tiles are ½, 1, 2 and 5.
     level 5  plots with three corners, which hold half the beds of their rectangle, and plots found by taking
              a piece away: a pond inside a plot, sown whole first and then taken out again.
   The shape of a variant is set out in plot.js. The checks in test/check_downs.js solve every one, and see
   that each field's numbers force what it is there to teach. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var X = '×';
  var TILES = [[1, 2, 5], [1, 2, 5, 10], [1, 2, 5, 10], [0.5, 1, 2, 5], [0.5, 1, 2, 5]];
  var WORD = ['no', 'one', 'two', 'three'];

  /* A variant at math level 1 to 5: the field and the tiles that go with the level, and whatever the problem adds. */
  function V(level, what, more) {
    var v = { field: level === 1 ? [6, 6] : [12, 12], tiles: TILES[level - 1] }, k;
    if (level === 1) v.grid = true;
    for (k in what) v[k] = what[k];
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* A marked plot made of these rectangles, with a number on each of the sides listed (see H.plotSides). */
  function marked(level, rects, show, more) { return V(level, { plot: rects, show: show }, more); }
  /* A plain plot that is told in words and not drawn: so many beds across, so many rows up. */
  function told(level, w, h, more) { return V(level, { plot: [[0, 0, w, h]], show: [], hide: true }, more); }
  /* A picture of a field for a worked example.
       size   [across, up]: how much field to draw      lines  its bed lines are drawn
       mark   the rectangles of a marked plot           show   which of its sides are numbered, as in a variant
       edge   a side that is laid out: { w } or { h }   out    [x, y, across, up]: the outline as it stands
       sown   the rectangles that are green             tri    true where the plot has three corners
       pond   [x, y, across, up]                        dry    true once the pond has been taken away
       note   a sum to write under the picture */
  function F(size, more) {
    var f = { size: size, lines: true }, k;
    if (more) for (k in more) f[k] = more[k];
    return f;
  }
  /* Numbers and beds as they are written. The rules are looked up when the words are wanted, so this file needs
     only dens.js before it, like the other isles' files. */
  function n(x) { return H.plotNum(x); }
  function beds(x) { return H.plotBeds(x); }
  function rows(h) { return h === 1 ? '1 row' : n(h) + ' rows'; }
  function half(v) { return v.tiles.indexOf(0.5) >= 0; }           // is half a bed on offer?
  function side(v) { return v.set.w != null ? v.set.w : v.set.h; } // the length of the side that is laid out
  function across(v) { return v.set.w != null; }                    // is it the side across?
  function laid(v) { return (across(v) ? 'it is ' + beds(side(v)) + ' across' : 'it goes ' + beds(side(v)) + ' up') + ': that side is laid out.'; }
  function fenceOf(w, h) { return 2 * (w + h); }

  /* ---------- the hatchling's hints, where more than one beat shares them ---------- */
  var DOUBLE = 'A plot with three corners is half of a rectangle. {name} doubles the beds first, to find what the whole rectangle holds.';
  var FACING = '{name} lays fence along the side that is set, and along the side facing it. They are the same length. What is left is for the other two.';
  var LISTS = '{name} lists the ways to lay out ';

  /* ---------- a plot with a bend: what is asked, and the hint ---------- */
  function bentAsk(lead) {
    return function (v) {
      var pieces = H.plotFewest(v.plot), lost = H.plotSides(v).filter(function (s) { return !s.text; }).length;
      var bend = pieces > 2 ? 'This plot has two bends in it' : 'This plot has a bend in it';
      if (v.take) return lead + 'A pond lies inside this plot. Sow the whole rectangle first, pond and all. Then set a rectangle on the pond, from its own corner, and take it away.';
      if (v.grid) return lead + bend + ', so one rectangle cannot cover it. Sow it in ' + WORD[pieces] + ' rectangles. When one is sown, the post moves to the next corner.';
      if (!lost) return lead + bend + ', and every side is numbered. Cut it into ' + WORD[pieces] + ' rectangles in your head, then sow them one after another.';
      return lead + bend + ', and ' + (lost === 1 ? 'one of its sides has lost its number' : WORD[lost] + ' of its sides have lost their numbers') + '. Work out the sides you need, then sow it in ' + WORD[pieces] + ' rectangles.';
    };
  }
  function bentHint(v) {
    var pieces = H.plotFewest(v.plot), lost = H.plotSides(v).some(function (s) { return !s.text; });
    if (v.take) return '{name} thinks of the plot before the pond was dug: one whole rectangle. The beds that are left are the whole, less the pond.';
    if (lost && !v.grid) return '{name} looks at sides that face each other. A long side is as long as the short sides facing it, put together.';
    return pieces > 2 ? '{name} looks for straight cuts that leave three rectangles, and starts with the lowest one.' : '{name} looks for one straight cut that leaves two rectangles: across the plot, or up it.';
  }
  function bentRune(v) { return v.take ? 'beds = ? − ?' : (H.plotFewest(v.plot) > 2 ? 'beds = ? + ? + ?' : 'beds = ? + ?'); }

  /* ---------- worked examples for the plots that only level 5 meets ---------- */
  var CORNERS_1 = [
    { text: 'Picture a plot with three corners. Its square corner is at the post: 4 beds along the bottom, and 2 up the side.', field: F([5, 3], { mark: [[0, 0, 4, 2]], show: [0, 2], tri: true }) },
    { text: 'Set 4 across and 2 up. The outline is a rectangle cut from corner to corner, and the plot is the half by the post.', field: F([5, 3], { mark: [[0, 0, 4, 2]], show: [0, 2], out: [0, 0, 4, 2], tri: true }) },
    { text: 'The whole rectangle would hold 4 ' + X + ' 2 = 8 beds. The plot is half of it: 4 beds.', field: F([5, 3], { sown: [[0, 0, 4, 2]], tri: true, note: '8 ÷ 2 = 4' }) }
  ];
  var CORNERS_2 = [
    { text: 'Picture a plot with three corners that must hold 6 beds. It runs 4 beds along the bottom.', field: F([5, 4], { edge: { w: 4 }, tri: true, note: '6 beds' }) },
    { text: 'A plot with three corners is half of a rectangle. So the whole rectangle holds twice 6: 12 beds.', field: F([5, 4], { edge: { w: 4 }, tri: true, note: '2 ' + X + ' 6 = 12' }) },
    { text: '12 beds in rows of 4 make 3 rows. Sow 4 across and 3 up: half of 4 ' + X + ' 3 is 6.', field: F([5, 4], { sown: [[0, 0, 4, 3]], tri: true, note: '12 ÷ 4 = 3' }) }
  ];
  var POND = [
    { text: 'Picture a plot 5 across and 4 up, with a pond inside it: 2 across and 1 up.', field: F([6, 5], { mark: [[0, 0, 5, 4]], show: [0, 3], pond: [2, 1, 2, 1] }) },
    { text: 'Sow the whole rectangle first, pond and all: 5 ' + X + ' 4 = 20 beds.', field: F([6, 5], { sown: [[0, 0, 5, 4]], pond: [2, 1, 2, 1], note: '5 ' + X + ' 4 = 20' }) },
    { text: 'Now take the pond away: 2 ' + X + ' 1 = 2 beds. 20 − 2 = 18 beds are sown.', field: F([6, 5], { sown: [[0, 0, 5, 4]], pond: [2, 1, 2, 1], dry: true, note: '20 − 2 = 18' }) }
  ];

  var DOWNS = [
    {
      id: 'sow1', kind: 'den', name: 'Bean Row Field', isle: 7, slot: 0, power: 'sow', claws: 1,
      skill: 'Rows of beds',
      detail: 'The area of a plot is how many beds it holds. 3 rows of 4 beds make 3 ' + X + ' 4 = 12 beds.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: function (v) {
            if (v.tri) return 'This plot has three corners, and its square corner is at the post. Cover it: add up how far across and how far up its straight sides go. Then sow.';
            return (v.grid ? 'A plot is marked in the field.' : 'A plot is marked, with a number on two of its sides.') + ' From the post, add up how far across it goes and how far up, until your rectangle covers it exactly. Then sow.';
          },
          hint1: function (v) {
            if (v.tri) return '{name} sees half of a rectangle. The whole rectangle goes as far across and as far up as the two straight sides.';
            return v.grid ? '{name} counts the beds along the bottom of the plot, then the rows going up its side.' : '{name} reads the number along the bottom for how far across, and the number up the side for how far up.';
          },
          rune: function (v) {
            var r = v.plot[0];
            return v.tri ? '½ ' + X + ' ' + n(r[2]) + ' ' + X + ' ' + n(r[3]) + ' = ?' : (v.grid ? 'rows ' + X + ' beds in a row = ?' : n(r[3]) + ' ' + X + ' ' + n(r[2]) + ' = ?');
          },
          variants: [
            marked(1, [[0, 0, 4, 3]], []),
            marked(2, [[0, 0, 7, 4]], [0, 3]),
            marked(3, [[0, 0, 9, 6]], [0, 3]),
            marked(4, [[0, 0, 6, 2.5]], [0, 3]),
            marked(5, [[0, 0, 8, 6]], [0, 2], { tri: true, dream: CORNERS_1 })
          ]
        },
        {
          ask: function (v) {
            var r = v.plot[0];
            if (v.tri) return 'Nothing is marked this time. Sow a plot with three corners and its square corner at the post: ' + beds(r[2]) + ' along the bottom, and ' + n(r[3]) + ' up the side.';
            return 'Nothing is marked this time. Sow a plot of ' + rows(r[3]) + ', with ' + beds(r[2]) + ' in each row.';
          },
          hint1: function (v) {
            return v.tri ? '{name} pictures the whole rectangle first. The plot is the half of it that keeps the post.'
              : '{name} thinks it over. The beds in one row say how far across. The number of rows says how far up.';
          },
          rune: function (v) {
            var r = v.plot[0];
            return (v.tri ? '½ ' + X + ' ' : '') + n(r[3]) + ' ' + X + ' ' + n(r[2]) + ' = ?';
          },
          variants: [
            told(1, 3, 5),
            told(2, 12, 3),
            told(3, 11, 7),
            told(4, 7.5, 4),
            told(5, 10, 5, { tri: true, dream: CORNERS_1 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another field. A plot is marked in it: 5 beds across, and 2 rows up.', field: F([6, 4], { mark: [[0, 0, 5, 2]] }) },
        { text: 'Add up 5 for across and 2 for up. Now the outline lies right along the edge of the plot.', field: F([6, 4], { mark: [[0, 0, 5, 2]], out: [0, 0, 5, 2] }) },
        { text: 'Sow it. 2 rows of 5 beds: 2 ' + X + ' 5 = 10. The plot holds 10 beds.', field: F([6, 4], { sown: [[0, 0, 5, 2]], note: '2 ' + X + ' 5 = 10' }) }
      ], [
        { text: 'Picture a plot told in words: 4 rows, with 2 beds in each row. Nothing is marked.', field: F([6, 5]) },
        { text: 'The beds in one row say how far across: 2. The number of rows says how far up: 4.', field: F([6, 5], { out: [0, 0, 2, 4] }) },
        { text: 'Sow it. 4 rows of 2 beds: 4 ' + X + ' 2 = 8 beds.', field: F([6, 5], { sown: [[0, 0, 2, 4]], note: '4 ' + X + ' 2 = 8' }) }
      ]]
    },
    {
      id: 'sow2', kind: 'den', name: 'Far Side Field', isle: 7, slot: 1, power: 'sow', claws: 1,
      skill: 'The missing side',
      detail: 'When the beds and one side are known, share to find the other side: 24 beds in rows of 6 make 24 ÷ 6 = 4 rows.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: function (v) {
            if (v.tri) return 'A plot with three corners must hold ' + beds(v.area) + '. It runs ' + beds(v.set.w) + ' along the bottom: that side is laid out. How far up the side must it go?';
            return 'This plot must hold ' + beds(v.area) + '. It is ' + beds(v.set.w) + ' across: that side is laid out. How many rows must it have? Add up how far up, then sow.';
          },
          hint1: function (v) { return v.tri ? DOUBLE : '{name} counts in rows of ' + n(v.set.w) + '. How many rows does it take to hold ' + beds(v.area) + '?'; },
          rune: function (v) { return (v.tri ? '½ ' + X + ' ' : '') + n(v.set.w) + ' ' + X + ' ? = ' + n(v.area); },
          variants: [
            V(1, { area: 12, set: { w: 3 } }),
            V(2, { area: 42, set: { w: 6 } }),
            V(3, { area: 84, set: { w: 12 } }),
            V(4, { area: 20, set: { w: 8 } }),
            V(5, { area: 27, set: { w: 9 }, tri: true, dream: CORNERS_2 })
          ]
        },
        {
          ask: function (v) {
            if (v.tri) return 'This plot with three corners must hold ' + beds(v.area) + '. It goes ' + beds(v.set.h) + ' up the side: that side is laid out. How far along the bottom must it run?';
            return 'This plot must hold ' + beds(v.area) + ' in ' + rows(v.set.h) + ': how far up is laid out. How many beds must each row have? Add up how far across, then sow.';
          },
          hint1: function (v) { return v.tri ? DOUBLE : '{name} shares ' + beds(v.area) + ' between ' + rows(v.set.h) + '. How many is that in each row?'; },
          rune: function (v) { return (v.tri ? '½ ' + X + ' ' : '') + '? ' + X + ' ' + n(v.set.h) + ' = ' + n(v.area); },
          variants: [
            V(1, { area: 10, set: { h: 2 } }),
            V(2, { area: 45, set: { h: 5 } }),
            V(3, { area: 88, set: { h: 8 } }),
            V(4, { area: 132, set: { h: 12 } }),
            V(5, { area: 35, set: { h: 7 }, tri: true, dream: CORNERS_2 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a plot that must hold 15 beds. It is 5 beds across: that side is laid out.', field: F([6, 5], { edge: { w: 5 }, note: '5 ' + X + ' ? = 15' }) },
        { text: 'Count in fives, one row at a time: 5, 10, 15. That is 3 rows.', field: F([6, 5], { edge: { w: 5 }, out: [0, 0, 5, 3] }) },
        { text: 'Sow it. 3 rows of 5 beds hold 15: 15 ÷ 5 = 3.', field: F([6, 5], { sown: [[0, 0, 5, 3]], note: '15 ÷ 5 = 3' }) }
      ], [
        { text: 'Picture a plot that must hold 8 beds in 2 rows: how far up is laid out.', field: F([6, 4], { edge: { h: 2 }, note: '? ' + X + ' 2 = 8' }) },
        { text: 'Share 8 beds between 2 rows: 4 beds in each row. So the plot is 4 beds across.', field: F([6, 4], { edge: { h: 2 }, out: [0, 0, 4, 2] }) },
        { text: 'Sow it. 2 rows of 4 beds hold 8: 8 ÷ 2 = 4.', field: F([6, 4], { sown: [[0, 0, 4, 2]], note: '8 ÷ 2 = 4' }) }
      ]]
    },
    {
      id: 'sow3', kind: 'den', name: 'Fence Post Field', isle: 7, slot: 2, power: 'sow', claws: 2,
      skill: 'All the way round',
      detail: 'The fence round a plot is its perimeter: across, up, across and up again. A plot 5 by 3 takes 5 + 3 + 5 + 3 = 16.',
      grade: 'Grades 3 to 7',
      beats: [
        {
          ask: function (v) {
            var lead = 'This fence is ' + n(v.fence) + ' beds long. ';
            if (v.rule === 'square') return lead + 'It must go all the way round a square plot, with none left over. Sow the square.';
            if (v.rule && v.rule.longer != null) return lead + 'It goes all the way round a plot that has one side ' + beds(v.rule.longer) + ' longer than the other. Sow that plot.';
            if (v.rule) return lead + 'It goes all the way round a plot that has one side ' + n(v.rule.times) + ' times as long as the other. Sow that plot.';
            return lead + 'It must go all the way round a plot, with none left over. Sow a plot that it fits. You choose the shape.';
          },
          hint1: function (v) {
            if (v.rule === 'square') return '{name} walks round a square: four sides, all the same. The fence is shared equally between the four.';
            if (v.rule && v.rule.longer != null) return '{name} halves the fence first: that is one side across and one side up together. Then it looks for two lengths that far apart.';
            if (v.rule) return '{name} counts in short sides. One long side is ' + n(v.rule.times) + ' short ones, so round the whole plot there are ' + (2 * v.rule.times + 2) + ' short sides.';
            return '{name} walks all the way round a plot: across, up, back across, and down again. Across and up together use half the fence.';
          },
          rune: function (v) { return (v.rule === 'square' ? '4 ' + X + ' ?' : (v.rule ? '2 ' + X + ' (? + ?)' : '? + ? + ? + ?')) + ' = ' + n(v.fence); },
          variants: [
            V(1, { fence: 10 }),
            V(2, { fence: 30 }),
            V(3, { fence: 28, rule: { longer: 2 } }),
            V(4, { fence: 22, rule: 'square' }),
            V(5, { fence: 32, rule: { times: 3 } })
          ]
        },
        {
          ask: function (v) {
            return 'This fence is ' + n(v.fence) + ' beds long. ' + (across(v) ? 'The plot is ' + beds(side(v)) + ' across' : 'The plot goes ' + beds(side(v)) + ' up') +
              ': that side is laid out. How far ' + (across(v) ? 'up' : 'across') + ' must it go for the fence to fit all the way round?';
          },
          hint1: FACING,
          rune: function (v) { return (across(v) ? n(side(v)) + ' + ? + ' + n(side(v)) + ' + ?' : '? + ' + n(side(v)) + ' + ? + ' + n(side(v))) + ' = ' + n(v.fence); },
          variants: [
            V(1, { fence: 16, set: { w: 5 } }),
            V(2, { fence: 34, set: { w: 11 } }),
            V(3, { fence: 36, set: { h: 7 } }),
            V(4, { fence: 25, set: { w: 8 } }),
            V(5, { fence: 31, set: { h: 6 } })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a fence 8 beds long. It must go all the way round a plot, with none left over.', field: F([5, 4], { note: 'fence 8' }) },
        { text: 'Try 3 across and 1 up. Walk round it: 3 + 1 + 3 + 1 = 8. The fence fits.', field: F([5, 4], { out: [0, 0, 3, 1], note: '3 + 1 + 3 + 1 = 8' }) },
        { text: 'Sow it. Across and up together are 4, which is half the fence. A plot 2 by 2 would fit it too.', field: F([5, 4], { sown: [[0, 0, 3, 1]], note: '3 + 1 = 4' }) }
      ], [
        { text: 'Picture a fence 12 beds long, and a plot 4 beds across: that side is laid out.', field: F([6, 4], { edge: { w: 4 }, note: '4 + ? + 4 + ? = 12' }) },
        { text: 'The bottom and the top take 4 each, which is 8. That leaves 12 − 8 = 4 beds of fence for the two sides.', field: F([6, 4], { edge: { w: 4 }, note: '12 − 8 = 4' }) },
        { text: 'Half of 4 is 2, so the plot goes 2 beds up. Check it: 4 + 2 + 4 + 2 = 12.', field: F([6, 4], { sown: [[0, 0, 4, 2]], note: '4 + 2 + 4 + 2 = 12' }) }
      ]]
    },
    {
      id: 'sow4', kind: 'den', name: 'Twin Plot Field', isle: 7, slot: 3, power: 'sow', claws: 2,
      skill: 'Same beds, different fences',
      detail: 'Plots that hold the same beds can take different fences, and one fence can go round plots of different sizes. The squarest holds the most.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: function (v) {
            var was = fenceOf(v.ref[0], v.ref[1]);
            return 'A plot ' + n(v.ref[0]) + ' across and ' + n(v.ref[1]) + ' up holds ' + beds(v.area) + ', and its fence is ' + n(was) + ' beds long. Sow another plot of ' + beds(v.area) +
              ', with a fence of ' + (v.fence < was ? 'only ' : '') + n(v.fence) + '.';
          },
          hint1: function (v) { return LISTS + beds(v.area) + ' in equal rows, then walks round each one to see how much fence it takes.' + (half(v) ? ' A side may end in half a bed.' : ''); },
          rune: function (v) { return '? ' + X + ' ? = ' + n(v.area) + ', fence ' + n(v.fence); },
          variants: [
            V(1, { area: 12, fence: 14, ref: [6, 2] }),
            V(2, { area: 36, fence: 30, ref: [6, 6] }),
            V(3, { area: 48, fence: 28, ref: [12, 4] }),
            V(4, { area: 30, fence: 29, ref: [6, 5] }),
            V(5, { area: 60, fence: 31, ref: [10, 6] })
          ]
        },
        {
          ask: function (v) {
            if (v.field[1] < v.field[0]) return 'This field is long and low: only ' + beds(v.field[1]) + ' up. The fence is ' + n(v.fence) + ' beds long. Sow the plot that holds the most beds inside that fence.';
            return 'This fence is ' + n(v.fence) + ' beds long. Many plots fit inside it, and they do not all hold the same. Sow the plot that holds the most beds.';
          },
          hint1: function (v) {
            if (v.field[1] < v.field[0]) return '{name} tries a long thin plot, then a fatter one. The wall stops a plot from growing up, so which is the fattest that still fits?';
            return '{name} tries a long thin plot, then a fatter one, and counts the beds in each. Which way do the beds grow?' + (half(v) ? ' A side may end in half a bed.' : '');
          },
          rune: function (v) { return '? + ? + ? + ? = ' + n(v.fence) + ', most beds'; },
          variants: [
            V(1, { fence: 12, most: true }),
            V(2, { fence: 20, most: true }),
            V(3, { fence: 22, most: true }),
            V(4, { fence: 30, most: true }),
            V(5, { fence: 28, most: true, field: [12, 4] })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a plot 8 across and 1 up. It holds 8 beds, and its fence is 8 + 1 + 8 + 1 = 18 beds long.', field: F([9, 3], { mark: [[0, 0, 8, 1]], note: '8 beds, fence 18' }) },
        { text: 'Lay the same 8 beds as 2 rows of 4. Walk round it: 4 + 2 + 4 + 2 = 12. The same beds take less fence.', field: F([9, 3], { out: [0, 0, 4, 2], note: '4 + 2 + 4 + 2 = 12' }) },
        { text: 'Sow the plot 4 across and 2 up. It holds 8 beds inside a fence of 12.', field: F([9, 3], { sown: [[0, 0, 4, 2]], note: '8 beds, fence 12' }) }
      ], [
        { text: 'Picture a fence 8 beds long. Which plot inside it holds the most beds?', field: F([5, 4], { note: 'fence 8' }) },
        { text: 'Try 3 across and 1 up: it holds 3 beds. The fence fits, but the plot is long and thin.', field: F([5, 4], { out: [0, 0, 3, 1], note: '3 ' + X + ' 1 = 3' }) },
        { text: 'Try 2 across and 2 up: it holds 4 beds. The square holds the most, so that is the one to sow.', field: F([5, 4], { sown: [[0, 0, 2, 2]], note: '2 ' + X + ' 2 = 4' }) }
      ]]
    },
    {
      id: 'sow5', kind: 'den', name: 'Elbow Field', isle: 7, slot: 4, power: 'sow', claws: 3,
      skill: 'Plots with a bend',
      detail: 'A plot with a bend is cut into rectangles. Find the beds in each and add them: 36 + 15 = 51. A pond is taken away: 20 − 2 = 18.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: bentAsk(''),
          hint1: bentHint,
          rune: bentRune,
          variants: [
            marked(1, [[0, 0, 5, 2], [0, 2, 2, 3]], []),
            marked(2, [[0, 0, 9, 4], [0, 4, 3, 5]], [0, 1, 2, 3, 4, 5]),
            marked(3, [[0, 0, 11, 3], [0, 3, 4, 6]], [0, 2, 3, 5]),
            marked(4, [[0, 0, 8, 2.5], [0, 2.5, 3, 4.5]], [0, 1, 4, 5]),
            marked(5, [[0, 0, 10, 2.5], [0, 2.5, 6, 2.5], [0, 5, 3, 2.5]], [0, 1, 2, 3, 6, 7])
          ]
        },
        {
          ask: bentAsk('A new plot. '),
          hint1: bentHint,
          rune: bentRune,
          variants: [
            marked(1, [[0, 0, 6, 2], [4, 2, 2, 3]], []),
            marked(2, [[5, 0, 6, 4], [0, 4, 11, 5]], [0, 1, 2, 3, 4, 5]),
            marked(3, [[0, 0, 12, 4], [7, 4, 5, 5]], [0, 1, 3, 4]),
            marked(4, [[0, 0, 12, 4], [0, 4, 3, 6], [8, 4, 4, 6]], [0, 2, 3, 5, 6, 7]),
            marked(5, [[0, 0, 12, 10]], [0, 3], { take: [3, 4, 6, 2.5], dream: POND })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a plot with a bend in it: 4 beds along the bottom, and 3 rows up on the left.', field: F([5, 4], { mark: [[0, 0, 4, 1], [0, 1, 2, 2]] }) },
        { text: 'Cut it straight across. The bottom piece is 4 across and 1 up. Sow it, and the post moves up.', field: F([5, 4], { mark: [[0, 0, 4, 1], [0, 1, 2, 2]], sown: [[0, 0, 4, 1]], note: '4 ' + X + ' 1 = 4' }) },
        { text: 'The piece on top is 2 across and 2 up. Sow it too: 4 + 4 = 8 beds in all.', field: F([5, 4], { sown: [[0, 0, 4, 1], [0, 1, 2, 2]], note: '4 + 4 = 8' }) }
      ], [
        { text: 'Picture a plot with a bend in it: 5 beds along the bottom, and 4 up the right side. The top and the left side have lost their numbers.', field: F([6, 5], { lines: false, mark: [[0, 0, 5, 2], [3, 2, 2, 2]], show: [0, 1, 3, 4] }) },
        { text: 'The bottom is 5, and it faces a side of 3 and the top: the top is 5 − 3 = 2. The right side is 4, so the left is 4 − 2 = 2.', field: F([6, 5], { lines: false, mark: [[0, 0, 5, 2], [3, 2, 2, 2]], show: [0, 1, 3, 4], note: '5 − 3 = 2, 4 − 2 = 2' }) },
        { text: 'Sow 5 across and 2 up, then 2 across and 2 up. 10 + 4 = 14 beds in all.', field: F([6, 5], { lines: false, sown: [[0, 0, 5, 2], [3, 2, 2, 2]], note: '10 + 4 = 14' }) }
      ]]
    },
    {
      id: 'sowElder', kind: 'elder', name: 'The Great Field', isle: 7, power: 'sow', claws: 3,
      skill: 'Beds and fences together',
      detail: 'Area and perimeter are two measures of one plot. Both together, or one of them and a side, are enough to find the plot.',
      grade: 'Grades 4 to 7',
      beats: [
        {
          ask: function (v) {
            var lead = 'The Great Field asks three times. The first: ';
            if (v.old) return lead + 'a plot with three corners once lay here, ' + n(v.old.tri[0]) + ' along the bottom and ' + n(v.old.tri[1]) + ' up the side. Sow a rectangle that holds as many beds, inside a fence ' + n(v.fence) + ' beds long.';
            return lead + 'sow a plot that holds ' + beds(v.area) + ', inside a fence ' + n(v.fence) + ' beds long. Both must be right.';
          },
          hint1: function (v) {
            if (v.old) return '{name} finds the beds first: a plot with three corners holds half of its rectangle. Then it lists the ways to lay them out in equal rows.';
            return LISTS + beds(v.area) + ' in equal rows. For the right one, across and up together make half the fence.' + (half(v) ? ' A side may end in half a bed.' : '');
          },
          rune: function (v) { return '? ' + X + ' ? = ' + (v.old ? '½ ' + X + ' ' + n(v.old.tri[0]) + ' ' + X + ' ' + n(v.old.tri[1]) : n(v.area)) + ', fence ' + n(v.fence); },
          variants: [
            V(1, { area: 6, fence: 10 }),
            V(2, { area: 40, fence: 28 }),
            V(3, { area: 72, fence: 34 }),
            V(4, { area: 90, fence: 39 }),
            V(5, { area: 66, fence: 35, hush: 'area', old: { tri: [12, 11] } })
          ]
        },
        {
          /* Last year's plot is told three ways: by both its sides, by one side and its fence, or as a plot with a pond. */
          ask: function (v) {
            var o = v.old, lead = 'The second: last year the plot was ';
            if (o.pond) return lead + n(o.whole[0]) + ' across and ' + n(o.whole[1]) + ' up, with a pond ' + n(o.pond[0]) + ' by ' + n(o.pond[1]) + ' inside it. This year a plot with no pond must hold just as many beds, and ' + laid(v);
            return lead + n(o.w) + ' across' + (o.fence != null ? ', inside a fence ' + n(o.fence) + ' beds long' : ' and ' + n(o.h) + ' up') + '. This year it must hold just as many beds, but ' + laid(v);
          },
          hint1: function (v) {
            var o = v.old;
            if (o.pond) return '{name} counts the beds of the whole of last year\'s plot, then takes away the beds that the pond covered.';
            if (o.fence != null) return '{name} finds how far up last year\'s plot went: take its top and bottom from the fence, and halve what is left. Then it counts the beds.';
            return '{name} counts the beds of last year\'s plot first: so many rows, of so many beds each.';
          },
          rune: function (v) { return (across(v) ? n(side(v)) + ' ' + X + ' ?' : '? ' + X + ' ' + n(side(v))) + ' = last year\'s beds'; },
          variants: [
            V(1, { area: 12, set: { w: 6 }, hush: 'area', old: { w: 3, h: 4 } }),
            V(2, { area: 24, set: { w: 4 }, hush: 'area', old: { w: 8, h: 3 } }),
            V(3, { area: 48, set: { h: 6 }, hush: 'area', old: { w: 12, fence: 32 } }),
            V(4, { area: 60, set: { w: 8 }, hush: 'area', old: { w: 12, fence: 34 } }),
            V(5, { area: 68, set: { w: 8 }, hush: 'area', old: { whole: [10, 8], pond: [4, 3] } })
          ]
        },
        {
          /* The old plot is told two ways: by both its sides, or by one side and the beds it holds. */
          ask: function (v) {
            var o = v.old, tail;
            if (v.rule === 'square') tail = 'The new plot is a square.';
            else if (v.rule) tail = 'One side of the new plot is ' + (v.rule.times === 2 ? 'twice' : n(v.rule.times) + ' times') + ' as long as the other.';
            else tail = (across(v) ? 'The new plot is ' + beds(side(v)) + ' across' : 'The new plot goes ' + beds(side(v)) + ' up') + ': that side is laid out.';
            return 'The last: a fence goes round a plot ' + n(o.w) + ' across ' + (o.beds != null ? 'that holds ' + beds(o.beds) : 'and ' + n(o.h) + ' up') +
              '. The same fence, with none added and none left over, must go round a new plot. ' + tail;
          },
          hint1: function (v) {
            if (v.old.beds != null) return '{name} finds how far up the old plot went: its beds, shared between rows of ' + n(v.old.w) + '. Then it walks round it, to measure the fence.';
            return '{name} walks round the old plot first, and counts its fence. Then it lays that much fence round the new plot.';
          },
          rune: function (v) { return (v.rule === 'square' ? '4 ' + X + ' ?' : (v.rule ? '2 ' + X + ' (? + ?)' : '2 ' + X + ' (' + (across(v) ? n(side(v)) + ' + ?' : '? + ' + n(side(v))) + ')')) + ' = the old fence'; },
          variants: [
            V(1, { fence: 14, set: { w: 4 }, hush: 'fence', old: { w: 5, h: 2 } }),
            V(2, { fence: 22, set: { w: 5 }, hush: 'fence', old: { w: 7, h: 4 } }),
            V(3, { fence: 36, rule: 'square', hush: 'fence', old: { w: 8, beds: 80 } }),
            V(4, { fence: 40, set: { w: 10.5 }, hush: 'fence', old: { w: 12, beds: 96 } }),
            V(5, { fence: 36, rule: { times: 2 }, hush: 'fence', old: { w: 11, beds: 77 } })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a plot that must hold 10 beds, inside a fence 14 beds long.', field: F([11, 3], { note: '10 beds, fence 14' }) },
        { text: 'The ways to lay out 10 beds: 1 row of 10, or 2 rows of 5. Walk round each: 10 + 1 + 10 + 1 = 22, and 5 + 2 + 5 + 2 = 14.', field: F([11, 3], { out: [0, 0, 5, 2], note: '5 + 2 + 5 + 2 = 14' }) },
        { text: 'The plot 5 across and 2 up has both: 10 beds, and a fence of 14. Sow it.', field: F([11, 3], { sown: [[0, 0, 5, 2]], note: '10 beds, fence 14' }) }
      ], [
        { text: 'Picture last year\'s plot: 4 across and 5 up. This year\'s plot must hold just as many beds, and it is 10 beds across.', field: F([11, 6], { mark: [[0, 0, 4, 5]] }) },
        { text: 'Last year\'s plot held 5 rows of 4 beds: 20 beds. So this year\'s plot must hold 20 too.', field: F([11, 6], { edge: { w: 10 }, note: '5 ' + X + ' 4 = 20' }) },
        { text: '20 beds in rows of 10 make 2 rows. Sow the plot 10 across and 2 up.', field: F([11, 6], { sown: [[0, 0, 10, 2]], note: '20 ÷ 10 = 2' }) }
      ], [
        { text: 'Picture a fence round a plot 5 across and 1 up. The same fence must go round a new plot that is 2 beds across.', field: F([6, 5], { mark: [[0, 0, 5, 1]] }) },
        { text: 'Walk round the old plot: 5 + 1 + 5 + 1 = 12. The fence is 12 beds long.', field: F([6, 5], { mark: [[0, 0, 5, 1]], edge: { w: 2 }, note: '5 + 1 + 5 + 1 = 12' }) },
        { text: 'Round the new plot, its top and bottom take 2 each. That leaves 8 for the two sides: 4 each. Sow 2 across and 4 up.', field: F([6, 5], { sown: [[0, 0, 2, 4]], note: '2 + 4 + 2 + 4 = 12' }) }
      ]]
    }
  ];

  H.DENS = H.DENS.concat(DOWNS);

  /* What the isle teaches, for the journal. Patchwork Downs is isle 7, whichever isles have been written before it. */
  H.ISLE_TEXT[7] = { name: 'Patchwork Downs', power: 'Sow', line: 'Area and perimeter, in plots of square beds', did: 'sowed' };
})(typeof window !== 'undefined' ? window : globalThis);
