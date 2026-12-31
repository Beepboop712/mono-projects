/* The math route through Saffron Sands: five tile courts and the Great Court, for the Scale power.

   Saffron Sands teaches ratios and percent. Every court asks the same thing in a new way: here is a pattern of sky
   tiles and sun tiles, and here is what the court has room for. Grow the pattern or shrink it, keeping its mix,
   until it fits. What changes from court to court is what is known: one colour, the whole, a hundred,
   or a percent.

   As on the other isles, every beat has five variants, one for each math level. Level 1 only ever grows a
   pattern, or halves it, and says nothing of percent. Shrinking by other numbers arrives at level 2, patterns that
   must shrink before they can grow at level 2 or 3, and from level 4 the numbers stop being friendly.
   The shape of a variant is set out in ratio.js. The checks in test/check_logic.js solve every one. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  function V(pat, ops, goal, more) {
    var v = { pat: pat, ops: ops, goal: goal }, k;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* A picture for a worked example: the pattern as it stands, what the court has room for, and whether the tiles are laid. */
  function T(pat, goal, more) {
    var t = { pat: pat, goal: goal }, k;
    if (more) for (k in more) t[k] = more[k];
    return t;
  }
  function mix(v) { return H.ratioMix(v.pat[0], v.pat[1]); }
  function room(v) { return H.ratioRoom(v.goal); }
  function need(v) { return H.ratioGoal(v.goal).need; }
  function pct(v) { return Math.round(v.pat[1] * 100 / (v.pat[0] + v.pat[1])); }
  function both(v) { return H.tilesText(v.pat[0], 'sky') + ' and ' + H.tilesText(v.pat[1], 'sun'); }

  var L1 = { words: true };
  var EACH = { says: 'each' }, EACH1 = { says: 'each', words: true };
  var TWO = { two: true };
  var PCT = { says: 'pct', sort: true }, PCT1 = { says: 'pct', sort: true, words: true };
  var IN = { says: 'in', sort: true };
  var OF = { says: 'of', sort: true }, OF1 = { says: 'of', sort: true, words: true };
  var WHOLE = { says: 'whole', sort: true }, WHOLE1 = { says: 'whole', sort: true, words: true };

  H.DENS = H.DENS.concat([
    {
      id: 'court1', kind: 'den', name: 'Caravan Court', claws: 1,
      skill: 'For every',
      detail: 'A ratio says how many of one thing go with how many of another: 2 sky tiles for every 3 sun tiles.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: function (v) { return mix(v) + ' ' + room(v) + ' Grow the pattern until it fits, then lay the tiles.'; },
          hint1: function (v) {
            var g = H.ratioGoal(v.goal);
            return '{name} counts: ' + H.tilesText(g.what === 'sky' ? v.pat[0] : v.pat[1], g.what) + ' in the pattern, and room for ' + g.need + '. How many times as many is that?';
          },
          variants: [
            V([1, 2], [2, 3], { sky: 2 }, L1),
            V([2, 3], [2, 3, 5], { sky: 6 }),
            V([3, 4], [2, 3, 5], { sky: 15 }),
            V([2, 5], [2, 3, 5], { sun: 30 }),
            V([3, 8], [2, 3, 5], { sun: 72 })
          ]
        },
        {
          ask: function (v) { return 'A new pattern. ' + mix(v) + ' ' + room(v); },
          hint1: function (v) {
            var g = H.ratioGoal(v.goal);
            return '{name} counts: ' + H.tilesText(g.what === 'sky' ? v.pat[0] : v.pat[1], g.what) + ' in the pattern, and room for ' + g.need + '. How many times as many is that?';
          },
          variants: [
            V([2, 1], [2, 3], { sun: 3 }, L1),
            V([1, 4], [2, 3, 5], { sun: 20 }),
            V([4, 3], [2, 3, 5], { sun: 18 }),
            V([3, 7], [2, 3, 5], { sky: 27 }),
            V([5, 4], [2, 3, 5, 10], { sun: 40 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another court. Its pattern is 1 sky tile for every 2 sun tiles, and it has room for 4 sky tiles.', tiles: T([1, 2], { sky: 4 }) },
        { text: 'Make 2 times as many of each: 2 sky and 4 sun. The mix is the same, but there are still too few sky tiles.', tiles: T([2, 4], { sky: 4 }, { op: '×2' }) },
        { text: 'Make 2 times as many again: 4 sky and 8 sun. Now the sky tiles fit, and the sun tiles come with them.', tiles: T([4, 8], { sky: 4 }, { op: '×2', laid: true }) }
      ]]
    },
    {
      id: 'court2', kind: 'den', name: 'Weavers\' Court', claws: 1,
      skill: 'The same mix, more tiles',
      detail: 'A pattern can grow and keep its mix: 2 for every 3 is also 4 for every 6, and 8 for every 12.',
      grade: 'Grades 5 to 6',
      beats: [
        {
          ask: function (v) { return mix(v) + ' ' + room(v) + ' Count every tile in the pattern, sky and sun together.'; },
          hint1: function (v) { return 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make ' + need(v) + '.'; },
          variants: [
            V([1, 1], [2, 3, 5], { all: 6 }, L1),
            V([2, 3], [2, 3, 5], { all: 20 }),
            V([3, 5], [2, 3, 5], { all: 40 }),
            V([5, 7], [2, 3, 5], { all: 72 }),
            V([4, 9], [2, 3, 5], { all: 78 })
          ]
        },
        {
          ask: function (v) { return 'A bigger court. ' + mix(v) + ' ' + room(v); },
          hint1: function (v) { return 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make ' + need(v) + '.'; },
          variants: [
            V([1, 2], [2, 3, 5], { all: 9 }, L1),
            V([1, 3], [2, 3, 5], { all: 24 }),
            V([2, 7], [2, 3, 5], { all: 45 }),
            V([3, 8], [2, 3, 5], { all: 99 }),
            V([7, 8], [2, 3, 5], { all: 90 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another court. Its pattern is 1 sky tile for every 3 sun tiles: 4 tiles in all. The court holds 12.', tiles: T([1, 3], { all: 12 }) },
        { text: 'Each pattern is 4 tiles, and 3 fours make 12. So make 3 times as many of each.', tiles: T([3, 9], { all: 12 }, { op: '×3' }) },
        { text: '3 sky and 9 sun: 12 tiles, and still 1 for every 3.', tiles: T([3, 9], { all: 12 }, { laid: true }) }
      ]]
    },
    {
      id: 'court3', kind: 'den', name: 'Wellside Court', claws: 2,
      skill: 'For each one',
      detail: 'Shrink a pattern as far as it will go and it shows how many go with each one: 6 for every 3 is 2 for each 1.',
      grade: 'Grade 6',
      beats: [
        {
          ask: function (v) { return 'This pattern is bigger than it needs to be: ' + both(v) + '. ' + room(v) + ' Shrink the pattern. Both colours are shared by the same number.'; },
          hint1: function (v) { return '{name} looks for a number that goes into ' + v.pat[0] + ' and into ' + v.pat[1] + ' with nothing left over.'; },
          variants: [
            V([2, 4], [-2, 2, 3], { sky: 1 }, EACH1),
            V([3, 12], [-2, -3, 2, 3], { sky: 1 }, EACH),
            V([6, 15], [-2, -3, -5, 2, 3], { sky: 2 }, EACH),
            V([12, 30], [-2, -3, -5, 2, 3], { sky: 2 }, EACH),
            V([24, 56], [-2, -3, -5, 2, 3], { sky: 3 }, EACH)
          ]
        },
        {
          ask: function (v) {
            return 'Now ' + both(v) + '. ' + room(v) + (v.two ? ' No single change will do it. Shrink the pattern first, then grow it.' : ' Shrink the pattern until it fits.');
          },
          hint1: function (v) {
            return v.two ? 'The smallest pattern is the easiest to grow. {name} shrinks ' + v.pat[0] + ' and ' + v.pat[1] + ' as far as they go.'
              : '{name} looks for a number that goes into ' + v.pat[0] + ' and into ' + v.pat[1] + ' with nothing left over.';
          },
          variants: [
            V([6, 2], [-2, 2, 3], { sun: 1 }, EACH1),
            V([4, 6], [-2, -3, 2, 3], { sky: 6 }, TWO),
            V([6, 8], [-2, -3, 2, 3, 5], { sky: 15 }, TWO),
            V([9, 12], [-2, -3, 2, 3, 5], { sun: 20 }, TWO),
            V([10, 25], [-2, -3, -5, 2, 3], { sun: 45 }, TWO)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another court. Its pattern is 4 sky tiles and 8 sun tiles, and the court wants only 1 sky tile.', tiles: T([4, 8], { sky: 1 }) },
        { text: '4 goes into 4 and into 8. Share each by 4, and the pattern is 1 sky and 2 sun.', tiles: T([1, 2], { sky: 1 }, { op: '÷4' }) },
        { text: 'For each sky tile, 2 sun tiles. That is the pattern at its smallest.', tiles: T([1, 2], { sky: 1 }, { laid: true }) }
      ], [
        { text: 'Picture a pattern of 2 sky tiles and 4 sun tiles. The court wants 3 sky tiles, and no whole number times 2 makes 3.', tiles: T([2, 4], { sky: 3 }) },
        { text: 'So shrink it first. Share each by 2: 1 sky and 2 sun.', tiles: T([1, 2], { sky: 3 }, { op: '÷2' }) },
        { text: 'Now grow it. Make 3 times as many of each: 3 sky and 6 sun.', tiles: T([3, 6], { sky: 3 }, { op: '×3', laid: true }) }
      ]],
      dreamsWords: [[
        { text: 'Picture another court. Its pattern is 4 sky tiles and 8 sun tiles, and the court wants only 1 sky tile.', tiles: T([4, 8], { sky: 1 }) },
        { text: '4 goes into 4 and into 8. Share each by 4, and the pattern is 1 sky and 2 sun.', tiles: T([1, 2], { sky: 1 }, { op: '÷4' }) },
        { text: 'For each sky tile, 2 sun tiles. That is the pattern at its smallest.', tiles: T([1, 2], { sky: 1 }, { laid: true }) }
      ]]
    },
    {
      id: 'court4', kind: 'den', name: 'Hundred Court', claws: 2,
      skill: 'Out of a hundred',
      detail: 'Percent means out of a hundred. Grow a pattern to 100 tiles and count one colour: 40 of every 100 is 40 percent.',
      grade: 'Grades 5 to 6',
      beats: [
        {
          ask: function (v) {
            if (v.words) return mix(v) + ' The court holds ' + need(v) + ' tiles. How many of every ' + need(v) + ' will be sun tiles? Grow the pattern to find out.';
            return mix(v) + ' This court is a hundred floor: 100 tiles. What percent will be sun tiles? Grow the pattern to a hundred to find out.';
          },
          hint1: function (v) {
            return (v.words ? '' : 'Percent means out of a hundred. ') + 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make ' + need(v) + '.';
          },
          variants: [
            V([1, 1], [2, 5, 10], { all: 10 }, PCT1),
            V([1, 1], [2, 5, 10], { all: 100 }, PCT),
            V([3, 1], [2, 5, 10], { all: 100 }, PCT),
            V([3, 2], [2, 5, 10], { all: 100 }, PCT),
            V([13, 7], [2, 5, 10], { all: 100 }, PCT)
          ]
        },
        {
          ask: function (v) {
            if (v.words) return 'Now a hundred floor. ' + mix(v) + ' How many of every 100 tiles will be sun tiles?';
            return pct(v) + ' percent of these tiles are sun tiles: ' + v.pat[1] + ' in every 100. ' + room(v) + ' Shrink the hundred and keep the mix.';
          },
          hint1: function (v) {
            if (v.words) return 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make 100.';
            return 'The same mix can be said with smaller numbers. {name} looks for a number that goes into ' + v.pat[0] + ' and into ' + v.pat[1] + '.';
          },
          variants: [
            V([1, 1], [2, 5, 10], { all: 100 }, PCT1),
            V([70, 30], [-2, -5, -10], { all: 10 }, IN),
            V([60, 40], [-2, -5, -10], { all: 5 }, IN),
            V([25, 75], [-2, -5, -10], { all: 4 }, IN),
            V([64, 36], [-2, -5, -10], { all: 25 }, IN)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a pattern of 1 sky tile and 4 sun tiles: 5 tiles. What percent are sun tiles?', tiles: T([1, 4], { all: 100 }, { sort: true }) },
        { text: 'Percent means out of a hundred, and 20 fives make a hundred. So make 20 times as many: 2 times, then 10 times.', tiles: T([20, 80], { all: 100 }, { sort: true, op: '×2 ×10' }) },
        { text: '80 of the 100 tiles are sun tiles. That is 80 percent.', tiles: T([20, 80], { all: 100 }, { sort: true, laid: true }) }
      ], [
        { text: 'Picture a hundred floor where 20 percent of the tiles are sun tiles: 80 sky and 20 sun. The court holds only 5 tiles.', tiles: T([80, 20], { all: 5 }, { sort: true }) },
        { text: 'Share each by 10: 8 sky and 2 sun. Share each by 2: 4 sky and 1 sun.', tiles: T([4, 1], { all: 5 }, { sort: true, op: '÷10 ÷2' }) },
        { text: '20 percent is 1 in every 5.', tiles: T([4, 1], { all: 5 }, { sort: true, laid: true }) }
      ]],
      dreamsWords: [[
        { text: 'Picture a pattern of 1 sky tile and 4 sun tiles: 5 tiles. The court holds 10 tiles.', tiles: T([1, 4], { all: 10 }, { sort: true }) },
        { text: '2 fives make 10. Make 2 times as many of each: 2 sky and 8 sun.', tiles: T([2, 8], { all: 10 }, { sort: true, op: '×2' }) },
        { text: '8 of the 10 tiles are sun tiles.', tiles: T([2, 8], { all: 10 }, { sort: true, laid: true }) }
      ]]
    },
    {
      id: 'court5', kind: 'den', name: 'Merchants\' Court', claws: 3,
      skill: 'A percent of a number',
      detail: 'To find 25 percent of 60, shrink the hundred floor to a court of 60 and keep its mix: 15 of the 60.',
      grade: 'Grades 6 to 7',
      beats: [
        {
          ask: function (v) {
            if (v.words) return 'Half of these tiles are sun tiles: ' + v.pat[1] + ' in every ' + (v.pat[0] + v.pat[1]) + '. ' + room(v) + ' How many of them will be sun tiles?';
            return pct(v) + ' percent of these tiles are sun tiles. ' + room(v) + ' Keep the mix, and find ' + pct(v) + ' percent of ' + need(v) + '.';
          },
          hint1: function (v) {
            if (v.words) return 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make ' + need(v) + '.';
            return '{name} shrinks the hundred to a number that goes into ' + need(v) + '. Then it can grow again.';
          },
          variants: [
            V([5, 5], [2, 3, 5], { all: 20 }, OF1),
            V([50, 50], [-2, -5, -10], { all: 20 }, OF),
            V([75, 25], [-2, -5, -10, 2, 3], { all: 40 }, OF),
            V([65, 35], [-2, -5, 2, 3], { all: 60 }, OF),
            V([88, 12], [-2, -5, 2, 3], { all: 75 }, OF)
          ]
        },
        {
          ask: function (v) {
            if (v.words) return 'Another court. ' + v.pat[1] + ' tile in every ' + (v.pat[0] + v.pat[1]) + ' is a sun tile. ' + room(v) + ' How many of them will be sun tiles?';
            return 'Another court. ' + pct(v) + ' percent of these tiles are sun tiles. ' + room(v) + ' What is ' + pct(v) + ' percent of ' + need(v) + '?';
          },
          hint1: function (v) {
            if (v.words) return 'One pattern is ' + (v.pat[0] + v.pat[1]) + ' tiles. {name} wonders how many patterns make ' + need(v) + '.';
            return '{name} shrinks the hundred to a number that goes into ' + need(v) + '. Then it can grow again.';
          },
          variants: [
            V([9, 1], [2, 3, 5], { all: 30 }, OF1),
            V([90, 10], [-2, -5, -10, 2, 3], { all: 30 }, OF),
            V([60, 40], [-2, -5, -10, 2, 3], { all: 30 }, OF),
            V([85, 15], [-2, -5, 2, 3], { all: 80 }, OF),
            V([55, 45], [-2, -5, 2, 3], { all: 40 }, OF)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a hundred floor where 20 percent of the tiles are sun tiles: 80 sky and 20 sun. What is 20 percent of 30?', tiles: T([80, 20], { all: 30 }, { sort: true }) },
        { text: 'Shrink the hundred to a number that goes into 30. Share each by 10: 8 sky and 2 sun, which is 10 tiles.', tiles: T([8, 2], { all: 30 }, { sort: true, op: '÷10' }) },
        { text: '3 tens make 30, so make 3 times as many: 24 sky and 6 sun. 20 percent of 30 is 6.', tiles: T([24, 6], { all: 30 }, { sort: true, op: '×3', laid: true }) }
      ]],
      dreamsWords: [[
        { text: 'Picture a pattern of 3 sky tiles and 1 sun tile: 1 tile in every 4 is a sun tile. The court holds 12 tiles.', tiles: T([3, 1], { all: 12 }, { sort: true }) },
        { text: 'Each pattern is 4 tiles, and 3 fours make 12. Make 3 times as many of each.', tiles: T([9, 3], { all: 12 }, { sort: true, op: '×3' }) },
        { text: '3 of the 12 tiles are sun tiles: still 1 in every 4.', tiles: T([9, 3], { all: 12 }, { sort: true, laid: true }) }
      ]]
    },
    {
      id: 'sandElder', kind: 'elder', name: 'The Great Court', claws: 3,
      skill: 'Missing numbers',
      detail: 'Two patterns with the same mix: when one number is missing, shrink the pattern to its smallest and grow it again.',
      grade: 'Grades 6 to 7',
      beats: [
        {
          ask: function (v) { return 'The Great Court has three floors. The first: ' + both(v) + '. ' + room(v) + ' Keep the mix.'; },
          hint1: function (v) { return 'No single change will do it. {name} shrinks ' + v.pat[0] + ' and ' + v.pat[1] + ' as far as they go, then grows them.'; },
          variants: [
            V([2, 4], [-2, 2, 3], { sky: 3 }, { words: true, two: true }),
            V([4, 10], [-2, -5, 2, 3], { sky: 6 }, TWO),
            V([6, 9], [-2, -3, 2, 5], { sun: 15 }, TWO),
            V([8, 12], [-2, -3, 2, 3, 5], { sky: 18 }, TWO),
            V([15, 20], [-5, -3, -2, 2, 3], { sun: 36 }, TWO)
          ]
        },
        {
          ask: function (v) {
            if (v.words) return 'The second floor. ' + mix(v) + ' ' + room(v) + ' How many tiles is that in all?';
            return 'The second floor. ' + pct(v) + ' percent of its tiles are sun tiles, and it has room for exactly ' + H.tilesText(need(v), 'sun') + '. How big is the whole floor?';
          },
          hint1: function (v) {
            if (v.words) return '{name} counts the sun tiles in the pattern, and the room for them in the court. How many times as many?';
            return '{name} shrinks the hundred and keeps the mix, until the sun tiles can grow to ' + need(v) + '.';
          },
          variants: [
            V([1, 1], [2, 3], { sun: 4 }, WHOLE1),
            V([50, 50], [-2, -5, -10], { sun: 5 }, WHOLE),
            V([75, 25], [-5, -2, 2, 3], { sun: 10 }, WHOLE),
            V([60, 40], [-10, -5, -2, 2, 3], { sun: 12 }, WHOLE),
            V([84, 16], [-2, -5, 2, 3], { sun: 12 }, WHOLE)
          ]
        },
        {
          ask: function (v) { return 'The last floor. ' + both(v) + '. ' + room(v); },
          hint1: function (v) {
            var u = H.ratioUnit(v.pat[0], v.pat[1]);
            return (u[2] > 1 ? '{name} finds the smallest pattern first, and counts its tiles. ' : 'One pattern is ' + (u[0] + u[1]) + ' tiles. ') + 'How many of those make ' + need(v) + '?';
          },
          variants: [
            V([1, 3], [2, 3, 5], { all: 12 }, L1),
            V([4, 6], [-2, 2, 3, 5], { all: 25 }, TWO),
            V([9, 6], [-3, 2, 3, 5], { all: 50 }, TWO),
            V([12, 18], [-2, -3, 2, 3, 5], { all: 75 }, TWO),
            V([15, 25], [-5, -2, 2, 3], { all: 96 }, TWO)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a pattern of 6 sky tiles and 4 sun tiles. The court wants 9 sky tiles, and no whole number times 6 makes 9.', tiles: T([6, 4], { sky: 9 }) },
        { text: 'Shrink it to its smallest: share each by 2, and it is 3 sky and 2 sun.', tiles: T([3, 2], { sky: 9 }, { op: '÷2' }) },
        { text: '3 threes make 9. Make 3 times as many of each: 9 sky and 6 sun.', tiles: T([9, 6], { sky: 9 }, { op: '×3', laid: true }) }
      ], [
        { text: 'Picture a hundred floor where 20 percent of the tiles are sun tiles. Another floor with the same mix has 6 sun tiles. How big is it?', tiles: T([80, 20], { sun: 6 }, { sort: true }) },
        { text: 'Share each by 10: 8 sky and 2 sun. Now the sun tiles can grow to 6.', tiles: T([8, 2], { sun: 6 }, { sort: true, op: '÷10' }) },
        { text: 'Make 3 times as many: 24 sky and 6 sun, which is 30 tiles. 6 is 20 percent of 30.', tiles: T([24, 6], { sun: 6 }, { sort: true, op: '×3', laid: true }) }
      ], [
        { text: 'Picture a pattern of 2 sky tiles and 6 sun tiles. The court holds 20 tiles in all.', tiles: T([2, 6], { all: 20 }) },
        { text: 'Shrink it to its smallest: share each by 2, and it is 1 sky and 3 sun. That is 4 tiles.', tiles: T([1, 3], { all: 20 }, { op: '÷2' }) },
        { text: '5 fours make 20. Make 5 times as many of each: 5 sky and 15 sun.', tiles: T([5, 15], { all: 20 }, { op: '×5', laid: true }) }
      ]],
      dreamsWords: [[
        { text: 'Picture a pattern of 6 sky tiles and 4 sun tiles. The court wants 9 sky tiles, and no whole number times 6 makes 9.', tiles: T([6, 4], { sky: 9 }) },
        { text: 'Shrink it to its smallest: share each by 2, and it is 3 sky and 2 sun.', tiles: T([3, 2], { sky: 9 }, { op: '÷2' }) },
        { text: '3 threes make 9. Make 3 times as many of each: 9 sky and 6 sun.', tiles: T([9, 6], { sky: 9 }, { op: '×3', laid: true }) }
      ], [
        { text: 'Picture a pattern of 1 sky tile and 1 sun tile: half the tiles are sun tiles. The court has room for 3 sun tiles.', tiles: T([1, 1], { sun: 3 }, { sort: true }) },
        { text: 'Make 3 times as many of each: 3 sky and 3 sun.', tiles: T([3, 3], { sun: 3 }, { sort: true, op: '×3' }) },
        { text: '3 sun tiles out of 6: still one half.', tiles: T([3, 3], { sun: 3 }, { sort: true, laid: true }) }
      ], [
        { text: 'Picture a pattern of 1 sky tile and 2 sun tiles: 3 tiles. The court holds 6 tiles in all.', tiles: T([1, 2], { all: 6 }) },
        { text: '2 threes make 6. Make 2 times as many of each.', tiles: T([2, 4], { all: 6 }, { op: '×2' }) },
        { text: '2 sky and 4 sun: 6 tiles, and still 1 for every 2.', tiles: T([2, 4], { all: 6 }, { laid: true }) }
      ]]
    }
  ]);
  H.DENS.forEach(function (den) { if (den.isle == null) { den.isle = 3; den.power = 'scale'; } });
  H.densOn(3, 'den').forEach(function (den, i) { den.slot = i; });

  H.ISLE_TEXT.push({ name: 'Saffron Sands', power: 'Scale', line: 'Ratios and percent, in tiles of sky and sun', did: 'measured' });
})(typeof window !== 'undefined' ? window : globalThis);
