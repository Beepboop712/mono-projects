/* The math route through Frostfell: five ice bridges and the Elder's causeway, for the Frost power.

   Frostfell teaches decimals as lengths of ice. A whole piece is a floe. The Frost breath cuts a floe into equal
   parts, freezes pieces into one, and breaks a frozen piece apart again. Every length is read as a decimal: a floe
   cut into ten makes tenths, each 0.1, and a tenth cut into ten makes hundredths, each 0.01. Ice is not like wood:
   any pieces join, because decimals add by place value, and the joined piece shows the sum. So trying a sum costs
   nothing: freeze two pieces, read the number, and break them apart if it is the wrong one.
   The rules are the 'dec' mode of PuzzleModel in frac.js. The checks in test/check_frost.js solve every variant.

   What each den is there to teach:
     frost1      tenths: a floe cut in ten, and holes such as 0.3 and 0.7
     frost2      counting on, and so past one whole: a whole floe and some more, such as 1.2 and 1.5
     frost3      hundredths: tenths and hundredths side by side, and 0.3 being the same as 0.30
     frost4      two names for one length: 1/2 is 0.5, 1/4 is 0.25, 1/5 is 0.2
     frost5      adding decimals: which pieces add up to the hole, and what is left over
     frostElder  three parts that mix these, each with no ice left over

   As on the other isles, every beat has five variants, one for each math level. What each level adds, in every den:
     level 1  tenths below one whole, and nothing else. The only cut is the cut of ten.
     level 2  tenths past one whole, and 0.5 as a half: a cut of two lies beside the cut of ten
     level 3  hundredths, in every den but the first
     level 4  unlike places added together (0.3 and 0.45), and quarters and fifths as decimals: cuts of four and
              of five, and on some stones no cut of ten at all
     level 5  eighths (0.125, 0.375), and missing parts that cannot be counted on in one place but have to be
              worked out: 0.16 + ? = 0.5, 0.625 + ? = 1
   test/check_frost.js holds this table as rules and checks every variant against it.
   A den whose subject has not arrived yet at a low level teaches the step before it, as Hundred Court on Saffron
   Sands has room for ten at level 1. At level 1 the second den counts on in tenths without passing one (0.6 and
   two tenths more). At levels 1 and 2 the third den has no hundredths: its pieces are frozen from tenths, too
   short alone and too long together, and one must be broken apart. That is the same idea one size up: the small
   pieces a hole needs are inside a bigger one.

   A variant is { gaps, pieces, cuts, tick, unit }, as on Meadow Isle, and may add from and dream.
     gaps    holes to fill, each [a, b] = a/b of a floe, written in the parts it is counted in: [3, 10] is 0.3,
             [30, 100] is 0.30 and [11, 8] is 1.375. A third item, { frac: true }, marks a hole that is named as
             a fraction (1/2) where every other length is named as a decimal. Only the den about two names and
             the Elder's second part have such holes.
     pieces  what lies on the work stone, each [n, d] = n parts of size 1/d. [1, 2] is one solid half, [5, 10] is
             five tenths frozen together: both read 0.5, and only the second breaks apart.
     cuts    the equal cuts this den allows. All are made of twos and fives, so every piece reads as a decimal.
     tick    (optional) how many parts dragon sight divides a floe into, when it differs from b
     unit    (optional) the length of a floe in metres, when the den's own does not suit. A hundredth must be big
             enough to see: with a floe of 12 m it is 12 cm, and then a whole floe is too long for the work
             stone, so what lies there is parts of a floe: a half, some tenths.
     from    (optional) the piece a sum starts from, where the rest has to be found: 0.24 + ? = 0.3
     dream   (optional) a worked example of this variant's own, to be shown in place of the den's. The den's
             examples show its subject in full, so a variant below the level where that subject arrives brings
             an example in its own numbers: no example shows a child a length its level does not speak of.

   A worked example is drawn like Meadow Isle's: bars of [n, d], to be labelled as decimals, and a third item
   where a bar has a label of its own (a hole named as a fraction). An example about hundredths is too small to
   see at the size of the others, so its frames carry zoom: how many times wider every bar is to be drawn. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var ISLE = 5, X = '×';

  function V(gaps, pieces, cuts, tick, unit, more) {
    var v = { gaps: gaps, pieces: pieces, cuts: cuts, tick: tick || 0, unit: unit || 0 }, k;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* A hole named as a decimal, written in the parts it is counted in: tenths or hundredths as its digits say,
     or the parts named. D(0.3) is [3, 10], D(0.25) is [25, 100], D(1.05, 20) is [21, 20], D(0.375, 8) is [3, 8]. */
  function D(x, parts) {
    var s = String(x), i = s.indexOf('.'), b = parts || Math.pow(10, i < 0 ? 0 : s.length - i - 1), a = Math.round(x * b);
    if (Math.abs(a / b - x) > 1e-9) throw new Error('frost.js: ' + x + ' is not a whole number of parts of 1/' + b);
    return [a, b];
  }
  /* A hole named as a fraction. */
  function N(a, b) { return [a, b, { frac: true }]; }
  var FLOE = [1, 1], HALF = [1, 2], QUARTER = [1, 4];
  /* Loose tenths of a floe. */
  function tenths(count) { var a = []; while (count--) a.push([1, 10]); return a; }
  /* A worked example drawn zoom times wider than life. */
  function Z(zoom, frames) { frames.zoom = zoom; return frames; }
  function bars(count, n, d) { var a = []; while (count--) a.push([n, d]); return a; }

  function dec(p) { return H.decText(p[0], p[1]); }
  function has(v, cut) { return v.cuts.indexOf(cut) >= 0; }
  function named(g) { return !!(g[2] && g[2].frac); }
  function name(g) { return named(g) ? H.mixedText(g[0], g[1]) : dec(g); }
  /* What a sum still needs: the hole less the piece it starts from, as [n, d]. */
  function rest(v) { var g = v.gaps[0], f = v.from; return H.F.reduce(g[0] * f[1] - f[0] * g[1], g[1] * f[1]); }
  /* Is there a tenth or more still to find? */
  function farOff(v) { var r = rest(v); return r[0] * 10 >= r[1]; }
  function sum(list) { return list.map(name).join(' + '); }
  function floes(v) { return v.pieces.length === 1 ? 'One floe' : 'Two floes'; }
  /* Does a piece that cannot be broken apart lie on the stone? */
  function solid(v) { return v.pieces.some(function (p) { return p[0] === 1; }); }

  /* ---------- what the hatchling says ---------- */
  function tenthsHint(v) {
    return has(v, 10) ? '{name} reads the number on the hole. A floe cut into ten makes tenths, each 0.1. How many tenths does ' + (v.gaps.length > 1 ? 'each' : 'the') + ' hole need?'
      : '{name} cuts the floe in its head, then cuts one of those pieces again. Which two cuts make a tenth of a floe?';
  }
  function nameHint(v) {
    var b = v.gaps[0][1];
    return b === 10 || b === 100 ? '{name} reads the fraction. The bottom number says how many equal parts make the whole floe. The top number says how many to take.'
      : '{name} pictures the floe cut the way the fraction says, then the way this stone cuts. How many of its pieces match the hole?';
  }
  var SHARE = '{name} thinks of the hole in shares of a whole floe. Try a cut and read the pieces. A wrong cut freezes back into one.';
  var PAIRS = '{name} tries some pieces for one hole, then adds up what is left over. Does the rest make the other hole?';
  var TRY = ' Freeze two pieces to see their sum. They break apart again.';
  var BREAK_HINT = '{name} taps a long piece. It was frozen from single tenths, and it breaks apart again. How many tenths must go with the other piece?';
  /* ---------- worked examples that a variant brings with it, where the den's own would run ahead of its level ---------- */
  /* Two names, at level 1: a fraction in tenths. */
  var NAMED_TENTHS = [
    { text: 'Picture a hole marked 9/10 of a floe, and a whole floe of ice.', rows: [['hole', [[9, 10, '9/10']]], ['wood', [[1, 1]]]] },
    { text: 'The 10 says the floe is cut into ten equal parts. Each part is one tenth, and the number on it is 0.1.', rows: [['hole', [[9, 10, '9/10']]], ['wood', bars(10, 1, 10)]] },
    { text: 'The 9 says how many to take. Freeze 9 tenths: the piece says 0.9, and it fills the hole marked 9/10.', rows: [['fits', bars(9, 1, 10)], ['left', [[1, 10]]]] }
  ];
  /* Two names, at level 3: a fraction in hundredths. */
  var NAMED_HUNDREDTHS = Z(4, [
    { text: 'Picture a hole marked 17/100 of a floe, and two tenths of ice.', rows: [['hole', [[17, 100, '17/100']]], ['wood', bars(2, 1, 10)]] },
    { text: '17/100 is 17 hundredths. Ten hundredths make a tenth, so that is one tenth and 7 hundredths more. Cut one tenth into 10.', rows: [['hole', [[17, 100, '17/100']]], ['wood', [[1, 10]].concat(bars(10, 1, 100))]] },
    { text: 'Freeze the tenth and 7 hundredths. The piece says 0.17, and it fills the hole marked 17/100.', rows: [['fits', [[1, 10]].concat(bars(7, 1, 100))], ['left', bars(3, 1, 100)]] }
  ]);
  /* Two names the other way round, at level 2: a decimal that is a half. */
  var HALVED = [
    { text: 'Picture a hole marked 0.5, and a cutting stone with no cut of ten.', rows: [['hole', [[1, 2]]], ['wood', [[1, 1]]]] },
    { text: 'Try the cut of two. Each piece is half of the floe, and the number on it is 0.5.', rows: [['hole', [[1, 2]]], ['wood', bars(2, 1, 2)]] },
    { text: 'One half fills the hole. 0.5 and 1/2 are two names for one length.', rows: [['fits', [[1, 2]]], ['left', [[1, 2]]]] }
  ];
  /* Adding, at levels 1 and 2: tenths only. */
  var ADD_TENTHS = [
    { text: 'Picture a hole of 0.9, and three pieces of ice: 0.5, 0.3 and 0.4.', rows: [['hole', [[9, 10]]], ['wood', [[5, 10], [3, 10], [4, 10]]]] },
    { text: 'Try 0.5 and 0.3. They make 0.8, which is too short. Try 0.5 and 0.4: five tenths and four tenths are nine tenths.', rows: [['hole', [[9, 10]]], ['wood', [[5, 10], [4, 10]]]] },
    { text: 'Freeze the pieces of 0.5 and 0.4 into one. It says 0.9, and it fills the hole. The piece of 0.3 is left over.', rows: [['fits', [[5, 10], [4, 10]]], ['left', [[3, 10]]]] }
  ];
  var SHARE_TENTHS = [
    { text: 'Picture two holes, 0.3 and 0.9, and four pieces of ice: 0.1, 0.2, 0.4 and 0.5.', rows: [['hole', [[3, 10]]], ['hole', [[9, 10]]], ['wood', [[1, 10], [2, 10], [4, 10], [5, 10]]]] },
    { text: '0.1 and 0.2 make 0.3. That is the first hole.', rows: [['fits', [[1, 10], [2, 10]]], ['wood', [[4, 10], [5, 10]]]] },
    { text: 'What is left over is 0.4 and 0.5. Together they make 0.9: the second hole.', rows: [['fits', [[1, 10], [2, 10]]], ['fits', [[4, 10], [5, 10]]]] }
  ];
  /* The Elder's second part, before quarters and fifths arrive: a fraction in tenths beside a decimal. */
  var BOTH_TENTHS = [
    { text: 'Picture one floe and two holes. One is marked 1/10 and the other is marked 0.9.', rows: [['hole', [[1, 10, '1/10']]], ['hole', [[9, 10]]], ['wood', [[1, 1]]]] },
    { text: '1/10 of a floe is one of its ten equal parts, and the number on it is 0.1. Cut the floe into 10.', rows: [['hole', [[1, 10, '1/10']]], ['wood', bars(10, 1, 10)]] },
    { text: 'One tenth fills the hole marked 1/10. Freeze the other 9 for the hole marked 0.9. Nothing is left over.', rows: [['fits', [[1, 10]]], ['fits', bars(9, 1, 10)]] }
  ];
  /* The worked example for a hole named as a fraction that is not in tenths or hundredths. */
  var NAMED = [
    { text: 'Picture a hole marked 1/5 of a floe, and a cutting stone that only cuts tens.', rows: [['hole', [[1, 5, '1/5']]], ['wood', [[1, 1]]]] },
    { text: 'One fifth is one of 5 equal parts of the floe. Cut into 10, the floe has twice as many parts, so one fifth is as long as 2 tenths.', rows: [['hole', [[1, 5, '1/5']]], ['wood', bars(10, 1, 10)]] },
    { text: 'Freeze 2 tenths. The piece says 0.2, and it fills the hole marked 1/5. Two names, one length.', rows: [['fits', bars(2, 1, 10)], ['left', bars(8, 1, 10)]] }
  ];
  /* The third den, before hundredths arrive: a piece broken apart into its tenths. */
  var BREAK = [
    { text: 'Picture a hole of 0.5, and two pieces of ice: 0.4 and 0.3. Each is too short alone, and together they are too long.', rows: [['hole', [[5, 10]]], ['wood', [[4, 10], [3, 10]]]] },
    { text: 'The piece of 0.3 was frozen from 3 tenths. Break it apart, and there they are: 0.1, 0.1, 0.1.', rows: [['hole', [[5, 10]]], ['wood', [[4, 10]].concat(bars(3, 1, 10))]] },
    { text: 'Freeze the piece of 0.4 and one tenth. Together they say 0.5, and they fill the hole. Two tenths are left over.', rows: [['fits', [[4, 10], [1, 10]]], ['left', bars(2, 1, 10)]] }
  ];

  var dens = [
    {
      id: 'frost1', kind: 'den', name: 'Tenfold Crossing', claws: 1, unit: 4,
      skill: 'Tenths',
      detail: 'A tenth is one of ten equal parts of a whole, and it is written 0.1. Four tenths is 0.4.',
      grade: 'Grades 3 to 4',
      beats: [
        {
          ask: function (v) {
            if (!has(v, 10)) return 'This cutting stone has no cut of ten. Can other cuts make the pieces the hole needs?';
            return v.cuts.length === 1 ? 'The hole is shorter than the floe of ice. Tap the floe and cut it into ten. Then freeze the pieces the hole needs into one.'
              : 'The hole is shorter than the floe of ice. Choose a cut, then freeze the pieces the hole needs into one.';
          },
          hint1: tenthsHint,
          rune: function (v) { return '? ' + X + ' 0.1 = ' + dec(v.gaps[0]); },
          ticks: true, labels: true,
          variants: [V([D(0.3)], [FLOE], [10]), V([D(0.7)], [FLOE], [2, 10]), V([D(0.9)], [FLOE], [2, 10]), V([D(0.3)], [FLOE], [2, 5]), V([D(0.9)], [FLOE], [2, 5])]
        },
        {
          ask: function (v) {
            return (v.gaps.length > 1 ? 'Two holes this time, and only one floe of ice to fill them both.' : 'Another hole, with no cut marks on it this time. The number says how long it is.') +
              (has(v, 10) ? '' : ' There is still no cut of ten.');
          },
          hint1: tenthsHint,
          rune: function (v) { return v.gaps.map(function (g) { return '? ' + X + ' 0.1 = ' + dec(g); }).join(' and '); },
          ticks: false, labels: true,
          variants: [V([D(0.7)], [FLOE], [10]), V([D(0.6)], [FLOE], [2, 10]), V([D(0.2), D(0.6)], [FLOE], [2, 10]), V([D(0.7)], [FLOE], [2, 5]), V([D(0.3), D(0.7)], [FLOE], [2, 5])]
        }
      ],
      dreams: [[
        { text: 'Picture a different bridge. Its hole is 0.4 of a floe long.', rows: [['hole', [[4, 10]]], ['wood', [[1, 1]]]] },
        { text: 'Cut the floe into 10 equal parts. Each part is one tenth of the floe: 0.1.', rows: [['hole', [[4, 10]]], ['wood', bars(10, 1, 10)]] },
        { text: 'Freeze 4 of them into one piece. Four tenths is 0.4, and it fills the hole.', rows: [['fits', bars(4, 1, 10)], ['left', bars(6, 1, 10)]] }
      ]]
    },
    {
      id: 'frost2', kind: 'den', name: 'Count On Bridge', claws: 1, unit: 4,
      skill: 'Counting on past one',
      detail: 'Decimals are counted on a tenth at a time, and they carry on past one whole: 1.1 is a whole and one tenth more.',
      grade: 'Grades 3 to 4',
      beats: [
        {
          ask: function (v) {
            var g = v.gaps[0];
            if (g[0] < g[1]) return 'The long piece of ice does not reach across this hole. The loose tenths can help.';
            return (g[0] - g[1]) * 10 < g[1] ? 'This hole is only a little longer than a whole floe. Read its number with care before you cut.' : 'This hole is longer than a whole floe.';
          },
          hint1: function (v) {
            return v.gaps[0][0] < v.gaps[0][1] ? '{name} lays the long piece along the hole. It does not reach. Count on from ' + dec(v.pieces[0]) + ' a tenth at a time. Where does the count stop?'
              : '{name} lays a whole floe along the hole. It does not reach. What must be added to 1? Ice of any size freezes together.';
          },
          rune: function (v) { return dec(v.pieces[0]) + ' + ? = ' + dec(v.gaps[0]); },
          ticks: false, labels: true,
          variants: [
            V([D(0.8)], [[6, 10]].concat(tenths(3)), []),
            V([D(1.2)], [FLOE, FLOE], [2, 10]),
            V([D(1.05, 20)], [FLOE, FLOE], [2, 10]),
            V([D(1.6, 5)], [FLOE, FLOE], [2, 4, 5]),
            V([D(1.375, 8)], [FLOE, FLOE], [2, 4, 8])
          ]
        },
        {
          ask: function (v) {
            return v.gaps[0][0] < v.gaps[0][1] ? 'A longer hole, and a shorter piece to begin from. Count on again.' : 'A longer hole. One whole floe is too short for it, and two are too long.';
          },
          hint1: function (v) {
            var g = v.gaps[0], at = v.pieces[0][0];
            if (g[0] < g[1]) return '{name} counts on from the long piece a tenth at a time: ' + H.decText(at + 1, 10) + ', ' + H.decText(at + 2, 10) + ', and on. Where does the count stop?';
            return g[1] === 10 ? '{name} counts on from the end of the whole floe in tenths: 1.1, 1.2, and on. Where does the count stop?'
              : '{name} takes 1 away from the number on the hole. The rest must come from the second floe. Which cuts make it?';
          },
          rune: function (v) { return dec(v.pieces[0]) + ' + ? = ' + dec(v.gaps[0]); },
          ticks: false, labels: true,
          variants: [
            V([D(0.9)], [[5, 10]].concat(tenths(5)), []),
            V([D(1.5)], [FLOE, FLOE], [2, 10]),
            V([D(1.25, 4)], [FLOE, FLOE], [2, 10]),
            V([D(1.75, 4)], [FLOE, FLOE], [2, 4, 5]),
            V([D(1.625, 8)], [FLOE, FLOE], [2, 4, 8])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a hole of 0.7, a long piece of 0.4, and four loose tenths.', rows: [['hole', [[7, 10]]], ['wood', [[4, 10]].concat(bars(4, 1, 10))]] },
        { text: 'Lay the long piece along the hole. It reaches 0.4. Count on a tenth at a time: 0.5, 0.6, 0.7.', rows: [['hole', [[7, 10]]], ['wood', [[4, 10]].concat(bars(3, 1, 10))]] },
        { text: 'Freeze the long piece and 3 tenths into one. It says 0.7, and it fills the hole. One tenth is left over.', rows: [['fits', [[4, 10]].concat(bars(3, 1, 10))], ['left', [[1, 10]]]] }
      ]]
    },
    {
      id: 'frost3', kind: 'den', name: 'Sliver Bridge', claws: 2, unit: 12,
      skill: 'Hundredths',
      detail: 'A hundredth is one of ten equal parts of a tenth, and it is written 0.01. One tenth and four hundredths is 0.14, and 0.2 is the same as 0.20.',
      grade: 'Grades 4 to 5',
      beats: [
        {
          ask: function (v) {
            if (!v.cuts.length) return 'These pieces will not fill the hole as they are: too short alone, too long together. ' + (solid(v) ? 'One of them was frozen from tenths: break it apart.' : 'Break one apart into its tenths.');
            if (!v.from) return 'This hole is shorter than one tenth of a floe. A tenth can be cut into ten as well.';
            return farOff(v) ? 'The piece of ' + dec(v.from) + ' is much too short for a hole of ' + dec(v.gaps[0]) + '. Work out what is missing, then make it.'
              : 'The long piece is ' + dec(v.from) + ' and the hole is ' + dec(v.gaps[0]) + '. It does not quite reach. Find the little bit that is missing.';
          },
          hint1: function (v) {
            var f = v.from, g = v.gaps[0], at;
            if (!v.cuts.length) return BREAK_HINT;
            if (!f) return '{name} cuts the tenth into ten slivers. Each is one hundredth of a floe: 0.01. How many does the hole need?';
            if (farOff(v)) return '{name} counts on from ' + dec(f) + ': in hundredths up to the next tenth, then in tenths up to ' + dec(g) + '. How many of each?';
            at = f[0] * 100 / f[1];
            return '{name} counts on from ' + dec(f) + ' in hundredths: ' + H.decText(at + 1, 100) + ', ' + H.decText(at + 2, 100) + ', and on. The hole is ' + dec(g) + ', the same as ' + dec(g) +
              '0. How many until it gets there?';
          },
          rune: function (v) {
            if (!v.cuts.length) return '? + ? ' + X + ' 0.1 = ' + dec(v.gaps[0]);
            return v.from ? dec(v.from) + ' + ? = ' + dec(v.gaps[0]) : '? ' + X + ' 0.01 = ' + dec(v.gaps[0]);
          },
          ticks: false, labels: true,
          variants: [
            V([D(0.7)], [[5, 10], [4, 10]], [], 0, 4, { dream: BREAK }),
            V([D(1.3)], [FLOE, [5, 10]], [], 0, 4, { dream: BREAK }),
            V([D(0.07)], tenths(1), [10]),
            V([D(0.3, 100)], [[24, 100]].concat(tenths(1)), [10], 0, 0, { from: [24, 100] }),
            V([D(0.5, 100)], [[16, 100]].concat(tenths(4)), [10], 0, 0, { from: [16, 100] })
          ]
        },
        {
          ask: function (v) {
            if (!v.cuts.length) return 'Too short alone, too long together, once more. ' + (solid(v) ? 'Only one of these pieces will break apart into tenths. Which?' : 'Which piece will you break apart?');
            if (v.gaps.length > 1) return 'Two holes, and ' + v.pieces.length + ' tenths of ice. Fill both, and leave no ice over.';
            return v.pieces[0][1] === 2 ? 'This hole needs a big piece and some slivers side by side.' : 'This hole needs two sizes of piece side by side: tenths, and hundredths.';
          },
          hint1: function (v) {
            if (!v.cuts.length) return BREAK_HINT;
            if (v.gaps.length > 1) return '{name} reads each hole digit by digit: so many tenths, so many hundredths. How many tenths must be cut into hundredths?';
            return v.pieces[0][1] === 2 ? '{name} reads the big piece: 0.5, which is five tenths. What does the hole need on top of that?'
              : '{name} reads the hole one digit at a time. The first digit after the point counts tenths. The second counts hundredths.';
          },
          rune: function (v) {
            if (!v.cuts.length) return '? + ? ' + X + ' 0.1 = ' + dec(v.gaps[0]);
            if (v.gaps.length > 1) return sum(v.gaps) + ' = ?';
            return (v.pieces[0][1] === 2 ? '0.5' : '? ' + X + ' 0.1') + ' + ? ' + X + ' 0.01 = ' + dec(v.gaps[0]);
          },
          ticks: false, labels: true,
          variants: [
            V([D(0.6)], [[4, 10], [3, 10]], [], 0, 4, { dream: BREAK }),
            V([D(0.8)], [HALF, [5, 10]], [], 0, 4, { dream: BREAK }),
            V([D(0.25)], tenths(3), [10]),
            V([D(0.56)], [HALF].concat(tenths(1)), [10]),
            V([D(0.23), D(0.27)], tenths(5), [10])
          ]
        }
      ],
      dreams: [Z(4, [
        { text: 'Picture one tenth of a floe, and a hole that is 0.04 of a floe long.', rows: [['hole', [[4, 100]]], ['wood', [[1, 10]]]] },
        { text: 'Cut the tenth into 10 slivers. Each sliver is one hundredth of the floe: 0.01.', rows: [['hole', [[4, 100]]], ['wood', bars(10, 1, 100)]] },
        { text: 'Freeze 4 hundredths: 0.04. All ten would make the tenth again, because 0.10 is the same as 0.1.', rows: [['fits', bars(4, 1, 100)], ['left', bars(6, 1, 100)]] }
      ]), Z(4, [
        { text: 'Picture a hole that is 0.24 of a floe long, and three tenths of ice.', rows: [['hole', [[24, 100]]], ['wood', bars(3, 1, 10)]] },
        { text: 'The 2 counts tenths and the 4 counts hundredths. Keep two tenths whole, and cut the third into 10 hundredths.', rows: [['hole', [[24, 100]]], ['wood', bars(2, 1, 10).concat(bars(10, 1, 100))]] },
        { text: 'Freeze 2 tenths and 4 hundredths into one piece. It says 0.24, and it fills the hole.', rows: [['fits', bars(2, 1, 10).concat(bars(4, 1, 100))], ['left', bars(6, 1, 100)]] }
      ])]
    },
    {
      id: 'frost4', kind: 'den', name: 'Namesake Narrows', claws: 2, unit: 4,
      skill: 'Two names for one length',
      detail: 'A fraction and a decimal can name the same length: 1/4 is 0.25, and 1/5 is 0.2.',
      grade: 'Grades 4 to 5',
      beats: [
        {
          ask: 'This hole is marked as a fraction of a floe, but every piece of ice is marked as a decimal. Make the piece that is just as long.',
          hint1: nameHint,
          rune: function (v) { return name(v.gaps[0]) + ' = ?'; },
          ticks: false, labels: true,
          variants: [
            V([N(3, 10)], [FLOE], [10], 0, 0, { dream: NAMED_TENTHS }),
            V([N(1, 2)], [FLOE], [10], 10),
            V([N(9, 100)], tenths(1), [10], 0, 12, { dream: NAMED_HUNDREDTHS }),
            V([N(3, 5)], [FLOE], [10], 10),
            V([N(3, 8)], [QUARTER, QUARTER], [10], 40, 12)
          ]
        },
        {
          ask: function (v) {
            return named(v.gaps[0]) ? 'Another fraction on the hole, and decimals on the ice. Which piece has the same length under its other name?'
              : 'This hole is marked as a decimal, and the cutting stone here has no cut of ten. Cut the ice another way to fit it.';
          },
          hint1: function (v) { return named(v.gaps[0]) ? nameHint(v) : SHARE; },
          rune: function (v) { return name(v.gaps[0]) + (named(v.gaps[0]) ? ' = ?' : ' = ?/?'); },
          ticks: false, labels: true,
          variants: [
            V([N(7, 10)], [FLOE], [10], 0, 0, { dream: NAMED_TENTHS }),
            V([D(1.5, 2)], [FLOE, FLOE], [2], 0, 0, { dream: HALVED }),
            V([N(23, 100)], tenths(3), [10], 0, 12, { dream: NAMED_HUNDREDTHS }),
            V([D(0.75, 4)], [FLOE], [2, 4]),
            V([D(0.625, 8)], [FLOE], [2])
          ]
        }
      ],
      dreams: [NAMED, [
        { text: 'Picture a hole marked 0.25, and a cutting stone with no cut of ten.', rows: [['hole', [[25, 100]]], ['wood', [[1, 1]]]] },
        { text: 'Try the cut of four. Each piece is a quarter of the floe, and the number on it is 0.25.', rows: [['hole', [[25, 100]]], ['wood', bars(4, 1, 4)]] },
        { text: 'One quarter fills the hole. 0.25 and 1/4 are two names for one length.', rows: [['fits', [[1, 4]]], ['left', bars(3, 1, 4)]] }
      ]]
    },
    {
      id: 'frost5', kind: 'den', name: 'Add Up Bridge', claws: 3, unit: 4,
      skill: 'Adding decimals',
      detail: 'Decimals add place by place, tenths with tenths and hundredths with hundredths: 0.2 and 0.15 make 0.35.',
      grade: 'Grade 5',
      beats: [
        {
          ask: function (v) {
            return v.from ? 'No cutting here. The piece of ' + dec(v.from) + ' belongs in this hole, but it does not fill it. Which piece is the missing part?'
              : 'No cutting here: the cutting stone is asleep. Two of these pieces add up to the hole exactly. Which two?';
          },
          hint1: function (v) {
            if (v.from) return '{name} counts on from ' + dec(v.from) + ' to ' + dec(v.gaps[0]) + ' in its head. How far is it?' + TRY;
            return (v.gaps[0][1] === 10 ? '{name} adds two of the numbers in its head.' : '{name} lines the numbers up, tenths under tenths, and adds.') + TRY;
          },
          rune: function (v) { return (v.from ? dec(v.from) : '?') + ' + ? = ' + dec(v.gaps[0]); },
          ticks: false, labels: true,
          variants: [
            V([D(0.7)], [[3, 10], [4, 10], [2, 10]], [], 0, 0, { dream: ADD_TENTHS }),
            V([D(1.3)], [[8, 10], HALF, [6, 10]], [], 0, 0, { dream: ADD_TENTHS }),
            V([D(0.6, 20)], [[5, 20], [7, 20], [3, 10]], []),
            V([D(0.75, 20)], [[3, 10], [9, 20], [7, 10], HALF], []),
            V([D(1, 8)], [[5, 8], [3, 8], [19, 40]], [], 0, 4.8, { from: [5, 8] })
          ]
        },
        {
          ask: 'Two holes, and every piece of ice is needed. When one hole is filled, what is left over must fill the other.',
          hint1: PAIRS,
          rune: function (v) { return v.gaps.map(function (g) { return '? + ? = ' + dec(g); }).join(' and '); },
          ticks: false, labels: true,
          variants: [
            V([D(0.5), D(0.8)], [[1, 10], [2, 10], [4, 10], [6, 10]], [], 0, 0, { dream: SHARE_TENTHS }),
            V([D(1.1), D(0.8)], [[7, 10], [4, 10], HALF, [3, 10]], [], 0, 0, { dream: SHARE_TENTHS }),
            V([D(0.4, 20), D(0.8, 20)], [[3, 20], [5, 20], [7, 20], [9, 20]], []),
            V([D(0.85, 20), D(0.55, 20)], [[6, 10], QUARTER, [4, 10], [3, 20]], []),
            V([D(0.5, 8), D(0.875, 8)], [[1, 8], [3, 8], QUARTER, [5, 8]], [])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a hole of 0.65, and three pieces of ice: 0.4, 0.25 and 0.3.', rows: [['hole', [[65, 100]]], ['wood', [[4, 10], [5, 20], [3, 10]]]] },
        { text: 'Add 0.4 and 0.25. 0.4 is the same as 0.40, so that is 40 hundredths and 25 hundredths: 65 hundredths.', rows: [['hole', [[65, 100]]], ['wood', [[4, 10], [5, 20]]]] },
        { text: 'Freeze the two pieces into one. It says 0.65, and it fills the hole. The piece of 0.3 is left over.', rows: [['fits', [[4, 10], [5, 20]]], ['left', [[3, 10]]]] }
      ], [
        { text: 'Picture two holes, 0.45 and 0.9, and four pieces of ice: 0.2, 0.3, 0.25 and 0.6.', rows: [['hole', [[9, 20]]], ['hole', [[9, 10]]], ['wood', [[2, 10], [3, 10], [5, 20], [6, 10]]]] },
        { text: '0.2 is the same as 0.20. With 0.25 it makes 0.45: the first hole.', rows: [['fits', [[2, 10], [5, 20]]], ['wood', [[3, 10], [6, 10]]]] },
        { text: 'What is left over is 0.3 and 0.6. Together they make 0.9: the second hole.', rows: [['fits', [[2, 10], [5, 20]]], ['fits', [[3, 10], [6, 10]]]] }
      ]]
    },
    {
      id: 'frostElder', kind: 'elder', name: 'The Frost Elder\'s Causeway', claws: 3, unit: 4,
      skill: 'Decimals together',
      detail: 'Planning with decimals: cut, name and add so that every hole is filled and no ice is left over.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: function (v) { return 'The first of three parts. ' + floes(v) + ' of ice, and every hole must be filled with nothing left over. Plan before you cut.'; },
          hint1: '{name} adds up the holes. Together they take all the ice there is. Which cuts make a piece for every one of them?',
          rune: function (v) { return sum(v.gaps) + ' = ?'; },
          ticks: false, labels: true,
          variants: [
            V([D(0.2), D(0.3), D(0.5)], [FLOE], [10]),
            V([D(1.3), D(0.7)], [FLOE, FLOE], [2, 10], 0, 3.2),
            V([D(0.15, 20), D(0.35, 20), D(0.5, 20)], [FLOE], [2, 10]),
            V([D(0.25, 20), D(0.35, 20), D(0.4, 20)], [FLOE], [2, 5]),
            V([D(0.125, 8), D(0.375, 8), D(0.5, 8)], [FLOE], [2])
          ]
        },
        {
          ask: 'The second part. Two holes share this ice: one is marked as a fraction, the other as a decimal. Fill both, with nothing left over.',
          hint1: '{name} says the fraction as a decimal, then adds the other hole to it. Do the two holes use up all the ice?',
          rune: function (v) { return sum(v.gaps) + ' = ?'; },
          ticks: false, labels: true,
          variants: [
            V([N(3, 10), D(0.7)], [FLOE], [10], 0, 0, { dream: BOTH_TENTHS }),
            V([N(3, 2), D(0.5)], [FLOE, FLOE], [10], 10, 3.2, { dream: BOTH_TENTHS }),
            V([N(27, 100), D(0.23)], tenths(5), [10], 0, 12, { dream: BOTH_TENTHS }),
            V([N(1, 4), D(0.35, 20)], [HALF].concat(tenths(1)), [10], 20, 12),
            V([N(1, 8), D(0.375, 40)], [QUARTER, QUARTER], [10], 40, 12)
          ]
        },
        {
          ask: 'The last part. No cutting: every piece of ice goes into one hole or the other.',
          hint1: PAIRS,
          rune: function (v) { return sum(v.pieces) + ' = ?'; },
          ticks: false, labels: true,
          variants: [
            V([D(0.6), D(0.9)], [[1, 10], [2, 10], [3, 10], [4, 10], [5, 10]], []),
            V([D(1.3), D(1.1)], [[8, 10], [7, 10], HALF, [4, 10]], [], 0, 3.2),
            V([D(0.5, 20), D(0.8, 20)], [[7, 20], [3, 20], [11, 20], [5, 20]], []),
            V([D(0.75, 20), D(0.75, 20)], [[7, 10], [1, 20], [3, 10], [9, 20]], []),
            V([D(1, 8), D(1, 8)], [[5, 8], [3, 8], [7, 8], [1, 8]], [])
          ]
        }
      ],
      dreams: [[
        { text: 'Picture one floe and three holes: 0.1, 0.3 and 0.6.', rows: [['hole', [[1, 10]]], ['hole', [[3, 10]]], ['hole', [[6, 10]]], ['wood', [[1, 1]]]] },
        { text: 'One tenth, three tenths and six tenths are ten tenths: the whole floe. Cut it into 10.', rows: [['wood', bars(10, 1, 10)]] },
        { text: 'One tenth fills the first hole. Freeze 3 tenths for the second and 6 tenths for the third. Nothing is left over.', rows: [['fits', [[1, 10]]], ['fits', bars(3, 1, 10)], ['fits', bars(6, 1, 10)]] }
      ], [
        { text: 'Picture one floe and two holes. One is marked 2/5 and the other is marked 0.6.', rows: [['hole', [[2, 5, '2/5']]], ['hole', [[6, 10]]], ['wood', [[1, 1]]]] },
        { text: 'One fifth of a floe is as long as 2 tenths, so 2/5 is 4 tenths: 0.4. Cut the floe into 10.', rows: [['hole', [[2, 5, '2/5']]], ['wood', bars(10, 1, 10)]] },
        { text: 'Freeze 4 tenths for the hole marked 2/5, and 6 tenths for the hole marked 0.6. 0.4 and 0.6 make the whole floe.', rows: [['fits', bars(4, 1, 10)], ['fits', bars(6, 1, 10)]] }
      ], [
        { text: 'Picture two holes, 0.7 and 0.8, and four pieces of ice: 0.1, 0.3, 0.5 and 0.6.', rows: [['hole', [[7, 10]]], ['hole', [[8, 10]]], ['wood', [[1, 10], [3, 10], [5, 10], [6, 10]]]] },
        { text: 'Try 0.1 and 0.6 for the first hole: they make 0.7.', rows: [['fits', [[1, 10], [6, 10]]], ['wood', [[3, 10], [5, 10]]]] },
        { text: 'What is left over is 0.3 and 0.5. They make 0.8, so the second hole is filled as well.', rows: [['fits', [[1, 10], [6, 10]]], ['fits', [[3, 10], [5, 10]]]] }
      ]]
    }
  ];

  dens.forEach(function (den, i) { den.isle = ISLE; den.slot = i; den.power = 'frost'; });
  H.DENS = H.DENS.concat(dens);

  H.ISLE_TEXT[ISLE] = { name: 'Frostfell', power: 'Frost', line: 'Decimals as lengths of an ice floe', did: 'counted in tenths' };
})(typeof window !== 'undefined' ? window : globalThis);
