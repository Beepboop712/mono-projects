/* The math route along Longstrand: five piers and the Great Pier, for the Leap power.

   Longstrand teaches adding and subtracting as leaps along a number line. Every pier asks the same thing in a new
   way: the hatchling stands on one mark and a lantern hangs at another, so which jumps make the leap between them?
   What changes from pier to pier is how the leap is found: by counting on, by counting back, by leaping past and
   stepping back, by working out how far apart two numbers are, by choosing the nearer of two round numbers, or by
   undoing a journey to find where it began.

   As on the other isles, every beat has five variants, one for each math level. What each level adds:
     level 1  numbers up to 100, with jumps of ten and of one
     level 2  numbers up to 1,000: jumps of a hundred come in, and every beat has a leap that crosses a
              hundred or lands on one
     level 3  numbers up to 10,000: jumps of a thousand come in, and every beat has a leap that crosses a
              thousand or lands on one
     level 4  tenths and hundredths: the marks of a pier are 0.1 apart or 0.01 apart, and every pier of the
              route has a beat of each
     level 5  numbers below zero: every pier has marks with a minus sign, and every beat has a leap that crosses
              zero. Twin Lantern Pier is the one exception: there the hatchling stands below zero, and the
              nearest round number is asked for.
   The shape of a variant is set out in line.js. The checks in test/check_strand.js solve every one.

   A worked example is three pictures of another pier. Each picture is a variant in little, drawn by the same
   lineMarks as the pier itself: { ends, post, at, lamps, blank, trip }, with at for where the hatchling stands in
   that picture. To these it adds lit (which lanterns are alight), from and hops (the jumps drawn so far, as arcs
   that begin at the mark `from`, each landing with its number), and half (a mark picked out with its number). */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};
  var num = H.lineNum;

  /* at: where the hatchling stands. lamps: where the lanterns hang. tiles: the jumps on offer. ends: the first and
     last mark of the pier. post: a post stands at every multiple of this. more: step, cap, blank, near. */
  function V(at, lamps, tiles, ends, post, more) {
    var v = { at: at, lamps: lamps, tiles: tiles.slice(), ends: ends, post: post }, k;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* A journey that ended where the hatchling stands. The lantern hangs where it began, hidden, on a blank pier. */
  function J(at, trip, tiles, ends, post, more) {
    var began = trip.reduce(function (mark, leg) { return H.lineAdd(mark, -leg); }, at), v = V(at, [began], tiles, ends, post, more);
    v.trip = trip; v.blank = true;
    return v;
  }
  /* A picture for a worked example: a stretch of pier with a post at every ten, the mark the hatchling stands on,
     and the lanterns. more: lit, from, hops, half, blank, trip. */
  function P(ends, at, lamps, more) {
    var p = { ends: ends, post: 10, at: at, lamps: lamps, lit: lamps.map(function () { return false; }), from: at, hops: [] }, k;
    if (more) for (k in more) p[k] = more[k];
    return p;
  }
  function rune(v, m) { return H.lineRune(v, m); }
  /* The names of the biggest and the smallest jump on offer: ['tens', 'ones']. */
  function sizes(v) {
    var all = v.tiles.map(Math.abs).sort(function (a, b) { return b - a; });
    return [H.lineUnit(all[0], true), H.lineUnit(all[all.length - 1], true)];
  }
  /* What the posts of a pier stand at every one of: "ten", "whole number". */
  function postName(v) { var u = H.lineUnit(v.post); return u === 'one' ? 'whole number' : u; }
  function holds(v) { return v.cap === 1 ? '1 tile' : v.cap + ' tiles'; }
  /* A journey in words: "went 30 forward, then 4 back". */
  function went(v) { return 'went ' + v.trip.map(function (leg) { return H.lineJumpWords(leg); }).join(', then '); }

  var TEN = { step: 10 }, HUNDRED = { step: 100 }, TENTH = { step: 0.1 }, HUNDREDTH = { step: 0.01 };
  var MIST = { blank: true }, MIST10 = { blank: true, step: 10 }, MIST100 = { blank: true, step: 100 }, MIST_T = { blank: true, step: 0.1 }, MIST_H = { blank: true, step: 0.01 };
  var NEAR = { near: true }, NEAR10 = { near: true, step: 10 }, NEAR_T = { near: true, step: 0.1 }, NEAR_H = { near: true, step: 0.01 };
  /* The four jumps of a pier whose big jump is ten times its small one. */
  var ONES = [10, 1, -1, -10], TENS = [100, 10, -10, -100], HUNDREDS = [1000, 100, -100, -1000], TENTHS = [1, 0.1, -0.1, -1], HUNDREDTHS = [0.1, 0.01, -0.01, -0.1];

  var UNDO = '{name} would go back the way the journey came. A jump forward is undone by a jump back of the same size.';
  var UNDO_BACK = 'This journey went backwards. {name} would undo it with jumps forward of the same size.';
  var UNDO_TWO = '{name} would undo the journey one part at a time, each part the other way round.';

  var dens = [
    {
      id: 'leap1', kind: 'den', name: 'Cockle Pier', isle: 6, slot: 0, power: 'leap', claws: 1,
      skill: 'Counting on',
      detail: 'Adding is counting on along a number line, tens first and then ones: 45 + 32 is 3 tens and 2 ones on from 45.',
      grade: 'Grades 2 to 7',
      beats: [
        {
          ask: function (v) { return '{name} stands on ' + num(v.at) + ' and a dark lantern hangs at ' + num(v.lamps[0]) + '. Choose jump tiles that reach it exactly, then leap.'; },
          hint1: function (v) { var s = sizes(v); return '{name} would count on from ' + num(v.at) + ' in ' + s[0] + ' while the lantern is still ahead, and then in ' + s[1] + '.'; },
          rune: rune,
          variants: [
            V(36, [59], [10, 1], [30, 70], 10),
            V(360, [590], [100, 10], [300, 700], 100, TEN),
            V(2700, [5200], [1000, 100], [2000, 6000], 1000, HUNDRED),
            V(2.4, [4.7], [1, 0.1], [2, 6], 1, TENTH),
            V(-14, [9], [10, 1], [-20, 20], 10)
          ]
        },
        {
          ask: function (v) {
            return 'Two lanterns now, at ' + num(v.lamps[0]) + ' and at ' + num(v.lamps[1]) + '. {name} stands on ' + num(v.at) + '. After the first, the next leap begins from the mark where {name} has landed.';
          },
          hint1: 'One lantern at a time. {name} counts on to the first, lands there, and then counts on again from that mark.',
          rune: rune,
          variants: [
            V(27, [41, 65], ONES, [20, 70], 10),
            V(178, [202, 225], ONES, [170, 230], 10),
            V(3870, [4120, 4350], TENS, [3800, 4400], 100, TEN),
            V(3.36, [3.59, 4.02], HUNDREDTHS, [3.3, 4.1], 0.1, HUNDREDTH),
            V(-32, [-8, 17], ONES, [-40, 20], 10)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another pier. The hatchling stands on 45, and a lantern hangs at 77.', pier: P([40, 80], 45, [77]) },
        { text: 'Count on in tens while the lantern is still ahead: 55, 65, 75. That is 3 tens.', pier: P([40, 80], 45, [77], { hops: [10, 10, 10] }) },
        { text: 'Then count on in ones: 76, 77. That is 2 ones. 3 tens and 2 ones make a leap of 32.', pier: P([40, 80], 77, [77], { lit: [true], from: 45, hops: [10, 10, 10, 1, 1] }) }
      ]]
    },
    {
      id: 'leap2', kind: 'den', name: 'Ebb Tide Pier', isle: 6, slot: 1, power: 'leap', claws: 1,
      skill: 'Counting back',
      detail: 'Taking away is counting back along a number line, tens first and then ones: 64 − 22 is 2 tens and 2 ones back from 64.',
      grade: 'Grades 2 to 7',
      beats: [
        {
          ask: function (v) { return 'This lantern hangs behind {name}, at ' + num(v.lamps[0]) + '. {name} stands on ' + num(v.at) + '. The tiles with a minus sign leap backwards.'; },
          hint1: function (v) { var s = sizes(v); return '{name} would count back from ' + num(v.at) + ' in ' + s[0] + ' while the lantern is still behind, and then in ' + s[1] + '.'; },
          rune: rune,
          variants: [
            V(73, [41], [-10, -1], [30, 80], 10),
            V(840, [520], [-100, -10], [400, 900], 100, TEN),
            V(6300, [3800], [-1000, -100], [3000, 7000], 1000, HUNDRED),
            V(5.2, [2.8], [-1, -0.1], [2, 6], 1, TENTH),
            V(12, [-21], [-10, -1], [-30, 20], 10)
          ]
        },
        {
          ask: function (v) {
            return 'Two lanterns, both behind {name}: at ' + num(v.lamps[0]) + ' and at ' + num(v.lamps[1]) + '. {name} stands on ' + num(v.at) + '. Count back again from wherever {name} lands.';
          },
          hint1: 'One lantern at a time. {name} counts back to the first, lands there, and then counts back again from that mark.',
          rune: rune,
          variants: [
            V(85, [61, 48], ONES, [40, 90], 10),
            V(312, [288, 265], ONES, [260, 320], 10),
            V(5130, [4880, 4650], TENS, [4600, 5200], 100, TEN),
            V(6.14, [5.9, 5.67], HUNDREDTHS, [5.6, 6.2], 0.1, HUNDREDTH),
            V(17, [-6, -31], ONES, [-40, 20], 10)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another pier. The hatchling stands on 64, and the lantern hangs behind it, at 42.', pier: P([40, 70], 64, [42]) },
        { text: 'Count back in tens while the lantern is still behind: 54, 44. That is 2 tens.', pier: P([40, 70], 64, [42], { hops: [-10, -10] }) },
        { text: 'Then count back in ones: 43, 42. That is 2 ones. 2 tens and 2 ones make a leap of 22 back.', pier: P([40, 70], 42, [42], { lit: [true], from: 64, hops: [-10, -10, -1, -1] }) }
      ]]
    },
    {
      id: 'leap3', kind: 'den', name: 'Springboard Pier', isle: 6, slot: 2, power: 'leap', claws: 2,
      skill: 'Leap past, step back',
      detail: 'One long jump and a short step back can do the work of many small jumps: adding 98 is adding 100 and taking 2 away.',
      grade: 'Grades 2 to 7',
      beats: [
        {
          ask: function (v) {
            return '{name} stands on ' + num(v.at) + ' and the lantern hangs at ' + num(v.lamps[0]) + '. But one leap here holds only ' + holds(v) + '. Find a short way to make the leap.';
          },
          hint1: '{name} would take big jumps until the lantern is just behind, and then step back to it.',
          rune: rune,
          variants: [
            V(37, [46], [10, 1, -1], [30, 60], 10, { cap: 2 }),
            V(245, [344], [100, 10, 1, -1], [240, 350], 10, { cap: 2 }),
            V(2480, [3470], [1000, 100, 10, -10], [2400, 3500], 100, { cap: 2, step: 10 }),
            V(5.6, [6.5], [1, 0.1, -0.1], [5, 7], 1, { cap: 2, step: 0.1 }),
            V(-6, [13], [10, 1, -1], [-10, 20], 10, { cap: 3 })
          ]
        },
        {
          ask: function (v) {
            return 'Now the lantern hangs behind {name}, at ' + num(v.lamps[0]) + '. {name} stands on ' + num(v.at) + '. One leap holds only ' + holds(v) + ' here.';
          },
          hint1: '{name} would take big jumps back until the lantern is just ahead, and then step forward to it.',
          rune: rune,
          variants: [
            V(64, [45], [-10, -1, 1], [40, 70], 10, { cap: 3 }),
            V(620, [430], [-100, -10, 10], [400, 700], 100, { cap: 3, step: 10 }),
            V(5200, [3300], [-1000, -100, 100], [3000, 6000], 1000, { cap: 3, step: 100 }),
            V(4.25, [3.26], [-1, -0.1, -0.01, 0.01], [3.2, 4.3], 0.1, { cap: 2, step: 0.01 }),
            V(7, [-22], [-10, -1, 1], [-30, 10], 10, { cap: 4 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another pier. The hatchling stands on 45, the lantern hangs at 53, and one leap holds only 3 tiles.', pier: P([40, 60], 45, [53]) },
        { text: 'Counting on in ones would take too many tiles. So leap a whole ten first: it lands on 55, just past the lantern.', pier: P([40, 60], 45, [53], { hops: [10] }) },
        { text: 'Then step back from 55: 54, 53. A jump of 10 and 2 steps back make a leap of 8, in only 3 tiles.', pier: P([40, 60], 53, [53], { lit: [true], from: 45, hops: [10, -1, -1] }) }
      ], [
        { text: 'Picture a lantern that hangs behind the hatchling, at 54. The hatchling stands on 72, and one leap holds only 4 tiles.', pier: P([50, 80], 72, [54]) },
        { text: 'Leap back 2 whole tens: 62, 52. That lands just past the lantern.', pier: P([50, 80], 72, [54], { hops: [-10, -10] }) },
        { text: 'Then step forward from 52: 53, 54. Back 20 and forward 2 make a leap of 18 back, in only 4 tiles.', pier: P([50, 80], 54, [54], { lit: [true], from: 72, hops: [-10, -10, 1, 1] }) }
      ]]
    },
    {
      id: 'leap4', kind: 'den', name: 'Sea Mist Pier', isle: 6, slot: 3, power: 'leap', claws: 2,
      skill: 'How far apart',
      detail: 'The difference between two numbers is how far apart they are. From 47 up to 82 is 3, then 30, then 2: that is 35.',
      grade: 'Grades 2 to 7',
      beats: [
        {
          ask: function (v) {
            return 'Sea mist hides the numbers on the posts. {name} stands on ' + num(v.at) + ' and the lantern hangs at ' + num(v.lamps[0]) + '. How far apart are they? Leap exactly that far.';
          },
          hint1: function (v) { return 'A post stands at every ' + postName(v) + '. {name} would count up to the next post, on from post to post, and then the last marks to the lantern.'; },
          rune: rune,
          variants: [
            V(38, [62], ONES, [30, 70], 10, MIST),
            V(380, [630], TENS, [300, 700], 100, MIST10),
            V(2800, [5300], HUNDREDS, [2000, 6000], 1000, MIST100),
            V(1.8, [4.2], TENTHS, [1, 5], 1, MIST_T),
            V(-8, [15], ONES, [-20, 20], 10, MIST)
          ]
        },
        {
          ask: function (v) {
            return 'The mist again, and this lantern hangs behind {name}. It is at ' + num(v.lamps[0]) + ' and {name} stands on ' + num(v.at) + '. How far back is it?';
          },
          hint1: function (v) { return 'A post stands at every ' + postName(v) + '. {name} would count down to the post just behind, back from post to post, and then the last marks to the lantern.'; },
          rune: rune,
          variants: [
            V(75, [49], ONES, [40, 80], 10, MIST),
            V(730, [470], TENS, [400, 800], 100, MIST10),
            V(7100, [4700], HUNDREDS, [4000, 8000], 1000, MIST100),
            V(3.52, [3.27], HUNDREDTHS, [3.2, 3.6], 0.1, MIST_H),
            V(13, [-12], ONES, [-20, 20], 10, MIST)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture a pier in the mist. The hatchling stands on 47 and the lantern hangs at 82. How far apart are they?', pier: P([40, 90], 47, [82], { blank: true }) },
        { text: 'Count up to the next post: from 47 to 50 is 3. Then go from post to post: 60, 70, 80. That is 30 more.', pier: P([40, 90], 47, [82], { blank: true, hops: [3, 10, 10, 10] }) },
        { text: 'From 80 to the lantern at 82 is 2 more. 3 and 30 and 2 make 35, so the leap is 35.', pier: P([40, 90], 82, [82], { blank: true, lit: [true], from: 47, hops: [3, 10, 10, 10, 2] }) }
      ], [
        { text: 'Picture another pier in the mist. The hatchling stands on 63, and the lantern hangs behind it, at 36.', pier: P([30, 70], 63, [36], { blank: true }) },
        { text: 'Count down to the post just behind: from 63 to 60 is 3. Then go from post to post: 50, 40. That is 20 more.', pier: P([30, 70], 63, [36], { blank: true, hops: [-3, -10, -10] }) },
        { text: 'From 40 down to the lantern at 36 is 4 more. 3 and 20 and 4 make 27, so the leap is 27 back.', pier: P([30, 70], 36, [36], { blank: true, lit: [true], from: 63, hops: [-3, -10, -10, -4] }) }
      ]]
    },
    {
      id: 'leap5', kind: 'den', name: 'Twin Lantern Pier', isle: 6, slot: 4, power: 'leap', claws: 3,
      skill: 'The nearest round number',
      detail: 'Rounding finds the nearest round number. 88 lies between 80 and 90 and is nearer to 90, so to the nearest ten it is 90.',
      grade: 'Grades 3 to 6',
      beats: [
        {
          ask: function (v) {
            return 'Lanterns hang at both ends of this pier, at ' + num(v.lamps[0]) + ' and at ' + num(v.lamps[1]) + '. {name} stands between them, on ' + num(v.at) + '. Only the nearest lantern will light. Leap to it.';
          },
          hint1: '{name} counts the marks to the lantern ahead, and the marks to the lantern behind. Which count is smaller?',
          rune: rune,
          variants: [
            V(57, [50, 60], [1, -1], [50, 60], 10, NEAR),
            V(370, [300, 400], [10, -10], [300, 400], 100, NEAR10),
            V(2960, [2900, 3000], [10, -10], [2900, 3000], 100, NEAR10),
            V(3.7, [3, 4], [0.1, -0.1], [3, 4], 1, NEAR_T),
            V(-4, [-10, 0], [1, -1], [-10, 0], 10, NEAR)
          ]
        },
        {
          ask: function (v) {
            return 'Another pier, with lanterns at ' + num(v.lamps[0]) + ' and at ' + num(v.lamps[1]) + '. {name} stands on ' + num(v.at) + '. Which lantern is nearest this time?';
          },
          hint1: 'The nearest lantern is not always the one ahead. {name} counts the marks each way.',
          rune: rune,
          variants: [
            V(62, [60, 70], [1, -1], [60, 70], 10, NEAR),
            V(442, [400, 500], ONES, [400, 500], 100, NEAR),
            V(6430, [6000, 7000], TENS, [6000, 7000], 1000, NEAR10),
            V(2.43, [2.4, 2.5], [0.01, -0.01], [2.4, 2.5], 0.1, NEAR_H),
            V(-36, [-40, -30], [1, -1], [-40, -30], 10, NEAR)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another pier. Lanterns hang at its ends, at 80 and at 90, and the hatchling stands on 88.', pier: P([80, 90], 88, [80, 90]) },
        { text: 'The mark halfway between 80 and 90 is 85. The hatchling stands past it, so 90 is the nearest.', pier: P([80, 90], 88, [80, 90], { half: 85 }) },
        { text: 'From 88 on to 90 is 2, and back to 80 would be 8. Leap 2 forward: to the nearest ten, 88 is 90.', pier: P([80, 90], 90, [80, 90], { lit: [false, true], from: 88, hops: [1, 1], half: 85 }) }
      ], [
        { text: 'Picture another pier. Lanterns hang at its ends, at 10 and at 20, and the hatchling stands on 13.', pier: P([10, 20], 13, [10, 20]) },
        { text: 'The mark halfway between 10 and 20 is 15. The hatchling stands before it, so 10 is the nearest.', pier: P([10, 20], 13, [10, 20], { half: 15 }) },
        { text: 'From 13 back to 10 is 3, and on to 20 would be 7. Leap 3 back: to the nearest ten, 13 is 10.', pier: P([10, 20], 10, [10, 20], { lit: [true, false], from: 13, hops: [-1, -1, -1], half: 15 }) }
      ]]
    },
    {
      id: 'leapElder', kind: 'elder', name: 'The Great Pier', isle: 6, power: 'leap', claws: 3,
      skill: 'Working backwards',
      detail: 'Adding and subtracting undo each other. A journey of 32 forward that ended on 78 began 32 back from there, at 46.',
      grade: 'Grades 2 to 7',
      beats: [
        {
          ask: function (v) {
            return 'The Great Pier has three hidden lanterns. The first: a journey began at the lantern, ' + went(v) + ' and ended where {name} stands, on ' + num(v.at) + '. Leap to where it began.';
          },
          hint1: UNDO,
          rune: rune,
          variants: [
            J(74, [25], ONES, [40, 100], 10),
            J(580, [230], TENS, [300, 900], 100, TEN),
            J(7300, [2400], HUNDREDS, [4000, 10000], 1000, HUNDRED),
            J(6.1, [2.5], TENTHS, [3, 9], 1, TENTH),
            J(16, [25], ONES, [-20, 50], 10)
          ]
        },
        {
          ask: function (v) {
            return 'The second lantern. This journey began at the lantern, ' + went(v) + ' and ended where {name} stands, on ' + num(v.at) + '. Where did it begin?';
          },
          hint1: UNDO_BACK,
          rune: rune,
          variants: [
            J(47, [-24], ONES, [20, 80], 10),
            J(480, [-240], TENS, [200, 800], 100, TEN),
            J(3800, [-2300], HUNDREDS, [1000, 7000], 1000, HUNDRED),
            J(7.38, [-0.24], HUNDREDTHS, [7, 7.7], 0.1, HUNDREDTH),
            J(-11, [-23], ONES, [-40, 20], 10)
          ]
        },
        {
          ask: function (v) {
            return 'The last lantern. This journey began at the lantern, ' + went(v) + ', and ended where {name} stands, on ' + num(v.at) + '. Where did it begin?';
          },
          hint1: UNDO_TWO,
          rune: rune,
          variants: [
            J(65, [30, -4], ONES, [30, 100], 10),
            J(590, [300, -40], TENS, [300, 900], 100, TEN),
            J(6500, [3000, -400], HUNDREDS, [3000, 10000], 1000, HUNDRED),
            J(5.3, [3, -0.4], TENTHS, [2, 8], 1, TENTH),
            J(19, [30, -4], ONES, [-20, 50], 10)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another journey. It began at a hidden lantern, went 32 forward, and ended on 78.', pier: P([40, 80], 78, [46], { blank: true, trip: [32] }) },
        { text: 'To find where it began, go back the way it came. Back 3 tens from 78: 68, 58, 48.', pier: P([40, 80], 78, [46], { blank: true, trip: [32], hops: [-10, -10, -10] }) },
        { text: 'Then back 2 ones: 47, 46. The journey began at 46, and the check is 46 + 32 = 78.', pier: P([40, 80], 46, [46], { blank: true, trip: [32], lit: [true], from: 78, hops: [-10, -10, -10, -1, -1] }) }
      ], [
        { text: 'Picture a journey that went backwards. It began at a hidden lantern, went 15 back, and ended on 27.', pier: P([20, 50], 27, [42], { blank: true, trip: [-15] }) },
        { text: 'A journey back is undone by going forward. Forward 1 ten from 27: 37.', pier: P([20, 50], 27, [42], { blank: true, trip: [-15], hops: [10] }) },
        { text: 'Then forward 5 ones: 38, 39, 40, 41, 42. The journey began at 42, and the check is 42 − 15 = 27.', pier: P([20, 50], 42, [42], { blank: true, trip: [-15], lit: [true], from: 27, hops: [10, 1, 1, 1, 1, 1] }) }
      ], [
        { text: 'Picture a journey in two parts. It began at a hidden lantern, went 20 forward, then 3 back, and ended on 68.', pier: P([50, 80], 68, [51], { blank: true, trip: [20, -3] }) },
        { text: 'Undo the last part first. It went 3 back, so go 3 forward from 68: 69, 70, 71.', pier: P([50, 80], 68, [51], { blank: true, trip: [20, -3], hops: [1, 1, 1] }) },
        { text: 'Then undo the first part: back 2 tens, 61, 51. The journey began at 51, and the check is 51 + 20 − 3 = 68.', pier: P([50, 80], 51, [51], { blank: true, trip: [20, -3], lit: [true], from: 68, hops: [1, 1, 1, -10, -10] }) }
      ]]
    }
  ];
  H.DENS = H.DENS.concat(dens);

  H.ISLE_TEXT[6] = { name: 'Longstrand', power: 'Leap', line: 'Adding and subtracting, as leaps along a pier', did: 'leapt' };
})(typeof window !== 'undefined' ? window : globalThis);
