/* The math route through Jade Jungle: five balances and the Great Balance, for the Balance power.

   Jade Jungle teaches unknown numbers. Every balance asks the same thing in a new way: the pans are level, so what
   does one pod weigh? What changes from balance to balance is how the pod is hidden: beside some stones, among
   other pods, behind two steps, on both pans at once, or tied up in baskets.

   As on the other isles, every beat has five variants, one for each math level. Level 1 speaks only of pods and
   stones, and its pods weigh ten at most. From level 4 the balance is also written out as an equation with x,
   and the numbers stop being friendly.
   The shape of a variant is set out in balance.js. The checks in test/check_logic.js solve every one. */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  /* flags: 1 for math level 1, 4 for levels 4 and 5, where the balance is written with x. */
  function V(x, L, R, ops, flags, more) {
    var v = { x: x, L: L, R: R, ops: ops, tiles: flags === 1 ? [1, 2, 5] : [1, 2, 5, 10] }, k;
    if (flags === 1) v.words = true;
    if (flags === 4) v.sym = true;
    if (more) for (k in more) v[k] = more[k];
    return v;
  }
  /* A picture for a worked example: what lies on each pan, what was just done, and the weight of a pod once it is known. */
  function P(L, R, more) {
    var p = { L: L, R: R }, k;
    if (more) for (k in more) p[k] = more[k];
    return p;
  }
  function pans(v) { return 'On the left pan: ' + H.balPan(v.L[0], v.L[1], v.bags) + '. On the right: ' + H.balPan(v.R[0], v.R[1]) + '.'; }
  function eq(v) { return v.sym ? ' In writing: ' + H.balEq(v.L, v.R, v.bags) + '.' : ''; }
  /* Can the pans be shared by the number of baskets as they stand? */
  function sharesOut(v) { return v.R[0] % v.bags === 0 && v.R[1] % v.bags === 0; }

  var LIFT = '{name} counts the stones beside the pod. Lift that many from both pans, and the pod is left alone.';
  var SHARE = '{name} counts the pods. Share both pans by that number, and one pod is left on its own.';
  var TWO = 'Two steps. {name} would get the pods alone first, by lifting stones from both pans. Then share.';
  var BOTH = 'There are pods on both pans. {name} would lift a pod from each until only one pan has pods.';
  function basketHint(v) {
    return sharesOut(v) ? 'Every basket holds the same. {name} would share both pans by the number of baskets, and look at one basket.'
      : 'The right pan will not share out between the baskets. {name} would untie them, and then lift what lies on both pans.';
  }

  H.DENS = H.DENS.concat([
    {
      id: 'bal1', kind: 'den', name: 'Mango Balance', claws: 1,
      skill: 'A hidden number',
      detail: 'A pod hides a number. Take the same from both pans and they stay level, until the pod is alone: x + 3 = 7, so x is 4.',
      grade: 'Grades 4 to 6',
      beats: [
        {
          ask: function (v) { return pans(v) + ' The balance is level. Lift the same from both pans until the pod is alone, then say what one pod weighs.' + eq(v); },
          hint1: LIFT,
          variants: [
            V(4, [1, 3], [0, 7], ['s1', 's2', 's5'], 1),
            V(6, [1, 5], [0, 11], ['s1', 's2', 's5']),
            V(9, [1, 8], [0, 17], ['s1', 's2', 's5', 's10']),
            V(13, [1, 12], [0, 25], ['s2', 's5', 's10'], 4),
            V(18, [1, 17], [0, 35], ['s1', 's2', 's5', 's10'], 4)
          ]
        },
        {
          ask: function (v) { return 'A new balance. ' + pans(v) + ' This time the pod is on the right pan. What does it weigh?' + eq(v); },
          hint1: LIFT,
          variants: [
            V(3, [0, 5], [1, 2], ['s1', 's2', 's5'], 1),
            V(8, [0, 12], [1, 4], ['s1', 's2', 's5']),
            V(7, [0, 20], [1, 13], ['s1', 's2', 's5', 's10']),
            V(16, [0, 30], [1, 14], ['s2', 's5', 's10'], 4),
            V(22, [0, 39], [1, 17], ['s1', 's2', 's5', 's10'], 4)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: a pod and 2 stones. On the right: 6 stones. It is level.', pans: P([1, 2], [0, 6]) },
        { text: 'Lift 2 stones from each pan. Both pans lost the same, so the balance stays level: the pod balances 4 stones.', pans: P([1, 0], [0, 4], { op: '−2' }) },
        { text: 'The pod is alone on its pan, and 4 stones balance it. So one pod weighs 4.', pans: P([1, 0], [0, 4], { done: 4 }) }
      ]]
    },
    {
      id: 'bal2', kind: 'den', name: 'Twin Vine Balance', claws: 1,
      skill: 'Equal shares',
      detail: 'When 3 pods balance 12 stones, share both pans by 3 and one pod balances 4. In writing: 3x = 12, so x is 4.',
      grade: 'Grades 5 to 6',
      beats: [
        {
          ask: function (v) { return pans(v) + ' Every pod weighs the same. Share both pans by the same number until one pod is alone, then say what it weighs.' + eq(v); },
          hint1: SHARE,
          variants: [
            V(3, [2, 0], [0, 6], ['d2', 'd3'], 1),
            V(4, [3, 0], [0, 12], ['d2', 'd3']),
            V(6, [4, 0], [0, 24], ['d2', 'd3', 'd5']),
            V(7, [5, 0], [0, 35], ['d2', 'd3', 'd5'], 4),
            V(6, [6, 0], [0, 36], ['d2', 'd3', 'd5'], 4)
          ]
        },
        {
          ask: function (v) { return 'A new balance. ' + pans(v) + ' What does one pod weigh?' + eq(v); },
          hint1: SHARE,
          variants: [
            V(5, [0, 10], [2, 0], ['d2', 'd3'], 1),
            V(5, [0, 20], [4, 0], ['d2', 'd3']),
            V(9, [0, 27], [3, 0], ['d2', 'd3', 'd5']),
            V(4, [0, 32], [8, 0], ['d2', 'd3', 'd5'], 4),
            V(13, [0, 39], [3, 0], ['d2', 'd3', 'd5'], 4)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: 3 pods. On the right: 15 stones. It is level.', pans: P([3, 0], [0, 15]) },
        { text: 'Share each pan by 3. A third of the pods is 1 pod, and a third of the stones is 5 stones.', pans: P([1, 0], [0, 5], { op: '÷3' }) },
        { text: 'One pod balances 5 stones. So one pod weighs 5.', pans: P([1, 0], [0, 5], { done: 5 }) }
      ]]
    },
    {
      id: 'bal3', kind: 'den', name: 'Waterfall Balance', claws: 2,
      skill: 'Two steps',
      detail: 'Undo one thing at a time: lift the loose stones from both pans, then share. 2x + 3 = 11 becomes 2x = 8, so x is 4.',
      grade: 'Grades 6 to 7',
      beats: [
        {
          ask: function (v) { return pans(v) + ' One change will not do it. Lift stones from both pans first, then share. What does one pod weigh?' + eq(v); },
          hint1: TWO,
          variants: [
            V(3, [2, 1], [0, 7], ['s1', 's2', 'd2'], 1),
            V(4, [2, 3], [0, 11], ['s1', 's2', 'd2', 'd3']),
            V(5, [3, 4], [0, 19], ['s2', 's5', 'd2', 'd3']),
            V(6, [4, 7], [0, 31], ['s2', 's5', 'd2', 'd3'], 4),
            V(4, [6, 5], [0, 29], ['s2', 's5', 'd2', 'd3'], 4)
          ]
        },
        {
          ask: function (v) { return 'A new balance. ' + pans(v) + ' Two steps again. What does one pod weigh?' + eq(v); },
          hint1: TWO,
          variants: [
            V(2, [0, 8], [3, 2], ['s1', 's2', 'd3'], 1),
            V(5, [0, 13], [2, 3], ['s1', 's2', 'd2', 'd3']),
            V(4, [0, 22], [4, 6], ['s1', 's5', 'd2', 'd3']),
            V(8, [0, 29], [3, 5], ['s1', 's5', 'd2', 'd3'], 4),
            V(9, [0, 40], [4, 4], ['s2', 's5', 'd2', 'd3'], 4)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: 2 pods and 3 stones. On the right: 9 stones.', pans: P([2, 3], [0, 9]) },
        { text: 'Get the pods alone first. Lift 3 stones from each pan: now 2 pods balance 6 stones.', pans: P([2, 0], [0, 6], { op: '−3' }) },
        { text: 'Now share each pan by 2. One pod balances 3 stones, so one pod weighs 3.', pans: P([1, 0], [0, 3], { op: '÷2', done: 3 }) }
      ]]
    },
    {
      id: 'bal4', kind: 'den', name: 'Monkey Balance', claws: 2,
      skill: 'Pods on both pans',
      detail: 'When both pans hold pods, lift the same number of pods from each. 3x + 1 = x + 9 becomes 2x + 1 = 9.',
      grade: 'Grades 7 to 8',
      beats: [
        {
          ask: function (v) { return pans(v) + ' There are pods on both pans. Lift a pod from each, and the balance stays level. What does one pod weigh?' + eq(v); },
          hint1: BOTH,
          variants: [
            V(3, [2, 1], [1, 4], ['p1', 's1', 's2'], 1),
            V(4, [3, 1], [1, 9], ['p1', 's1', 's2', 'd2']),
            V(5, [4, 2], [2, 12], ['p1', 's2', 's5', 'd2', 'd3']),
            V(6, [5, 2], [2, 20], ['p1', 's2', 's5', 'd2', 'd3'], 4),
            V(7, [6, 4], [3, 25], ['p1', 'p2', 's4', 's5', 'd3'], 4)
          ]
        },
        {
          ask: function (v) { return 'A new balance. ' + pans(v) + ' This time the right pan has more pods. What does one pod weigh?' + eq(v); },
          hint1: BOTH,
          variants: [
            V(2, [1, 5], [3, 1], ['p1', 's1', 's2', 'd2'], 1),
            V(3, [2, 7], [4, 1], ['p1', 's1', 's2', 'd2']),
            V(6, [1, 20], [4, 2], ['p1', 's2', 's5', 'd2', 'd3']),
            V(5, [3, 17], [6, 2], ['p1', 'p3', 's2', 's5', 'd3'], 4),
            V(9, [2, 31], [5, 4], ['p1', 'p2', 's2', 's4', 'd3'], 4)
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: 3 pods and 1 stone. On the right: a pod and 7 stones.', pans: P([3, 1], [1, 7]) },
        { text: 'Lift a pod from each pan, and then 1 stone from each. Now 2 pods balance 6 stones.', pans: P([2, 0], [0, 6], { op: '−pod −1' }) },
        { text: 'Share each pan by 2. One pod balances 3 stones, so one pod weighs 3.', pans: P([1, 0], [0, 3], { op: '÷2', done: 3 }) }
      ]]
    },
    {
      id: 'bal5', kind: 'den', name: 'Basket Balance', claws: 3,
      skill: 'Baskets and brackets',
      detail: 'Two baskets that each hold a pod and 3 stones are written 2(x + 3). Share both pans by 2, or untie the baskets: 2x + 6.',
      grade: 'Grades 6 to 8',
      beats: [
        {
          ask: function (v) { return pans(v) + ' Every basket holds the same. Share both pans, or untie the baskets. What does one pod weigh?' + eq(v); },
          hint1: basketHint,
          variants: [
            V(3, [2, 2], [0, 8], ['d2', 'u', 's1'], 1, { bags: 2 }),
            V(4, [3, 6], [0, 18], ['d3', 'u', 's1', 's2'], 0, { bags: 3 }),
            V(5, [4, 12], [0, 32], ['d2', 'u', 's1', 's2'], 0, { bags: 4 }),
            V(7, [3, 12], [0, 33], ['d3', 'u', 's2', 's5'], 4, { bags: 3 }),
            V(6, [5, 10], [0, 40], ['d5', 'd2', 'u', 's2'], 4, { bags: 5 })
          ]
        },
        {
          ask: function (v) {
            return 'A new balance. ' + pans(v) + (sharesOut(v) ? '' : ' Sharing alone will not do it this time.') + ' What does one pod weigh?' + eq(v);
          },
          hint1: basketHint,
          variants: [
            V(2, [3, 3], [0, 9], ['d3', 'u', 's1'], 1, { bags: 3 }),
            V(4, [2, 2], [1, 6], ['u', 'p1', 's2', 'd2'], 0, { bags: 2 }),
            V(5, [2, 4], [1, 9], ['u', 'p1', 's2', 's4', 'd2'], 0, { bags: 2 }),
            V(4, [3, 3], [1, 11], ['u', 'p1', 's3', 'd2', 'd3'], 4, { bags: 3 }),
            V(3, [4, 8], [2, 14], ['d2', 'u', 'p1', 's2', 's4'], 4, { bags: 4 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: 2 baskets, each with a pod and 1 stone. On the right: 10 stones.', pans: P([2, 2], [0, 10], { bags: 2 }) },
        { text: 'The baskets are alike, so share each pan by 2. One basket, a pod and 1 stone, balances 5 stones.', pans: P([1, 1], [0, 5], { op: '÷2' }) },
        { text: 'Lift 1 stone from each pan. The pod balances 4 stones, so one pod weighs 4.', pans: P([1, 0], [0, 4], { op: '−1', done: 4 }) }
      ], [
        { text: 'Picture 2 baskets, each with a pod and 3 stones, on the left pan. On the right: a pod and 8 stones.', pans: P([2, 6], [1, 8], { bags: 2 }) },
        { text: 'The right pan cannot be shared by 2. So untie the baskets: 2 pods and 6 stones lie loose.', pans: P([2, 6], [1, 8], { op: 'untie' }) },
        { text: 'Lift a pod from each pan, then 6 stones from each. One pod balances 2 stones: it weighs 2.', pans: P([1, 0], [0, 2], { op: '−pod −6', done: 2 }) }
      ]]
    },
    {
      id: 'jungleElder', kind: 'elder', name: 'The Great Balance', claws: 3,
      skill: 'Solving equations',
      detail: 'Every equation is a balance. Whatever is done to one side is done to the other, until the unknown stands alone.',
      grade: 'Grades 7 to 8',
      beats: [
        {
          ask: function (v) { return 'The Great Balance has three weighings. The first. ' + pans(v) + ' What does one pod weigh?' + eq(v); },
          hint1: TWO,
          variants: [
            V(4, [2, 2], [0, 10], ['s1', 's2', 'd2'], 1),
            V(6, [3, 2], [0, 20], ['s1', 's2', 'd2', 'd3']),
            V(7, [4, 3], [0, 31], ['s1', 's2', 'd2', 'd3']),
            V(8, [0, 37], [4, 5], ['s2', 's5', 'd2', 'd3'], 4),
            V(5, [7, 4], [0, 39], ['s2', 's4', 'd2', 'd7'], 4)
          ]
        },
        {
          ask: function (v) { return 'The second weighing. ' + pans(v) + ' What does one pod weigh?' + eq(v); },
          hint1: BOTH,
          variants: [
            V(4, [2, 2], [1, 6], ['p1', 's1', 's2'], 1),
            V(5, [3, 2], [1, 12], ['p1', 's2', 's5', 'd2']),
            V(4, [5, 3], [2, 15], ['p1', 'p2', 's1', 's3', 'd3']),
            V(7, [2, 23], [5, 2], ['p1', 'p2', 's2', 's5', 'd3'], 4),
            V(6, [7, 5], [4, 23], ['p1', 'p4', 's5', 'd2', 'd3'], 4)
          ]
        },
        {
          ask: function (v) { return 'The last weighing. ' + pans(v) + (sharesOut(v) ? '' : ' Sharing alone will not do it.') + ' What does one pod weigh?' + eq(v); },
          hint1: basketHint,
          variants: [
            V(2, [2, 4], [0, 8], ['d2', 'u', 's1', 's2'], 1, { bags: 2 }),
            V(3, [2, 4], [1, 7], ['u', 'p1', 's2', 's4', 'd2'], 0, { bags: 2 }),
            V(6, [3, 3], [1, 15], ['u', 'p1', 's3', 'd2', 'd3'], 0, { bags: 3 }),
            V(5, [4, 2], [1, 17], ['u', 'p1', 's2', 'd2', 'd3'], 4, { bags: 2 }),
            V(4, [3, 6], [2, 10], ['u', 'p2', 's2', 's4', 'd3'], 4, { bags: 3 })
          ]
        }
      ],
      dreams: [[
        { text: 'Picture another balance. On the left pan: 3 pods and 2 stones. On the right: 14 stones.', pans: P([3, 2], [0, 14]) },
        { text: 'Lift 2 stones from each pan. Now 3 pods balance 12 stones.', pans: P([3, 0], [0, 12], { op: '−2' }) },
        { text: 'Share each pan by 3. One pod balances 4 stones, so one pod weighs 4.', pans: P([1, 0], [0, 4], { op: '÷3', done: 4 }) }
      ], [
        { text: 'Picture another balance. On the left pan: 4 pods and 2 stones. On the right: 2 pods and 12 stones.', pans: P([4, 2], [2, 12]) },
        { text: 'Lift 2 pods from each pan, and 2 stones from each. Now 2 pods balance 10 stones.', pans: P([2, 0], [0, 10], { op: '−2 pods −2' }) },
        { text: 'Share each pan by 2. One pod balances 5 stones, so one pod weighs 5.', pans: P([1, 0], [0, 5], { op: '÷2', done: 5 }) }
      ], [
        { text: 'Picture 3 baskets, each with a pod and 1 stone, on the left pan. On the right: a pod and 9 stones.', pans: P([3, 3], [1, 9], { bags: 3 }) },
        { text: 'Untie the baskets: 3 pods and 3 stones. Lift a pod from each pan, and 3 stones from each.', pans: P([2, 0], [0, 6], { op: 'untie −pod −3' }) },
        { text: 'Now 2 pods balance 6 stones. Share each pan by 2: one pod weighs 3.', pans: P([1, 0], [0, 3], { op: '÷2', done: 3 }) }
      ]]
    }
  ]);
  H.DENS.forEach(function (den) { if (den.isle == null) { den.isle = 4; den.power = 'balance'; } });
  H.densOn(4, 'den').forEach(function (den, i) { den.slot = i; });

  H.ISLE_TEXT.push({ name: 'Jade Jungle', power: 'Balance', line: 'Unknown numbers, on a balance of pods and stones', did: 'weighed' });
})(typeof window !== 'undefined' ? window : globalThis);
