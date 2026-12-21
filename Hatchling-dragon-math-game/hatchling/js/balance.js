/* The rules of a balance, for the Balance power. Nothing here needs a browser.

   A balance has two pans. On each lie pods and stones. A stone weighs 1. Every pod weighs the same as every other
   pod, and that weight is a whole number of stones which nobody has told the child. The balance is level, so the two pans
   weigh the same. The hatchling's breath always does the same thing to both pans, so the balance stays level:
   it lifts the same number of stones from each, or the same number of pods, or shares each pan by the same number.
   All of that is free. When the child knows what one pod weighs they say so, and the balance is weighed with
   pods of that weight. A wrong weight tips it, and that is a miss.

   A variant is {
     x      what one pod weighs. It is never shown.
     L, R   what lies on the left pan and on the right: [pods, stones]
     bags   (optional) the left pan is tied up in this many baskets, all alike. Nothing can be lifted out of a
            basket: the pans are shared until one basket is left, or the baskets are untied.
     ops    the changes on offer: 's3' lifts 3 stones from each pan, 'p1' lifts 1 pod from each,
            'd2' shares each pan by 2, 'u' unties the baskets.
            A change that cannot be made is refused, and that is not a miss.
     tiles  the numbers the child adds up to say what one pod weighs
     sym    true where the balance is also written as an equation with x (math levels 4 and 5)
     words  true at math level 1
     ask, hint1  (optional) words of this variant's own, in place of the beat's
   } */
(function (root) {
  'use strict';
  var H = root.H = root.H || {};

  /* The most pods and stones a pan holds, how many stones lie in a row, and the heaviest pod that can be named. */
  var BAL = H.BAL = { PODS: 8, STONES: 40, COLS: 10, MAX: 60 };
  /* A pan, in metres: how wide and how deep it is, and how far apart stones and pods lie on it. */
  var PAN = H.PAN = { W: 3.9, D: 2.6, PITCH: 0.36, POD: 0.46 };

  /* A change, taken apart: what it works on ('s' stones, 'p' pods, 'd' a share, 'u' the baskets) and by how many. */
  H.balOp = function (op) { return { kind: op.charAt(0), n: op === 'u' ? 0 : +op.slice(1) }; };

  /* One change made to a balance. Returns what the pans hold afterwards, or why it cannot be made:
     'tied' (the left pan is tied up in baskets), 'few' (a pan has too few stones), 'nopod' (a pan has too few pods),
     'uneven' (a share would not come out whole), 'loose' (nothing is tied up). */
  H.balStep = function (L, R, bags, op) {
    var o = H.balOp(op), n = o.n, i, bad;
    if (o.kind === 'u') return bags > 1 ? { ok: true, L: L.slice(), R: R.slice(), bags: 0 } : { ok: false, why: 'loose' };
    if (o.kind === 's' || o.kind === 'p') {
      i = o.kind === 's' ? 1 : 0;
      if (!(n >= 1)) return { ok: false, why: 'none' };
      if (bags > 1) return { ok: false, why: 'tied', kind: o.kind };
      if (L[i] < n || R[i] < n) return { ok: false, why: i ? 'few' : 'nopod', n: n, side: L[i] < n ? 'left' : 'right', have: L[i] < n ? L[i] : R[i] };
      return i ? { ok: true, L: [L[0], L[1] - n], R: [R[0], R[1] - n], bags: bags } : { ok: true, L: [L[0] - n, L[1]], R: [R[0] - n, R[1]], bags: bags };
    }
    if (o.kind !== 'd' || !(n >= 2)) return { ok: false, why: 'none' };
    /* A share must come out whole for everything on both pans. Baskets are shared as baskets. */
    if (bags > 1) bad = bags % n ? [bags, 'baskets'] : null;
    else bad = L[0] % n ? [L[0], 'pods'] : (L[1] % n ? [L[1], 'stones'] : null);
    if (!bad) bad = R[0] % n ? [R[0], 'pods'] : (R[1] % n ? [R[1], 'stones'] : null);
    if (bad) return { ok: false, why: 'uneven', n: n, count: bad[0], what: bad[1] };
    bags = bags > 1 ? bags / n : 0;
    return { ok: true, L: [L[0] / n, L[1] / n], R: [R[0] / n, R[1] / n], bags: bags === 1 ? 0 : bags };       // one basket left: it is tipped out
  };

  function BalanceModel(v) { this.v = v; this.mistakes = 0; this.reset(); }
  BalanceModel.prototype.reset = function () {
    this.L = this.v.L.slice(); this.R = this.v.R.slice(); this.bags = this.v.bags || 0;
    this.trail = [];             // the changes made so far, in order
    this.past = [];              // and what the pans held before each of them
    this.solved = false;
  };
  BalanceModel.prototype.can = function (op) {
    if (this.solved) return { ok: false, why: 'done' };
    if (this.v.ops.indexOf(op) < 0) return { ok: false, why: 'none' };
    return H.balStep(this.L, this.R, this.bags, op);
  };
  BalanceModel.prototype.apply = function (op) {
    var res = this.can(op);
    if (!res.ok) return res;
    this.past.push({ L: this.L, R: this.R, bags: this.bags });
    this.trail.push(op);
    this.L = res.L; this.R = res.R; this.bags = res.bags;
    return res;
  };
  BalanceModel.prototype.undo = function () {
    var was;
    if (this.solved || !this.trail.length) return false;
    this.trail.pop(); was = this.past.pop();
    this.L = was.L; this.R = was.R; this.bags = was.bags;
    return true;
  };
  /* A pod alone on one pan, with only stones on the other: how many stones. Otherwise null. */
  BalanceModel.prototype.alone = function () {
    var L = this.L, R = this.R;
    if (this.bags > 1) return null;
    if (L[0] === 1 && L[1] === 0 && R[0] === 0) return R[1];
    if (R[0] === 1 && R[1] === 0 && L[0] === 0) return L[1];
    return null;
  };
  /* Weigh the pans as they stand, with every pod taken to weigh g. The right weight opens the pods.
     A wrong one is a miss, and says what each pan would weigh and whether a pod is lighter or heavier than that. */
  BalanceModel.prototype.weigh = function (g) {
    var x = this.v.x, L = this.L, R = this.R;
    if (this.solved) return { ok: false, why: 'done' };
    if (g === x) { this.solved = true; return { ok: true, guess: g, left: L[0] * g + L[1], right: R[0] * g + R[1] }; }
    this.mistakes++;
    return { ok: false, why: g > x ? 'heavy' : 'light', guess: g, left: L[0] * g + L[1], right: R[0] * g + R[1] };
  };
  H.BalanceModel = BalanceModel;

  /* The shortest run of changes that leaves a pod alone on its pan, or null if there is none.
     from: the pans as they stand now ({ L, R, bags }), where that is not how the variant began. */
  H.balanceSolve = function (v, from) {
    var start = from ? { L: from.L, R: from.R, bags: from.bags || 0 } : { L: v.L, R: v.R, bags: v.bags || 0 };
    var queue = [{ L: start.L, R: start.R, bags: start.bags, path: [] }], seen = {}, cur, i, res, key;
    function alone(s) { return !(s.bags > 1) && ((s.L[0] === 1 && s.L[1] === 0 && s.R[0] === 0) || (s.R[0] === 1 && s.R[1] === 0 && s.L[0] === 0)); }
    seen[start.L.join() + '|' + start.R.join() + '|' + start.bags] = true;
    while (queue.length) {
      cur = queue.shift();
      if (alone(cur)) return cur.path;
      if (cur.path.length >= 8) continue;
      for (i = 0; i < v.ops.length; i++) {
        res = H.balStep(cur.L, cur.R, cur.bags, v.ops[i]);
        if (!res.ok) continue;
        key = res.L.join() + '|' + res.R.join() + '|' + res.bags;
        if (seen[key]) continue;
        seen[key] = true;
        queue.push({ L: res.L, R: res.R, bags: res.bags, path: cur.path.concat(v.ops[i]) });
      }
    }
    return null;
  };

  /* Where things lie on a pan, in metres from its middle: u to the right, v away from whoever is looking.
     Stones lie in rows of ten at the far side and are read like a page. Pods stand in a row at the near side.
     A pan tied up in baskets has a mat for each basket, with that basket's own pods and stones on it.
     Returns { pods: [[u, v]], stones: [[u, v]], mats: [[u, v, width, depth]] }. */
  H.balanceLayout = function (pods, stones, bags) {
    var out = { pods: [], stones: [], mats: [] }, far = PAN.D / 2 - 0.3, near = -PAN.D / 2 + 0.42, i, k, bw, pb, sb, cols, c;
    if (bags > 1) {
      bw = (PAN.W - 0.1) / bags; pb = pods / bags; sb = stones / bags;
      cols = Math.max(1, Math.floor((bw - 0.14) / PAN.PITCH));
      for (k = 0; k < bags; k++) {
        c = (k - (bags - 1) / 2) * bw;
        out.mats.push([c, 0, bw - 0.12, PAN.D - 0.24]);
        for (i = 0; i < pb; i++) out.pods.push([c + (i - (pb - 1) / 2) * PAN.POD, near]);
        for (i = 0; i < sb; i++) out.stones.push([c + (i % cols - (Math.min(cols, sb) - 1) / 2) * PAN.PITCH, far - ((i / cols) | 0) * PAN.PITCH]);
      }
      return out;
    }
    for (i = 0; i < pods; i++) out.pods.push([(i - (pods - 1) / 2) * PAN.POD, near]);
    for (i = 0; i < stones; i++) out.stones.push([(i % BAL.COLS - (BAL.COLS - 1) / 2) * PAN.PITCH, far - ((i / BAL.COLS) | 0) * PAN.PITCH]);
    return out;
  };

  /* ---------- words ---------- */
  /* What lies on a pan: "a pod and 3 stones", "2 pods", "7 stones", "2 baskets, each with a pod and 3 stones". */
  H.balPan = function (pods, stones, bags) {
    var parts = [];
    if (bags > 1) return bags + ' baskets, each with ' + H.balPan(pods / bags, stones / bags);
    if (pods) parts.push(pods === 1 ? 'a pod' : pods + ' pods');
    if (stones) parts.push(stones === 1 ? '1 stone' : stones + ' stones');
    return parts.length ? parts.join(' and ') : 'nothing';
  };
  /* The same, short enough for the number that floats over a pan: "2 pods + 5 stones". */
  H.balTag = function (pods, stones, bags) {
    var parts = [];
    if (bags > 1) return bags + ' baskets of ' + H.balTag(pods / bags, stones / bags);
    if (pods) parts.push(pods === 1 ? '1 pod' : pods + ' pods');
    if (stones) parts.push(stones === 1 ? '1 stone' : stones + ' stones');
    return parts.length ? parts.join(' + ') : 'nothing';
  };
  /* One side of the balance in writing. X stands for one pod: the letter x, or a picture of a pod.
     sep goes between a number and X where X is not a letter. */
  function side(pods, stones, bags, X, sep) {
    var pod = pods === 1 ? X : pods + sep + X;
    if (bags > 1) return bags + (sep ? ' × ' : '') + '(' + side(pods / bags, stones / bags, 0, X, sep) + ')';
    if (pods && stones) return pod + ' + ' + stones;
    return pods ? pod : String(stones);
  }
  /* The balance in writing: "2x + 5 = 11", or "2(x + 3) = 14" where the left pan is in baskets. */
  H.balEq = function (L, R, bags, X, sep) {
    return side(L[0], L[1], bags, X || 'x', sep || '') + ' = ' + side(R[0], R[1], 0, X || 'x', sep || '');
  };
  /* A change as it is written on its button (a picture of a stone or a pod follows the number), and as it is said. */
  H.balOpText = function (op) {
    var o = H.balOp(op);
    return o.kind === 'u' ? 'Untie' : (o.kind === 'd' ? '÷' + o.n : '−' + o.n);
  };
  H.balOpWords = function (op) {
    var o = H.balOp(op);
    if (o.kind === 'u') return 'Untie the baskets';
    if (o.kind === 'd') return 'Share each pan by ' + o.n;
    if (o.kind === 'p') return 'Lift ' + (o.n === 1 ? 'a pod' : o.n + ' pods') + ' from each pan';
    return 'Lift ' + (o.n === 1 ? '1 stone' : o.n + ' stones') + ' from each pan';
  };
  /* What has just been done, for the line under the balance's name. */
  H.balDone = function (op) {
    var o = H.balOp(op);
    if (o.kind === 'u') return 'The baskets are untied, and everything lies loose.';
    if (o.kind === 'd') return 'Each pan has been shared by ' + o.n + '.';
    if (o.kind === 'p') return (o.n === 1 ? 'A pod has' : o.n + ' pods have') + ' been lifted from each pan.';
    return (o.n === 1 ? '1 stone has' : o.n + ' stones have') + ' been lifted from each pan.';
  };
  /* What is said when a change is refused. */
  H.balRefused = function (res) {
    if (res.why === 'tied') return 'The ' + (res.kind === 'p' ? 'pods' : 'stones') + ' on the left pan are tied up in baskets. Share both pans, or untie the baskets first.';
    if (res.why === 'few') return (res.have ? 'The ' + res.side + ' pan has only ' + (res.have === 1 ? '1 stone' : res.have + ' stones') : 'There are no stones on the ' + res.side + ' pan') + ', so ' + res.n + ' cannot be lifted from both. Nothing changes.';
    if (res.why === 'nopod') return (res.have ? 'The ' + res.side + ' pan has only ' + (res.have === 1 ? '1 pod' : res.have + ' pods') : 'There is no pod on the ' + res.side + ' pan') + ', so ' + (res.n === 1 ? 'one' : res.n) + ' cannot be lifted from both. Nothing changes.';
    if (res.why === 'uneven') return res.count + ' ' + (res.count === 1 ? res.what.slice(0, -1) : res.what) + ' cannot be shared by ' + res.n + ' with nothing left over. Nothing changes.';
    if (res.why === 'loose') return 'Nothing is tied up. Nothing changes.';
    return '';
  };
  /* What is said when the weight named is wrong. */
  H.balMiss = function (res) {
    return 'With pods of ' + res.guess + ', the left pan would weigh ' + res.left + ' and the right pan ' + res.right + '. They do not balance: one pod weighs ' +
      (res.why === 'heavy' ? 'less' : 'more') + ' than ' + res.guess + '.';
  };
  /* How the weight of a pan adds up once a pod is known to weigh x: "2 × 4 + 3 = 11", or "4 + 4 + 3 = 11" at level 1. */
  function adds(pods, stones, x, words) {
    var parts = [], i;
    if (words) for (i = 0; i < pods; i++) parts.push(x);
    else if (pods) parts.push(pods === 1 ? x : pods + ' × ' + x);
    if (stones) parts.push(stones);
    return parts.join(' + ') + ' = ' + (pods * x + stones);
  }
  /* What is said when the pods have opened: the weight, and a check of it on the pans as they began. */
  H.balAfter = function (v) {
    var x = v.x, L = v.L, R = v.R, k = v.bags || 0, total = L[0] * x + L[1], left, right;
    if (k > 1) left = 'each basket holds ' + adds(L[0] / k, L[1] / k, x, v.words) + ', and ' + k + ' baskets hold ' + total;
    else left = L[0] ? adds(L[0], L[1], x, v.words) : '';
    right = R[0] ? adds(R[0], R[1], x, v.words) : '';
    return 'One pod weighs ' + x + '. Check the pans as they began: ' +
      (left && right ? left + ', and ' + right + '.' : (left || right) + ', the same as the ' + total + ' stones on the other pan.');
  };
})(typeof window !== 'undefined' ? window : globalThis);
