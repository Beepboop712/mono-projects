/* The math route through Cairn Moor: five rows of cairns and the Great Cairns, for the Stack power.

   Cairn Moor teaches data. A row of cairns is a bar graph made of flat stones: each cairn has a name plate, and its
   height says how many. The dens go from building a graph out of a tally, to reading one, to stones that each
   stand for many, to levelling the cairns into fair shares (the mean), to putting them in order and finding the
   middle one (the median) and how far the tallest stands above the shortest (the range).

   As on the other isles, every beat has five variants, one for each math level. What each level adds:
     1  up to five cairns of up to nine stones, and one stone stands for 1. Every question takes one step. The only
        scaled stones at this level are in Peat Cutters' Cairns, whose whole skill they are, and there a stone
        stands for 2. Fair shares are made by levelling, and the middle one is found among three cairns.
     2  scaled stones: one stone stands for 2 or for 5. Three to five cairns are levelled or put in order.
     3  bigger sets, up to six cairns of up to twelve stones, a stone for 2, 5 or 10, and questions in two steps:
        a line of the tally worn away, two cairns against a third, a fair share that is named as a number.
     4  the mean of three to five whole numbers, and the median of an odd row, both called by their names, and the
        range with them. The scales stop being friendly: 3, 4 and 20 turn up beside 10.
     5  a mean that does not come out whole (it ends in a half), the median of an even row (halfway between the two
        middle cairns), and a missing cairn found from a mean. Scales of 20, 25 and 50.
   Where a den's skill is too old for the lower levels, they get a simpler problem of the same kind: cairns to
   level in place of a mean to name, the middle of three or five cairns in place of a median, a fallen cairn
   found from the number in all in place of one found from a mean.
   At levels 1 to 3 the mean is called a fair share and the median the middle one, and nothing is said of the
   range: those variants carry words. The shape of a variant is set out in cairn.js.
   The checks in test/check_moor.js solve every one.

   Every den has two sets of worked examples, one for each beat in each set: dreamsWords for the variants that carry
   words (levels 1 to 3), in plain words and with the gentlest numbers, and dreams for levels 4 and 5, with the
   names, the scales and the second step those levels ask for.

   A picture for a worked example is { names, h, each, tally, spare, op, done, mark }: the cairns as they stand,
   what one stone stands for, the tally board if there is one (null for a line that is hidden), stones left lying
   beside the row, what was just done, the answer once it is known, and the places of the cairns to pick out. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var MINUS = '−', X = '×', DIV = '÷';

  var FOLDS = ['Top', 'Beck', 'Low', 'Tarn', 'Crag', 'Moss'];
  var BIRDS = ['Larks', 'Wrens', 'Rooks', 'Owls', 'Gulls', 'Kites'];
  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var PICKERS = ['Ash', 'Bryn', 'Cora', 'Dale', 'Esme', 'Finn'];
  var HILLS = ['Whin', 'Rook', 'Fell', 'Gill', 'Howe', 'Scar'];
  var GREAT = ['Dawn', 'Noon', 'Dusk', 'Moon', 'Star', 'Mist'];
  var ONE = { sheep: 'sheep', birds: 'bird', peats: 'peat' };        // one of what the stones count
  var T1 = [1, 2, 5], T = [1, 2, 5, 10], BIG = [1, 5, 10, 50], HUGE = [5, 10, 50, 100], HALF = [0.5, 1, 2, 5];

  /* lv is the math level, 1 to 5. Levels 1 to 3 speak in plain words. */
  function V(lv, names, h, more) {
    var v = { names: names.slice(0, h.length), h: h, moves: [] }, k;
    if (lv <= 3) v.words = true;
    for (k in more) if (more[k] != null) v[k] = more[k];
    if (v.tiles) v.tiles = v.tiles.slice();        // every variant has tiles of its own
    return v;
  }
  /* A graph to build from a tally, with the spare pile to build it from. */
  function build(lv, names, tally, h, spare, each, unit, more) {
    var v = V(lv, names, h, { goal: 'graph', tally: tally, moves: ['pile', 'lift'], spare: spare, each: each > 1 ? each : null, unit: unit }), k;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* The last cairn has fallen: the others are finished, and it is built from a clue. */
  function fallen(lv, names, tally, clue, spare, each) {
    var last = tally.length - 1, e = each || 1, fixed = [], i;
    for (i = 0; i < last; i++) fixed.push(i);
    return V(lv, names, tally.map(function (t, k) { return k === last ? 0 : t / e; }),
      { goal: 'graph', tally: tally, hide: [last], clue: clue, fixed: fixed, moves: ['pile'], spare: spare, each: e > 1 ? e : null });
  }
  /* Cairns that are only read, and a number asked about them. */
  function read(lv, names, h, find, tiles, each, unit) {
    return V(lv, names, h, { goal: 'number', find: find, tiles: tiles, each: each > 1 ? each : null, unit: unit });
  }
  /* Cairns to level by lifting stones across. */
  function share(lv, names, h, tail) { return V(lv, names, h, { goal: 'level', moves: ['lift'], tail: tail }); }
  /* The fair share named as a number. The stones can still be lifted across, to try it out. */
  function mean(lv, names, h, tiles, tail) { return V(lv, names, h, { goal: 'number', find: { what: 'mean' }, tiles: tiles, moves: ['lift'], tail: tail }); }
  /* Cairns to put in order, and a number asked about the row: 'median' or 'range'. */
  function order(lv, names, h, what, tiles) { return V(lv, names, h, { goal: 'number', find: { what: what }, tiles: tiles, moves: ['swap'] }); }
  /* A picture for a worked example. */
  function C(names, h, more) {
    var p = { names: names, h: h }, k;
    if (more) for (k in more) p[k] = more[k];
    return p;
  }

  /* ---------- words that depend on the numbers in play ---------- */
  function per(v) { return v.each || 1; }
  function hidden(v, i) { return (v.hide || []).indexOf(i) >= 0; }
  function both(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }
  /* "the Larks cairn", "the Larks and Wrens cairns" */
  function named(v, list) { return 'the ' + both(list.map(function (i) { return v.names[i]; })) + (list.length > 1 ? ' cairns' : ' cairn'); }
  /* "Each stone stands for 5 peats." */
  function key(v) { return 'Each stone stands for ' + per(v) + (v.unit ? ' ' + (per(v) === 1 ? ONE[v.unit] : v.unit) : '') + '.'; }
  /* "The tally: Top 4, Beck 2, Low ?." */
  function board(v) { return 'The tally: ' + v.names.map(function (n, i) { return n + ' ' + (hidden(v, i) ? '?' : v.tally[i]); }).join(', ') + '.'; }
  /* "5, 10, 15" */
  function jumps(e) { return [e, 2 * e, 3 * e].join(', '); }
  function counting(v) { return per(v) > 1 ? ' Count in ' + per(v) + 's: ' + jumps(per(v)) + ' and on.' : ''; }
  /* What a number question asks, in words. */
  function question(v) {
    var f = v.find, u = v.unit || 'stones';
    if (f.what === 'most') return 'Find the tallest cairn. How many ' + u + ' does it say?';
    if (f.what === 'least') return 'Find the shortest cairn. How many ' + u + ' does it say?';
    if (f.what === 'range') return (v.words ? 'How many more ' + u + ' does the tallest cairn say than the shortest?' : 'What is the range: how many more ' + u + ' the tallest cairn says than the shortest?');
    if (f.what === 'more') return 'How many more ' + u + (f.a.length > 1 ? ' do ' + named(v, f.a) + ' say together' : ' does ' + named(v, f.a) + ' say') + ' than ' + named(v, f.b) + (f.b.length > 1 ? ' together?' : '?');
    if (f.of && f.of.length === 1) return 'How many ' + u + ' does ' + named(v, f.of) + ' say?';
    if (f.of) return 'How many ' + u + ' do ' + named(v, f.of) + ' say together?';
    return 'How many ' + u + ' do the cairns say in all?';
  }
  /* A number to read off each of these cairns: "?", or "(? + ?)" where they are taken together. */
  function blanks(list) { return list.length > 1 ? '(' + list.map(function () { return '?'; }).join(' + ') + ')' : '?'; }
  /* The same question in short writing, for the rune. */
  function short(v) {
    var f = v.find;
    if (f.what === 'most') return 'most = ?';
    if (f.what === 'least') return 'least = ?';
    if (f.what === 'range') return v.words ? 'tallest ' + MINUS + ' shortest = ?' : 'range = ?';
    if (f.what === 'median') return v.words ? 'middle one = ?' : 'median = ?';
    if (f.what === 'mean') return v.h.join(' + ') + ' = ' + v.h.length + ' ' + X + ' ?';
    if (f.what === 'more') return f.a.length + f.b.length > 2 ? blanks(f.a) + ' ' + MINUS + ' ' + blanks(f.b) + ' = ?' : v.names[f.a[0]] + ' ' + MINUS + ' ' + v.names[f.b[0]] + ' = ?';
    if (f.of) return f.of.map(function (i) { return v.names[i]; }).join(' + ') + ' = ?';
    return 'all = ?';
  }
  function readHint(v) {
    var f = v.find;
    if (f.what === 'most' || f.what === 'least') return '{name} looks along the tops of the cairns for the one that stands ' + (f.what === 'most' ? 'highest' : 'lowest') + ', then counts its stones.' + counting(v);
    if (f.what === 'range') return '{name} finds the tallest cairn and the shortest. How many stones taller is one than the other?' + counting(v);
    if (f.what === 'more') return '{name} sets the two counts side by side. How many would the smaller one need to catch up?' + counting(v);
    if (f.of && f.of.length === 1) return '{name} finds the cairn that is asked about, and counts its stones.' + counting(v);
    if (f.of) return '{name} picks out the cairns that are asked about, and counts their stones together.' + counting(v);
    return '{name} goes cairn by cairn and keeps a running count of the stones.' + counting(v);
  }
  /* The rune of a graph: what one stone stands for, or the sum with a hole in it where a line of the tally is hidden.
     The other cairns are not added up in it: that step is the child's. */
  function graphRune(v) {
    var known = v.tally.filter(function (t, i) { return !hidden(v, i); });
    if (!v.clue) return '1 stone = ' + per(v) + (v.unit ? ' ' + (per(v) === 1 ? ONE[v.unit] : v.unit) : '');
    if (v.clue.all != null) return 'others + ? = ' + v.clue.all;
    if (v.clue.mean != null) return '(others + ?) ' + DIV + ' ' + v.h.length + ' = ' + v.clue.mean;
    return 'others ' + DIV + ' ' + known.length + ' = ?';
  }
  function buildHint(v) {
    return per(v) > 1 ? '{name} counts up a cairn in ' + per(v) + 's: ' + jumps(per(v)) + ' and on. How many stones reach the number on the tally?'
      : '{name} taps a line of the tally, then its cairn. One stone for each: count them on as you go.';
  }
  function mendHint(v) {
    return v.clue ? '{name} adds up the lines it can still read, and wonders how many are left over for the worn one.'
      : '{name} checks one cairn at a time against its line of the tally. Is it too tall, or too short?';
  }
  function fallenAsk(v) {
    var c = v.hide[0], n = v.h.length, scale = per(v) > 1 ? ' ' + key(v) : '';
    if (v.clue.all != null) return 'The Great Cairns set three trials. The first: the ' + v.names[c] + ' cairn has fallen. ' + board(v) + ' The cairns should say ' + v.clue.all + ' in all.' + scale + ' Build it from the spare pile.';
    if (v.clue.mean != null) return 'The Great Cairns set three trials. The first: the ' + v.names[c] + ' cairn has fallen. ' + board(v) + ' The mean of all ' + n + ' cairns is ' + v.clue.mean + '. Build it from the spare pile.';
    return 'The Great Cairns set three trials. The first: the ' + v.names[c] + ' cairn has fallen. ' + board(v) + ' It stood as tall as the mean of the other ' + (n - 1) + '. Build it from the spare pile.';
  }
  function fallenHint(v) {
    if (v.clue.all != null) return '{name} adds up the cairns that still stand, and wonders how many more it takes to reach the number in all.';
    if (v.clue.mean != null) return '{name} thinks backwards. If that is the mean, what must all ' + v.h.length + ' cairns say together?';
    return '{name} counts every stone on the other cairns, then shares them out equally in its head.';
  }
  function shareAsk(start) {
    return function (v) {
      if (v.goal === 'level') return start + ' Share the stones fairly: lift them across until every cairn is the same height.';
      if (v.words) return start + ' What is a fair share: how many would each cairn have if they were all level? Lift stones across to try it.';
      return start + ' What is the mean: the height of every cairn, if they were all level?' + (v.h.reduce(function (s, n) { return s + n; }, 0) % v.h.length ? ' It may not come out whole.' : '');
    };
  }
  function shareHint(v) {
    if (v.goal === 'level') return '{name} looks at the tallest cairn and the shortest. A stone from one to the other brings them closer.';
    return '{name} counts every stone, then counts the cairns. How many is that for each?' + (v.tiles.indexOf(0.5) >= 0 ? ' What is left over is shared out too.' : '');
  }
  function shareRune(v) { return v.h.join(' + ') + ' = ' + v.h.length + ' ' + X + ' ?'; }
  function middleAsk(start) {
    return function (v) {
      var swap = ' Tap two cairns to make them change places, until they climb from shortest to tallest.';
      if (v.words) return start + swap + ' How many stones has the middle one?';
      if (v.h.length % 2) return start + swap + ' What is the median: the middle cairn of the row?';
      return start + swap + ' The median lies halfway between the two middle cairns. What is it?';
    };
  }
  function middleHint(v) {
    if (v.h.length === 3) return '{name} moves the shortest cairn to the left end and the tallest to the right. Which one is left in the middle?';
    return v.h.length % 2 ? '{name} moves the shortest cairn to the left end and the tallest to the right, then does the same with the rest. Which one is left?'
      : '{name} puts them in order and counts in from both ends. Two cairns are left. What number lies halfway between them?';
  }
  function rangeAsk(start) {
    return function (v) {
      return start + (v.words ? ' How many more stones has the tallest than the shortest?' : ' What is the range: how far the tallest cairn stands above the shortest?');
    };
  }
  var RANGE_HINT = '{name} puts them in order. The shortest stands at one end and the tallest at the other. How far apart are they?';

  H.DENS = H.DENS.concat([
    {
      id: 'stack1', kind: 'den', isle: 8, slot: 0, power: 'stack', name: 'Shepherd\'s Cairns', claws: 1,
      skill: 'Building a graph',
      detail: 'A bar graph shows a count as a height. From a tally of 4, 2 and 5, build cairns of 4, 2 and 5 stones.',
      grade: 'Grades 2 to 4',
      beats: [
        {
          ask: function (v) { return 'The shepherd counted the sheep in each fold. ' + board(v) + ' ' + key(v) + ' Build a cairn for each fold from the spare pile.'; },
          hint1: buildHint,
          rune: graphRune,
          variants: [
            build(1, FOLDS, [4, 2, 5], [0, 0, 0], 14, 1, 'sheep'),
            build(2, FOLDS, [6, 10, 4, 8], [0, 0, 0, 0], 18, 2, 'sheep'),
            build(3, FOLDS, [15, 40, 25, 10, 30], [0, 0, 0, 0, 0], 28, 5, 'sheep'),
            build(4, FOLDS, [12, 28, 8, 32, 20], [0, 0, 0, 0, 0], 28, 4, 'sheep'),
            build(5, FOLDS, [50, 150, 25, 225, 75, 100], [0, 0, 0, 0, 0, 0], 28, 25, 'sheep')
          ]
        },
        {
          ask: function (v) {
            return 'The wind has knocked these cairns about. ' + board(v) + ' ' + key(v) +
              (v.clue ? ' One line has worn away, but there are ' + v.clue.all + ' sheep in all. Set every cairn right.' : ' Lift stones across, or use the spare pile, to set every cairn right.');
          },
          hint1: mendHint,
          rune: graphRune,
          variants: [
            build(1, FOLDS, [3, 6, 2, 5], [5, 4, 2, 3], 4, 1, 'sheep'),
            build(2, FOLDS, [20, 5, 35, 15], [2, 3, 7, 5], 2, 5, 'sheep'),
            build(3, FOLDS, [8, 14, 6, 20, 12], [6, 7, 1, 10, 0], 8, 2, 'sheep', { hide: [4], clue: { all: 60 } }),
            build(4, FOLDS, [9, 24, 15, 6, 27], [5, 8, 0, 4, 9], 4, 3, 'sheep', { hide: [2], clue: { all: 81 } }),
            build(5, FOLDS, [60, 140, 100, 40, 220, 80], [3, 9, 5, 4, 0, 4], 10, 20, 'sheep', { hide: [4], clue: { all: 640 } })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another tally: Top 16, Beck 4, Low 24. Read the key first: each stone stands for 4 sheep. No cairn is built yet.', cairns: C(['Top', 'Beck', 'Low'], [0, 0, 0], { each: 4, tally: [16, 4, 24] }) },
        { text: 'Count in 4s up to 16: 4, 8, 12, 16. That is 4 counts, so the Top cairn needs 4 stones, not 16.', cairns: C(['Top', 'Beck', 'Low'], [4, 0, 0], { each: 4, tally: [16, 4, 24], op: '+4' }) },
        { text: 'The Beck cairn needs 1 stone, and the Low cairn 6, because 6 counts of 4 make 24. The graph says 16, 4 and 24.', cairns: C(['Top', 'Beck', 'Low'], [4, 1, 6], { each: 4, tally: [16, 4, 24], op: '+1 +6', done: 'the graph' }) }
      ], [
        { text: 'Picture a tally with a worn line: Top 12, Beck ?, Low 18, and 51 sheep in all. Each stone stands for 3 sheep.', cairns: C(['Top', 'Beck', 'Low'], [5, 3, 6], { each: 3, tally: [12, null, 18] }) },
        { text: 'The lines that can be read say 12 + 18 = 30. Take that from 51, and 21 sheep are left for the Beck fold.', cairns: C(['Top', 'Beck', 'Low'], [5, 3, 6], { each: 3, tally: [12, null, 18], op: '51 ' + MINUS + ' 30', mark: [1] }) },
        { text: 'In 3s, 21 is 7 stones for Beck and 12 is 4 stones for Top. Lift 1 stone from Top to Beck, and add 3 from the pile.', cairns: C(['Top', 'Beck', 'Low'], [4, 7, 6], { each: 3, tally: [12, null, 18], op: '+4', done: 21 }) }
      ]],
      dreamsWords: [[
        { text: 'Picture another tally: Top 3, Beck 5, Low 2. One stone stands for 1 sheep, and no cairn is built yet.', cairns: C(['Top', 'Beck', 'Low'], [0, 0, 0], { tally: [3, 5, 2] }) },
        { text: 'Take stones from the spare pile, one for each sheep: 3 on the Top cairn, then 5 on the Beck cairn.', cairns: C(['Top', 'Beck', 'Low'], [3, 5, 0], { tally: [3, 5, 2], op: '+3 +5' }) },
        { text: 'Then 2 on the Low cairn. Every cairn matches its line of the tally: 3, 5 and 2.', cairns: C(['Top', 'Beck', 'Low'], [3, 5, 2], { tally: [3, 5, 2], op: '+2', done: 'the graph' }) }
      ], [
        { text: 'Picture cairns the wind has thrown about. The tally says Top 4, Beck 2, Low 6, but the cairns have 6, 2 and 4 stones.', cairns: C(['Top', 'Beck', 'Low'], [6, 2, 4], { tally: [4, 2, 6] }) },
        { text: 'The Top cairn is 2 too tall, and the Low cairn is 2 too short. Lift 2 stones from Top across to Low.', cairns: C(['Top', 'Beck', 'Low'], [4, 2, 6], { tally: [4, 2, 6], op: '2 across', mark: [0, 2] }) },
        { text: 'Now the cairns have 4, 2 and 6 stones, just as the tally says.', cairns: C(['Top', 'Beck', 'Low'], [4, 2, 6], { tally: [4, 2, 6], done: 'the graph' }) }
      ]]
    },
    {
      id: 'stack2', kind: 'den', isle: 8, slot: 1, power: 'stack', name: 'Birdwatch Cairns', claws: 1,
      skill: 'Reading a graph',
      detail: 'A graph answers questions: which is most, which is least, how many more, and how many in all.',
      grade: 'Grades 2 to 4',
      beats: [
        {
          ask: function (v) { return 'The bird watchers built a cairn for each kind of bird they saw. ' + key(v) + ' ' + question(v); },
          hint1: readHint,
          rune: short,
          variants: [
            read(1, BIRDS, [5, 3, 8, 6], { what: 'most' }, T1, 1, 'birds'),
            read(2, BIRDS, [6, 4, 8, 5], { what: 'least' }, T, 2, 'birds'),
            read(3, BIRDS, [4, 9, 2, 6, 8], { what: 'range' }, T, 5, 'birds'),
            read(4, BIRDS, [5, 11, 3, 7, 6, 9], { what: 'range' }, BIG, 10, 'birds'),
            read(5, BIRDS, [4, 9, 7, 2, 12, 5], { what: 'range' }, HUGE, 25, 'birds')
          ]
        },
        {
          ask: function (v) { return 'A new count. ' + key(v) + ' ' + question(v); },
          hint1: readHint,
          rune: short,
          variants: [
            read(1, BIRDS, [7, 4, 2, 6], { what: 'more', a: [0], b: [1] }, T1, 1, 'birds'),
            read(2, BIRDS, [3, 5, 2, 4], { what: 'sum' }, T, 2, 'birds'),
            read(3, BIRDS, [4, 6, 3, 7, 2], { what: 'more', a: [0, 1], b: [4] }, T, 5, 'birds'),
            read(4, BIRDS, [6, 9, 4, 11, 8, 3], { what: 'more', a: [1, 4], b: [0, 2] }, BIG, 10, 'birds'),
            read(5, BIRDS, [8, 5, 6, 11, 3, 2], { what: 'more', a: [0, 3, 5], b: [1, 2] }, HUGE, 20, 'birds')
          ]
        }
      ],
      dreams: [[
        { text: 'Picture three cairns: Larks with 3 stones, Wrens with 8, Rooks with 5. Each stone stands for 10 birds. What is the range?', cairns: C(['Larks', 'Wrens', 'Rooks'], [3, 8, 5], { each: 10 }) },
        { text: 'The Wrens cairn is the tallest: 8 stones say 80 birds. The Larks cairn is the shortest: 3 stones say 30.', cairns: C(['Larks', 'Wrens', 'Rooks'], [3, 8, 5], { each: 10, mark: [0, 1] }) },
        { text: 'The range is how far apart they are: 80 ' + MINUS + ' 30 = 50 birds. Or 5 stones taller, and 5 tens are 50.', cairns: C(['Larks', 'Wrens', 'Rooks'], [3, 8, 5], { each: 10, mark: [0, 1], op: '80 ' + MINUS + ' 30', done: 50 }) }
      ], [
        { text: 'Picture Larks with 5 stones, Wrens with 2 and Rooks with 4, at 20 birds a stone. How many more are Larks and Wrens together than Rooks?', cairns: C(['Larks', 'Wrens', 'Rooks'], [5, 2, 4], { each: 20 }) },
        { text: 'First put the two together: 5 + 2 = 7 stones. Then set them against the Rooks: 7 is 3 stones more than 4.', cairns: C(['Larks', 'Wrens', 'Rooks'], [5, 2, 4], { each: 20, mark: [0, 1], op: '7 ' + MINUS + ' 4' }) },
        { text: 'Each stone stands for 20, so count the 3 stones in 20s: 20, 40, 60. That is 60 more birds.', cairns: C(['Larks', 'Wrens', 'Rooks'], [5, 2, 4], { each: 20, mark: [0, 1], op: '3 ' + X + ' 20', done: 60 }) }
      ]],
      dreamsWords: [[
        { text: 'Picture three cairns: Larks with 4 stones, Wrens with 7, Rooks with 2. Which bird was seen most, and how many?', cairns: C(['Larks', 'Wrens', 'Rooks'], [4, 7, 2]) },
        { text: 'Look along the tops of all 3 cairns. The Wrens cairn stands highest, so wrens were seen most.', cairns: C(['Larks', 'Wrens', 'Rooks'], [4, 7, 2], { mark: [1] }) },
        { text: 'Count its stones: 7. The tallest cairn says 7 birds.', cairns: C(['Larks', 'Wrens', 'Rooks'], [4, 7, 2], { mark: [1], done: 7 }) }
      ], [
        { text: 'Picture three cairns: Larks with 6 stones, Wrens with 2, Rooks with 5. How many more larks than wrens?', cairns: C(['Larks', 'Wrens', 'Rooks'], [6, 2, 5]) },
        { text: 'Only two cairns are asked about: Larks says 6 and Wrens says 2. The Rooks cairn is left out.', cairns: C(['Larks', 'Wrens', 'Rooks'], [6, 2, 5], { mark: [0, 1] }) },
        { text: 'Wrens would need 4 more stones to catch up with Larks: 6 ' + MINUS + ' 2 = 4. There are 4 more larks.', cairns: C(['Larks', 'Wrens', 'Rooks'], [6, 2, 5], { mark: [0, 1], op: '6 ' + MINUS + ' 2', done: 4 }) }
      ]]
    },
    {
      id: 'stack3', kind: 'den', isle: 8, slot: 2, power: 'stack', name: 'Peat Cutters\' Cairns', claws: 2,
      skill: 'One stands for many',
      detail: 'When a count is big, one stone can stand for 2, 5 or 10. A cairn of 4 stones that each stand for 5 says 20.',
      grade: 'Grades 3 to 4',
      beats: [
        {
          ask: function (v) { return 'A cairn for each day of peat cutting, and far too many peats for a stone each. ' + key(v) + ' ' + question(v); },
          hint1: readHint,
          rune: function (v) { return '1 stone = ' + per(v) + ' peats'; },
          variants: [
            read(1, DAYS, [3, 5, 2], { what: 'sum', of: [1] }, T1, 2, 'peats'),
            read(2, DAYS, [4, 7, 3, 6], { what: 'sum', of: [1] }, T, 5, 'peats'),
            read(3, DAYS, [3, 6, 4, 8, 5], { what: 'sum', of: [1, 3] }, BIG, 10, 'peats'),
            read(4, DAYS, [4, 9, 3, 11, 6, 2], { what: 'more', a: [3], b: [0] }, BIG, 20, 'peats'),
            read(5, DAYS, [3, 8, 5, 9, 4, 6], { what: 'more', a: [1, 3], b: [0, 4] }, HUGE, 50, 'peats')
          ]
        },
        {
          ask: function (v) { return 'A new week of cutting. ' + board(v) + ' ' + key(v) + ' Build the cairns from the spare pile.'; },
          hint1: buildHint,
          rune: graphRune,
          variants: [
            build(1, DAYS, [4, 8, 6], [0, 0, 0], 12, 2, 'peats'),
            build(2, DAYS, [15, 30, 10, 25], [0, 0, 0, 0], 20, 5, 'peats'),
            build(3, DAYS, [70, 30, 90, 50, 20], [0, 0, 0, 0, 0], 30, 10, 'peats'),
            build(4, DAYS, [80, 120, 40, 180, 60], [0, 0, 0, 0, 0], 27, 20, 'peats'),
            build(5, DAYS, [150, 100, 350, 250, 50, 300], [0, 0, 0, 0, 0, 0], 27, 50, 'peats')
          ]
        }
      ],
      dreams: [[
        { text: 'Picture three cairns: Mon with 3 stones, Tue with 7, Wed with 5. Each stone stands for 20 peats. How many more on Tue than on Mon?', cairns: C(['Mon', 'Tue', 'Wed'], [3, 7, 5], { each: 20 }) },
        { text: 'Set the two side by side. Tue has 7 stones and Mon has 3, so Tue is 4 stones taller.', cairns: C(['Mon', 'Tue', 'Wed'], [3, 7, 5], { each: 20, mark: [0, 1] }) },
        { text: 'Count those 4 stones in 20s: 20, 40, 60, 80. That is 80 more peats. Saying 4 would be counting stones, not peats.', cairns: C(['Mon', 'Tue', 'Wed'], [3, 7, 5], { each: 20, mark: [0, 1], op: '4 ' + X + ' 20', done: 80 }) }
      ], [
        { text: 'Picture a tally: Mon 200, Tue 500. Each stone stands for 50 peats, and no cairn is built yet.', cairns: C(['Mon', 'Tue'], [0, 0], { each: 50, tally: [200, 500] }) },
        { text: 'Count in 50s up to 200: 50, 100, 150, 200. That took 4 counts, so the Mon cairn needs 4 stones.', cairns: C(['Mon', 'Tue'], [4, 0], { each: 50, tally: [200, 500], op: '+4' }) },
        { text: 'Two stones make 100, so 500 is 10 stones for the Tue cairn. The graph says 200 and 500.', cairns: C(['Mon', 'Tue'], [4, 10], { each: 50, tally: [200, 500], op: '+10', done: 'the graph' }) }
      ]],
      dreamsWords: [[
        { text: 'Picture three cairns: Mon with 2 stones, Tue with 4, Wed with 3. Each stone stands for 5 peats. How many on Tue?', cairns: C(['Mon', 'Tue', 'Wed'], [2, 4, 3], { each: 5 }) },
        { text: 'The Tue cairn has 4 stones. Count them in 5s, one count for each stone: 5, 10, 15, 20.', cairns: C(['Mon', 'Tue', 'Wed'], [2, 4, 3], { each: 5, mark: [1] }) },
        { text: '4 stones that each stand for 5 say 20 peats. Saying 4 would be counting stones, not peats.', cairns: C(['Mon', 'Tue', 'Wed'], [2, 4, 3], { each: 5, mark: [1], op: '4 ' + X + ' 5', done: 20 }) }
      ], [
        { text: 'Picture a tally: Mon 10, Tue 12. Each stone stands for 2 peats, and no cairn is built yet.', cairns: C(['Mon', 'Tue'], [0, 0], { each: 2, tally: [10, 12] }) },
        { text: 'Count in 2s up to 10: 2, 4, 6, 8, 10. That took 5 counts, so the Mon cairn needs 5 stones.', cairns: C(['Mon', 'Tue'], [5, 0], { each: 2, tally: [10, 12], op: '+5' }) },
        { text: 'One more count of 2 makes 12, so the Tue cairn needs 6 stones. The graph says 10 and 12.', cairns: C(['Mon', 'Tue'], [5, 6], { each: 2, tally: [10, 12], op: '+6', done: 'the graph' }) }
      ]]
    },
    {
      id: 'stack4', kind: 'den', isle: 8, slot: 3, power: 'stack', name: 'Bilberry Cairns', claws: 2,
      skill: 'Fair shares and the mean',
      detail: 'Level the cairns and every one has a fair share. That height is the mean: 2, 6 and 4 level out at 4.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: shareAsk('Each picker stacked a stone for every basket of bilberries.'),
          hint1: shareHint,
          rune: shareRune,
          variants: [
            share(1, PICKERS, [2, 6]),
            share(2, PICKERS, [1, 5, 6]),
            mean(3, PICKERS, [2, 9, 4, 8, 7], T),
            mean(4, PICKERS, [6, 9, 3, 10], T),
            mean(5, PICKERS, [3, 8, 6, 9], HALF)
          ]
        },
        {
          ask: shareAsk('Another day of picking, and more baskets.'),
          hint1: shareHint,
          rune: shareRune,
          variants: [
            share(1, PICKERS, [2, 3, 7]),
            share(2, PICKERS, [2, 8, 7, 3]),
            mean(3, PICKERS, [4, 10, 2, 9, 8, 9], T),
            mean(4, PICKERS, [8, 11, 2, 9, 5], T),
            mean(5, PICKERS, [4, 9, 2, 10, 3, 5], HALF)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture three cairns with 2, 6 and 4 stones. What is the mean?', cairns: C(['Ash', 'Bryn', 'Cora'], [2, 6, 4]) },
        { text: 'Level them. The tallest has 6 and the shortest has 2, so lift 2 stones from the tall one to the short one. Now each has 4.', cairns: C(['Ash', 'Bryn', 'Cora'], [4, 4, 4], { op: '2 across', mark: [0, 1] }) },
        { text: 'Every cairn has 4 stones. The mean is 4: the height they all reach when they are level.', cairns: C(['Ash', 'Bryn', 'Cora'], [4, 4, 4], { done: 4 }) }
      ], [
        { text: 'Picture four cairns with 1, 3, 8 and 2 stones. What is the mean? It can be found without lifting a stone.', cairns: C(['Ash', 'Bryn', 'Cora', 'Dale'], [1, 3, 8, 2]) },
        { text: 'Count every stone: 1 + 3 + 8 + 2 = 14. Share 14 between 4 cairns: 3 each uses 12, and 2 stones are left over.', cairns: C(['Ash', 'Bryn', 'Cora', 'Dale'], [3, 3, 3, 3], { spare: 2, op: '14 ' + DIV + ' 4' }) },
        { text: 'Share the 2 left over as well: half a stone for each of the 4 cairns. The mean is 3½.', cairns: C(['Ash', 'Bryn', 'Cora', 'Dale'], [3, 3, 3, 3], { spare: 2, done: '3½' }) }
      ]],
      dreamsWords: [[
        { text: 'Picture three cairns with 2, 6 and 4 stones. They should all be the same height.', cairns: C(['Ash', 'Bryn', 'Cora'], [2, 6, 4]) },
        { text: 'The tallest has 6 and the shortest has 2. Lift 2 stones from the tall one across to the short one, and each has 4.', cairns: C(['Ash', 'Bryn', 'Cora'], [4, 4, 4], { op: '2 across', mark: [0, 1] }) },
        { text: 'Every cairn has 4 stones. They are level, and 4 each is a fair share.', cairns: C(['Ash', 'Bryn', 'Cora'], [4, 4, 4], { done: 4 }) }
      ], [
        { text: 'Picture three cairns with 1, 3 and 8 stones. What is a fair share? It can be found without lifting a stone.', cairns: C(['Ash', 'Bryn', 'Cora'], [1, 3, 8]) },
        { text: 'Count every stone: 1 + 3 + 8 = 12. There are 3 cairns to share them between.', cairns: C(['Ash', 'Bryn', 'Cora'], [1, 3, 8], { op: '1 + 3 + 8' }) },
        { text: '12 stones shared between 3 cairns is 4 each. A fair share is 4.', cairns: C(['Ash', 'Bryn', 'Cora'], [4, 4, 4], { op: '12 ' + DIV + ' 3', done: 4 }) }
      ]]
    },
    {
      id: 'stack5', kind: 'den', isle: 8, slot: 4, power: 'stack', name: 'Stepping Cairns', claws: 3,
      skill: 'The middle one',
      detail: 'Put the numbers in order. The middle one is the median, and from the smallest to the biggest is the range.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: middleAsk('These cairns were stacked in any old order.'),
          hint1: middleHint,
          rune: short,
          variants: [
            order(1, HILLS, [7, 2, 4], 'median', T1),
            order(2, HILLS, [5, 1, 8, 3, 6], 'median', T),
            order(3, HILLS, [9, 4, 12, 7, 10], 'median', T),
            order(4, HILLS, [7, 3, 11, 5, 8], 'median', T),
            order(5, HILLS, [6, 11, 3, 9, 4, 7], 'median', HALF)
          ]
        },
        {
          ask: rangeAsk('A new row, out of order again. Tap two cairns to make them change places.'),
          hint1: RANGE_HINT,
          rune: short,
          variants: [
            order(1, HILLS, [3, 7, 5], 'range', T1),
            order(2, HILLS, [5, 9, 1, 6, 3], 'range', T),
            order(3, HILLS, [8, 3, 11, 5, 12, 6], 'range', T),
            order(4, HILLS, [6, 2, 10, 4, 11], 'range', T),
            order(5, HILLS, [6, 12, 5, 9, 1, 10], 'range', T)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture five cairns with 5, 2, 8, 6 and 3 stones. What is the median?', cairns: C(['Whin', 'Rook', 'Fell', 'Gill', 'Howe'], [5, 2, 8, 6, 3]) },
        { text: 'Swap cairns until they climb like steps: 2, 3, 5, 6, 8. The middle of a row means nothing until it is in order.', cairns: C(['Rook', 'Howe', 'Whin', 'Gill', 'Fell'], [2, 3, 5, 6, 8], { op: 'in order' }) },
        { text: 'Count in from both ends to the middle cairn: 5. The median is 5. An even row has two middle cairns: go halfway between.', cairns: C(['Rook', 'Howe', 'Whin', 'Gill', 'Fell'], [2, 3, 5, 6, 8], { mark: [2], done: 5 }) }
      ], [
        { text: 'Picture three cairns with 3, 9 and 6 stones. What is the range?', cairns: C(['Whin', 'Rook', 'Fell'], [3, 9, 6]) },
        { text: 'Put them in order: 3, 6, 9. The shortest stands at one end and the tallest at the other.', cairns: C(['Whin', 'Fell', 'Rook'], [3, 6, 9], { op: 'in order', mark: [0, 2] }) },
        { text: 'The tallest says 9 and the shortest says 3. 9 ' + MINUS + ' 3 = 6, so the range is 6.', cairns: C(['Whin', 'Fell', 'Rook'], [3, 6, 9], { mark: [0, 2], op: '9 ' + MINUS + ' 3', done: 6 }) }
      ]],
      dreamsWords: [[
        { text: 'Picture three cairns with 5, 2 and 8 stones. Which number belongs in the middle?', cairns: C(['Whin', 'Rook', 'Fell'], [5, 2, 8]) },
        { text: 'Swap two cairns so that they climb like steps: 2, 5, 8. The middle of a row means nothing until it is in order.', cairns: C(['Rook', 'Whin', 'Fell'], [2, 5, 8], { op: 'in order' }) },
        { text: 'Now the cairn in the middle has 5 stones. The middle one is 5.', cairns: C(['Rook', 'Whin', 'Fell'], [2, 5, 8], { mark: [1], done: 5 }) }
      ], [
        { text: 'Picture three cairns with 3, 9 and 6 stones. How many more has the tallest than the shortest?', cairns: C(['Whin', 'Rook', 'Fell'], [3, 9, 6]) },
        { text: 'Put them in order: 3, 6, 9. The shortest stands at one end and the tallest at the other.', cairns: C(['Whin', 'Fell', 'Rook'], [3, 6, 9], { op: 'in order', mark: [0, 2] }) },
        { text: 'The tallest has 9 and the shortest has 3. 9 ' + MINUS + ' 3 = 6, so the tallest has 6 more.', cairns: C(['Whin', 'Fell', 'Rook'], [3, 6, 9], { mark: [0, 2], op: '9 ' + MINUS + ' 3', done: 6 }) }
      ]]
    },
    {
      id: 'stackElder', kind: 'elder', isle: 8, power: 'stack', name: 'The Great Cairns', claws: 3,
      skill: 'Mean, median and range',
      detail: 'One tall cairn pulls the mean up and leaves the median where it was. A missing number can be found from a mean.',
      grade: 'Grades 5 to 7',
      beats: [
        {
          ask: fallenAsk,
          hint1: fallenHint,
          rune: graphRune,
          variants: [
            fallen(1, GREAT, [3, 5, 2, 6], { all: 16 }, 9),
            fallen(2, GREAT, [6, 10, 4, 14], { all: 34 }, 10, 2),
            fallen(3, GREAT, [20, 35, 10, 25, 45], { all: 135 }, 12, 5),
            fallen(4, GREAT, [7, 10, 3, 4, 6], { meanOf: [0, 1, 2, 3] }, 10),
            fallen(5, GREAT, [4, 9, 6, 3, 8], { mean: 6 }, 12)
          ]
        },
        {
          ask: middleAsk('The second trial: one cairn towers over the rest.'),
          hint1: middleHint,
          rune: short,
          variants: [
            order(1, GREAT, [9, 1, 2], 'median', T1),
            order(2, GREAT, [2, 11, 1, 3, 3], 'median', T),
            order(3, GREAT, [2, 12, 1, 3, 2], 'median', T),
            order(4, GREAT, [5, 12, 4, 5, 4], 'median', T),
            order(5, GREAT, [3, 12, 1, 4, 2, 5], 'median', HALF)
          ]
        },
        {
          ask: shareAsk('The last trial: the same cairns, standing in order.'),
          hint1: shareHint,
          rune: shareRune,
          variants: [
            share(1, GREAT, [1, 2, 9], 'The middle one was 2: the tall cairn had stones to spare.'),
            share(2, GREAT, [1, 2, 3, 3, 11], 'The middle one was 3: the tall cairn had stones to spare.'),
            mean(3, GREAT, [1, 2, 2, 3, 12], T, 'The middle one was 2: the tall cairn lifts the fair share, and the middle stays put.'),
            mean(4, GREAT, [4, 4, 5, 5, 12], T, 'The median was 5: one tall cairn pulls the mean up, and the median stays put.'),
            mean(5, GREAT, [1, 2, 3, 4, 5, 12], HALF, 'The median was 3½: one tall cairn pulls the mean up, and the median stays put.')
          ]
        }
      ],
      dreams: [[
        { text: 'Picture four cairns. Three stand with 3, 6 and 2 stones, one has fallen, and the mean of all four is 5.', cairns: C(['Dawn', 'Noon', 'Dusk', 'Moon'], [3, 6, 2, 0], { tally: [3, 6, 2, null] }) },
        { text: 'A mean of 5 on four cairns makes 4 ' + X + ' 5 = 20 stones in all. The three that stand have 3 + 6 + 2 = 11.', cairns: C(['Dawn', 'Noon', 'Dusk', 'Moon'], [3, 6, 2, 0], { tally: [3, 6, 2, null], op: '20 ' + MINUS + ' 11' }) },
        { text: '20 ' + MINUS + ' 11 = 9, so the fallen cairn needs 9 stones. It is taller than the mean, because the others are short.', cairns: C(['Dawn', 'Noon', 'Dusk', 'Moon'], [3, 6, 2, 9], { tally: [3, 6, 2, null], op: '+9', done: 9 }) }
      ], [
        { text: 'Picture five cairns with 2, 9, 1, 2 and 1 stones. One towers over the rest. What is the median?', cairns: C(['Dawn', 'Noon', 'Dusk', 'Moon', 'Star'], [2, 9, 1, 2, 1]) },
        { text: 'Put them in order: 1, 1, 2, 2, 9. The tall cairn goes to the far end, out of the way.', cairns: C(['Dusk', 'Star', 'Dawn', 'Moon', 'Noon'], [1, 1, 2, 2, 9], { op: 'in order' }) },
        { text: 'Count in from both ends to the middle cairn: 2. The median is 2, however tall the last cairn grows.', cairns: C(['Dusk', 'Star', 'Dawn', 'Moon', 'Noon'], [1, 1, 2, 2, 9], { mark: [2], done: 2 }) }
      ], [
        { text: 'Picture the same five cairns in order: 1, 1, 2, 2 and 9 stones. What is the mean?', cairns: C(['Dusk', 'Star', 'Dawn', 'Moon', 'Noon'], [1, 1, 2, 2, 9]) },
        { text: 'Count every stone: 1 + 1 + 2 + 2 + 9 = 15. Share 15 between 5 cairns: 3 each.', cairns: C(['Dusk', 'Star', 'Dawn', 'Moon', 'Noon'], [3, 3, 3, 3, 3], { op: '15 ' + DIV + ' 5' }) },
        { text: 'The mean is 3, but the median was 2. The tall cairn gave its stones to all the others, and that pulled the mean up.', cairns: C(['Dusk', 'Star', 'Dawn', 'Moon', 'Noon'], [3, 3, 3, 3, 3], { done: 3 }) }
      ]],
      dreamsWords: [[
        { text: 'Picture three cairns. Two stand with 2 and 5 stones, one has fallen, and the tally says 10 stones in all.', cairns: C(['Dawn', 'Noon', 'Dusk'], [2, 5, 0], { tally: [2, 5, null] }) },
        { text: 'The two that stand have 2 + 5 = 7 stones. How many more make 10?', cairns: C(['Dawn', 'Noon', 'Dusk'], [2, 5, 0], { tally: [2, 5, null], op: '10 ' + MINUS + ' 7' }) },
        { text: '10 ' + MINUS + ' 7 = 3, so the fallen cairn needs 3 stones. Now the cairns say 10 in all.', cairns: C(['Dawn', 'Noon', 'Dusk'], [2, 5, 3], { tally: [2, 5, null], op: '+3', done: 3 }) }
      ], [
        { text: 'Picture three cairns with 2, 10 and 3 stones. One towers over the rest. Which number belongs in the middle?', cairns: C(['Dawn', 'Noon', 'Dusk'], [2, 10, 3]) },
        { text: 'Put them in order: 2, 3, 10. The tall cairn goes to the far end, out of the way.', cairns: C(['Dawn', 'Dusk', 'Noon'], [2, 3, 10], { op: 'in order' }) },
        { text: 'The cairn in the middle has 3 stones. The middle one is 3, however tall the last cairn grows.', cairns: C(['Dawn', 'Dusk', 'Noon'], [2, 3, 10], { mark: [1], done: 3 }) }
      ], [
        { text: 'Picture the same three cairns in order: 2, 3 and 10 stones. Now share the stones fairly.', cairns: C(['Dawn', 'Dusk', 'Noon'], [2, 3, 10]) },
        { text: 'Lift stones from the tall cairn across to the short ones: 3 to the first and 2 to the second.', cairns: C(['Dawn', 'Dusk', 'Noon'], [5, 5, 5], { op: '5 across', mark: [2] }) },
        { text: 'Every cairn has 5 stones. A fair share is 5, but the middle one was 3: the tall cairn had stones to spare.', cairns: C(['Dawn', 'Dusk', 'Noon'], [5, 5, 5], { done: 5 }) }
      ]]
    }
  ]);

  /* What the isle teaches, for the journal. The isles are numbered from 0, and Cairn Moor is isle 8. */
  H.ISLE_TEXT[8] = { name: 'Cairn Moor', power: 'Stack', line: 'Graphs, the mean and the median, in cairns of flat stones', did: 'stacked' };
})(typeof window !== 'undefined' ? window : globalThis);
